import {
  ABBREVIATIONS,
  bibliographicCitation,
  cleanPhrase,
  cleanWord,
  FILE_LETTER,
  fold,
  guessHeadwords,
  isEmbedded,
  isPhrase,
  letterOf,
  logeionUrl,
  lsjGrUrl,
  matchEntries,
  matchIndex,
  MAX_TOKENS,
  parsePhrase,
  perseusMiddleLiddellUrl,
  perseusMorphUrl,
  perseusUrl,
  phraseWords,
  prefixOf,
  scaifeSearchUrl,
  suggestHeadwords,
  tokenWord,
  translateUrl,
  translit,
} from "./lib.js";

const main = document.querySelector("#main");
const lettersBar = document.querySelector("#letters");
const colophon = document.querySelector("#colophon");
const status = document.querySelector("#status");
const form = document.querySelector(".search");
const input = document.querySelector("#q");
const suggestions = document.querySelector("#suggestions");

const embedded = isEmbedded(location.search);
document.body.classList.toggle("embedded", embedded);

const indexes = new Map();
const chunks = new Map();
let meta = null;

const lexica = () => meta?.lexica ?? [];

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
};

/* Every link here leaves the lexicon, so each one opens in a new tab and
 * carries the same small arrow: a reader can tell before the click that the
 * lookup does not replace the entry they are reading. */
const externalIcon = () => {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 12 12");
  svg.setAttribute("class", "link-icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M3.2 8.8 8.8 3.2M4.6 3.2h4.2v4.2");
  svg.append(path);
  return svg;
};

const link = (label, href, className) => {
  const node = el("a", className, label);
  node.href = href;
  node.rel = "noopener noreferrer";
  node.target = "_blank";
  node.append(externalIcon());
  return node;
};

/* The data keeps the XML as it was written, and a handful of entries carry
 * `&lt;` or `&amp;` from the source. Decode at the one place that prints text,
 * so no entry shows markup to a reader. */
const ENTITIES = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
const plain = (text) => String(text ?? "").replace(/&(lt|gt|amp|quot|apos);/g, (match, name) => ENTITIES[name]);

const joinNames = (names) =>
  names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

const json = async (path) => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} (${response.status})`);
  return response.json();
};

const say = (message) => {
  status.textContent = message || "";
  status.hidden = !message;
};

const dataPath = (lexicon, folder, name) =>
  `data/${lexicon?.path ? `${lexicon.path}/` : ""}${folder}/${name}.json`;

const chunkFor = async (lexicon, word) => {
  const prefix = prefixOf(word);
  if (prefix === "other") return [];
  const key = `${lexicon.id}:${prefix}`;
  if (!chunks.has(key)) chunks.set(key, await json(dataPath(lexicon, "e", prefix)));
  return chunks.get(key);
};

const indexFor = async (lexicon, letter) => {
  if (!FILE_LETTER[letter]) return [];
  const key = `${lexicon.id}:${letter}`;
  if (!indexes.has(key)) indexes.set(key, await json(dataPath(lexicon, "index", FILE_LETTER[letter])));
  return indexes.get(key);
};

/* Which lexica carry this headword, so the page can offer each of them and
 * say where it is absent rather than silently showing one. */
const sourcesFor = async (word) =>
  Promise.all(
    lexica().map(async (lexicon) => {
      const letter = fold(word)[0] ?? "";
      const rows = await indexFor(lexicon, letter).catch(() => []);
      return { lexicon, has: matchIndex(rows, word).entries.length > 0 };
    }),
  );

const notifyParent = (word, src) => {
  if (window.parent === window) return;
  try {
    window.parent.postMessage({ type: "bl-lexicon-ready", word: word ?? "", lexicon: src ?? "" }, "*");
  } catch {
    /* A parent that is gone is not this page's problem. */
  }
};

/* Rendering --------------------------------------------------------------- */

function renderMasthead() {
  if (!meta) return;
  const total = lexica().reduce((sum, lexicon) => sum + (lexicon.entries ?? 0), 0);
  document.querySelector(".masthead .sub").textContent =
    `${joinNames(lexica().map((lexicon) => lexicon.short))} · ${total.toLocaleString("en")} entries, each from its own text`;
}

function renderColophon() {
  colophon.replaceChildren();
  if (!meta) return;
  for (const lexicon of lexica()) {
    const line = el("p");
    line.append(
      el("span", "mono", lexicon.short),
      document.createTextNode(` ${lexicon.title}. ${lexicon.entries.toLocaleString("en")} entries. `),
      link(lexicon.licence, lexicon.licenceUrl),
      document.createTextNode(`. Text from `),
      link(lexicon.id === "as" ? "the Abbott-Smith TEI edition" : "Perseus", lexicon.text),
      lexicon.unicode ? document.createTextNode("; Unicode text from ") : document.createTextNode("."),
    );
    if (lexicon.unicode) line.append(link("Giuseppe Celano’s conversion", lexicon.unicode), document.createTextNode("."));
    colophon.append(line);
  }
  const built = el("p", "built");
  built.append(
    el("span", "mono", "Rebuild"),
    document.createTextNode(" node scripts/build-lexicon.mjs --source=<LSJ XML> --ml=<Middle Liddell XML> [--as=<Abbott-Smith XML>]"),
  );
  colophon.append(built);
}

function renderLetters(current) {
  if (!meta) return;
  lettersBar.replaceChildren();
  for (const letter of meta.letters) {
    const button = el("button", null, letter);
    button.type = "button";
    button.lang = "grc";
    button.setAttribute("aria-current", String(letter === current));
    button.addEventListener("click", () => browse(letter));
    lettersBar.append(button);
  }
}

function sourceSwitch(active, availability, word) {
  if (availability.length < 2) return null;
  const nav = el("nav", "sources");
  nav.setAttribute("aria-label", "Lexica");
  nav.append(el("span", "mono", "Source"));
  for (const { lexicon, has } of availability) {
    const button = el("button", null, lexicon.short);
    button.type = "button";
    button.setAttribute("aria-pressed", String(lexicon.id === active.id));
    button.disabled = !has;
    button.title = has ? lexicon.title : `${lexicon.short} has no entry for this word`;
    button.addEventListener("click", () => openWord(word, { src: lexicon.id }));
    nav.append(button);
  }
  return nav;
}

function senseList(entry) {
  const list = el("ol", "senses");
  for (const sense of entry.s || []) {
    const level = Math.min(sense.lv || 1, 5);
    const item = el("li", `sense lv${level}`);
    item.append(el("span", "n", sense.n || "·"));
    item.append(el("p", null, plain(sense.t)));
    list.append(item);
  }
  return list;
}

/* The panel a scholar wants beside the meaning: how to cite this entry, the
 * same entry at Perseus (whose copy links every reference), and the sites
 * that hold the other classical lexica. */
function sourceAside(entry, lexicon) {
  const aside = el("aside", "aside");
  aside.append(el("h3", "mono", "Source & further lookup"));
  const dl = el("dl");

  const row = (term, ...values) => {
    dl.append(el("dt", null, term));
    const dd = el("dd");
    values.forEach((value, index) => {
      if (index) dd.append(document.createTextNode(" · "));
      dd.append(value);
    });
    dl.append(dd);
  };

  const entryLink =
    lexicon.id === "lsj"
      ? link(`Perseus ${lexicon.short}`, perseusUrl(entry.id))
      : lexicon.id === "ml"
        ? link(`Perseus ${lexicon.short}`, perseusMiddleLiddellUrl(entry.l))
        : link(`Logeion (${lexicon.short})`, logeionUrl(entry.l));
  row("Cite this", el("span", null, bibliographicCitation(entry, lexicon)));
  row("This entry", entryLink);
  row(
    "Elsewhere",
    link("Logeion", logeionUrl(entry.l)),
    link("lsj.gr", lsjGrUrl(entry.l)),
    link("Scaife corpus search", scaifeSearchUrl(entry.l)),
  );
  row("Another form", link("Perseus word study", perseusMorphUrl(entry.l)));
  row("Licence", link(lexicon.licence, lexicon.licenceUrl));
  aside.append(dl);

  aside.append(
    el(
      "p",
      "hint",
      "Logeion adds Autenrieth (Homer), Bailly and the other classical lexica in one place; lsj.gr adds Bailly and the English LSJ. Perseus’s word study tool parses an inflected form to its lemma.",
    ),
  );
  return aside;
}

function readingGuide() {
  const details = el("details", "reading");
  details.append(el("summary", null, "How to read an entry"));
  const body = el("div");
  body.append(
    el("p", null, "The lexicon divides each headword into senses. Roman numerals (I, II) are the main divisions, then arabic numerals (1, 2), then letters (a, b) for the finer ones. Indentation follows that order."),
    el("p", null, "Greek inside an entry is quoted to show the word in use. The reference after a quotation is the evidence: an author, a work and a passage, in the lexicon’s abbreviations, often followed by a passage number. The Perseus copy links each one."),
    el("p", null, "Grammatical labels are written small: the gender or article directly after a headword, then the part of speech. The common ones are below."),
  );
  const list = el("ul", "abbr");
  for (const [short, long] of ABBREVIATIONS) {
    const item = el("li");
    item.append(el("b", null, short), document.createTextNode(` ${long}`));
    list.append(item);
  }
  body.append(list);
  details.append(body);
  return details;
}

/* Every lexicon's first sense on one line, above the entry itself: the page
 * answers "what does it mean" before a reader has to change tabs. The full
 * entries stay below, one tab each. */
function renderGlance(word, availability) {
  const box = el("aside", "glance");
  box.append(el("p", "mono", "First sense in each lexicon"));
  const dl = el("dl");
  box.append(dl);
  for (const { lexicon, has } of availability) {
    const row = el("div", "glance-row");
    const dd = el("dd");
    row.append(el("dt", null, lexicon.short), dd);
    dl.append(row);
    if (!has) {
      dd.append(el("span", "phrase-none", "no entry"));
      continue;
    }
    dd.append(el("span", "phrase-none", "reading…"));
    chunkFor(lexicon, word)
      .then((rows) => {
        const { entries } = matchEntries(rows, word);
        const gloss = entries.length ? shorten(plain(entries[0].s?.find((sense) => sense.t)?.t ?? ""), 140) : "";
        dd.replaceChildren(document.createTextNode(gloss || "Open the entry for its senses."));
      })
      .catch(() => dd.replaceChildren(el("span", "phrase-none", "could not load")));
  }
  return box;
}

function renderEntry(entries, lexicon, availability) {
  main.replaceChildren();
  const word = entries[0].l;
  const nav = sourceSwitch(lexicon, availability, word);
  if (nav) main.append(nav);
  if (availability.length > 1) main.append(renderGlance(word, availability));

  entries.forEach((entry, index) => {
    const article = el("article", "entry");
    const head = el("header", "entry-head");
    const title = el("h2", null, entry.l);
    if (entries.length > 1) title.append(el("sup", null, String(index + 1)));
    head.append(title);

    const parts = [el("span", "latin", translit(entry.l))];
    if (entry.g) parts.push(el("span", "sep", "·"), el("span", null, entry.g));
    if (entry.p) parts.push(el("span", "sep", "·"), el("span", null, entry.p));
    if (entry.d) parts.push(el("span", "sep", "·"), el("span", null, entry.d));
    const grammar = el("p", "translit");
    grammar.append(...parts);
    head.append(grammar);

    // The lead repeats the headword and its article; show it when it says more.
    if (entry.t && fold(entry.t).length > fold(entry.l).length + 8) {
      head.append(el("p", "lead", plain(entry.t)));
    }
    article.append(head);

    if (entry.s?.length) article.append(senseList(entry));
    if (entry.e) {
      const etym = el("section", "etym");
      etym.append(el("h3", "mono", "Etymology"), el("p", null, plain(entry.e)));
      article.append(etym);
    }
    article.append(sourceAside(entry, lexicon));
    article.append(readingGuide());
    main.append(article);
  });
  document.title = `${word} — ${lexicon.short}`;
}

function renderMissing(word, near, lexicon) {
  main.replaceChildren();
  const block = el("section", "missing");
  block.append(el("p", "mono", "Not in the lexicon"));
  block.append(el("h2", null, `No ${lexicon.short} headword matches this word.`));
  const note = el("p");
  note.append(
    document.createTextNode(`“${word}” may be an inflected form: the lexica list headwords, not every case or tense. `),
    link("Perseus’s word study tool", perseusMorphUrl(word)),
    document.createTextNode(" parses it, and "),
    link("Logeion", logeionUrl(word)),
    document.createTextNode(" reads the same lexica."),
  );
  block.append(note);
  if (near.length) {
    block.append(el("p", "mono", "Headwords nearby"));
    const list = el("ul");
    for (const entry of near) list.append(el("li", null, entry.l));
    block.append(list);
  }
  const elsewhere = el("p");
  elsewhere.append(link("lsj.gr", lsjGrUrl(word)), document.createTextNode(" · "), link("Scaife corpus search", scaifeSearchUrl(word)));
  block.append(elsewhere);
  main.append(block);
  document.title = `${word} — not in the ${lexicon.short}`;
}

/* A sentence, read word by word ------------------------------------------- */

/* Each lexicon is asked separately, so a word the LSJ has and Middle Liddell
 * lacks still shows both answers instead of one. A miss falls back to the
 * stem guess, which the row labels. */
async function analyseWord(word) {
  return Promise.all(
    lexica().map(async (lexicon) => {
      const rows = await chunkFor(lexicon, word).catch(() => []);
      const match = matchEntries(rows, word);
      if (match.entries.length) return { lexicon, how: match.how, entries: match.entries };
      const guessed = guessHeadwords(rows, word);
      return { lexicon, how: guessed.length ? "guess" : "none", entries: guessed };
    }),
  );
}

const shorten = (text, max = 170) => {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
};

/* A sense often opens with the forms or the references the lexicon is
 * discussing, and only then gives the English (":— wrath"). The gloss is the
 * part that starts with an English word, so a row does not lead with Greek
 * citations when a reader wants the meaning. */
const glossFrom = (text) => {
  const clean = plain(text).trim();
  const tail = clean.split(/[:.]—/).pop().trim();
  for (const candidate of [tail, clean]) {
    if (candidate && /^[a-z]{2,}\b/.test(candidate) && /[a-z]{3,}/.test(candidate.slice(0, 40))) return candidate;
  }
  return "";
};

const firstSense = (entry) => {
  const senses = entry.s ?? [];
  for (const sense of senses) {
    const gloss = glossFrom(sense.t ?? "");
    if (gloss) return shorten(gloss);
  }
  return shorten(plain(senses.find((sense) => sense.t)?.t ?? ""));
};

/* The English comes first. The row leads with the first sense in the largest
 * text on the line, then names the other lexicon that has an answer, and only
 * then prints the headwords and their links. A reader scans the meanings down
 * the passage; the citations are there when they want them. */
const LEAD_ORDER = ["ml", "as", "lsj"];
const leadRank = (result) => {
  const index = LEAD_ORDER.indexOf(result.lexicon.id);
  return index < 0 ? LEAD_ORDER.length : index;
};

function phraseMeaning(found) {
  const block = el("div", "phrase-meanings");
  // An exact match beats a guess, and Middle Liddell is read first among equals:
  // its short English sense is the quick answer a beginner wants on that line.
  const lead = [...found].sort(
    (a, b) => Number(a.how === "guess") - Number(b.how === "guess") || leadRank(a) - leadRank(b),
  )[0];
  const leadGloss = firstSense(lead.entries[0]);
  if (leadGloss) {
    const line = el("p", "phrase-meaning");
    const tag = el(
      "span",
      "phrase-meaning-tag",
      lead.how === "guess" ? `If this is ${lead.entries[0].l}` : lead.lexicon.short,
    );
    line.append(tag, document.createTextNode(leadGloss));
    block.append(line);
  }

  const others = found.filter((result) => result !== lead && firstSense(result.entries[0]));
  if (others.length) {
    const line = el("p", "phrase-others");
    others.forEach((result, index) => {
      if (index) line.append(el("span", "sep", "·"));
      const label =
        result.how === "guess"
          ? `${result.lexicon.short} · if ${result.entries[0].l}`
          : result.lexicon.short;
      line.append(el("span", "phrase-other-source", `${label}: `));
      line.append(document.createTextNode(shorten(firstSense(result.entries[0]), 90)));
    });
    block.append(line);
  }
  return block;
}

/* The headword each lexicon actually matched, with its sense count; the meaning
 * is above, so this block is the way into the full entry rather than a second
 * gloss. */
function phraseSource(result) {
  const block = el("div", "phrase-source");
  const head = el("p", "phrase-source-head");
  head.append(el("span", "mono", result.lexicon.short));
  if (!result.entries.length) {
    head.append(el("span", "phrase-none", "no entry"));
    block.append(head);
    return block;
  }
  // Homographs of one headword read as one word in a sentence; the entry shows
  // them apart.
  const entries = result.entries.filter(
    (entry, index, all) => all.findIndex((other) => other.l === entry.l) === index,
  );
  entries.forEach((entry, index) => {
    if (index) head.append(el("span", "sep", "·"));
    const button = el("button", "lemma", entry.l);
    button.type = "button";
    button.lang = "grc";
    button.title = `Open the ${result.lexicon.short} entry for ${entry.l}`;
    button.addEventListener("click", () => openWord(entry.l, { src: result.lexicon.id }));
    head.append(button);
    if (entry.s?.length) {
      head.append(el("span", "count", `${entry.s.length} ${entry.s.length === 1 ? "sense" : "senses"}`));
    }
  });

  if (result.how === "guess") {
    const badge = el("span", "badge", "guessed form");
    badge.title = "The ending was trimmed to find this headword. It is not a parse: the Perseus word study tool gives the case and the tense.";
    head.append(badge);
  }
  block.append(head);
  return block;
}

function phraseRow(row) {
  const item = el("li", "phrase-word");
  const token = el("span", "phrase-token", row.token);
  token.lang = "grc";
  item.append(token);

  const body = el("div", "phrase-body");
  if (!row.per.length) {
    body.append(el("p", "phrase-none", "Only a word is looked up."));
    item.append(body);
    return item;
  }

  const found = row.per.filter((result) => result.entries.length);
  if (!found.length) {
    body.append(el("p", "phrase-none", "No dictionary form found for this word. It may be inflected."));
  } else {
    body.append(phraseMeaning(found));
    for (const result of found) body.append(phraseSource(result));
  }

  // The links stay under every word, matched or not: no entry is exactly the
  // case where a reader needs somewhere else to look.
  const links = el("p", "phrase-links");
  links.append(link("Perseus word study", perseusMorphUrl(row.word)));
  links.append(link("Logeion", logeionUrl(row.word)));
  if (found.length && found.every((result) => result.lexicon.id !== "lsj")) {
    links.append(link("lsj.gr", lsjGrUrl(row.word)));
  }
  body.append(links);

  item.append(body);
  return item;
}

function renderPhrase(phrase, rows, truncated) {
  main.replaceChildren();
  const block = el("section", "phrase");
  const head = el("header", "phrase-head");
  const title = el("h2", null, phrase);
  title.lang = "grc";
  head.append(title);
  head.append(
    el("p", "translit", `${rows.length} ${rows.length === 1 ? "word" : "words"} · read word by word`),
  );
  block.append(head);

  const actions = el("p", "phrase-links");
  actions.append(link("Scaife corpus search for these words", scaifeSearchUrl(phrase)));
  const translate = link("Google Translate (machine translation)", translateUrl(phrase));
  translate.title = "Opens Google Translate in a new tab. It gives a machine translation, not the lexicon’s account of the words.";
  actions.append(translate);
  block.append(actions);

  const list = el("ol", "phrase-words");
  for (const row of rows) list.append(phraseRow(row));
  block.append(list);

  if (truncated) {
    block.append(el("p", "phrase-note", `Only the first ${MAX_TOKENS} words are read.`));
  }

  main.append(block);
  document.title = `${shorten(phrase, 60)} — word by word`;
}

async function openPhrase(phrase, options = {}) {
  const words = phraseWords(phrase);
  const shown = words.slice(0, MAX_TOKENS);
  say("Reading the words…");
  main.replaceChildren(el("p", "intro", "Reading the sentence word by word…"));
  try {
    const rows = await Promise.all(
      shown.map(async (token) => {
        const word = tokenWord(token);
        return { token, word, per: word ? await analyseWord(word) : [] };
      }),
    );
    renderPhrase(phrase, rows, words.length > MAX_TOKENS);
    updateUrl("", null, phrase);
    renderLetters("");
    notifyParent(phrase, options.src ?? "");
  } catch (error) {
    renderError(phrase, error);
  } finally {
    say("");
  }
}

/* One entry point for a word and for a sentence, so every route (the form, the
 * query string, a hash) reads a selection the same way. */
async function openTarget(value, options = {}) {
  const phrase = cleanPhrase(value);
  if (!phrase) {
    renderIntro();
    return;
  }
  if (isPhrase(phrase)) return openPhrase(phrase, options);
  return openWord(phrase, options);
}

function renderBrowse(letter, entries) {
  main.replaceChildren();
  const block = el("section");
  const head = el("header", "entry-head");
  head.append(el("h2", null, letter));
  head.append(el("p", "translit", `${entries.length.toLocaleString("en")} headwords starting with ${letter}`));
  block.append(head);
  const list = el("ul", "browse");
  for (const [lemma, hom, , gen] of entries) {
    const item = el("li");
    const button = el("button", null, lemma);
    button.type = "button";
    button.lang = "grc";
    button.addEventListener("click", () => openWord(lemma));
    item.append(button);
    if (hom > 1) item.append(el("span", "gram", String(hom)));
    if (gen) item.append(el("span", "gram", gen));
    list.append(item);
  }
  block.append(list);
  main.append(block);
  document.title = `${letter} — LSJ`;
}

function renderIntro() {
  main.replaceChildren();
  const block = el("section", "intro");
  block.append(el("h2", null, "Ancient Greek, read in the lexica scholars use."));
  block.append(
    el("p", null, "Select a word on any page and run the Ancient Greek lookup bookmarklet, or type a headword above — in Greek letters or in transliteration."),
    el("p", null, "The lexicon’s full text is here: the Liddell–Scott–Jones for depth, and the Middle Liddell for the shorter account a reader usually wants first. Each entry keeps its own senses, quotations and references, and links out to Perseus, Logeion, lsj.gr and Scaife."),
  );
  const note = el("p", "note");
  note.append(
    document.createTextNode("The LSJ is a historical dictionary: it records how a word was used, with the passages that show it. Read a sense as a claim with evidence attached, not as a single translation."),
  );
  block.append(note);
  main.append(block);
  document.title = "Greek lexica · LSJ and Middle Liddell";
}

/* Routing ----------------------------------------------------------------- */

function updateUrl(word, lexicon, phrase) {
  const params = new URLSearchParams();
  if (phrase) params.set("phrase", phrase);
  else if (word) params.set("word", word);
  if (lexicon && lexicon.id !== lexica()[0]?.id) params.set("src", lexicon.id);
  if (embedded) params.set("embed", "1");
  const next = `${location.pathname}${params.toString() ? `?${params}` : ""}`;
  history.replaceState(null, "", next);
}

const lexiconById = (id) => lexica().find((lexicon) => lexicon.id === id) ?? lexica()[0];

async function openWord(word, options = {}) {
  const clean = cleanWord(word);
  if (!clean) {
    renderIntro();
    return;
  }
  const all = lexica();
  if (!all.length) {
    renderError(clean, new Error("the lexicon metadata did not load"));
    return;
  }

  let active = lexiconById(options.src);
  say("Looking up…");
  main.replaceChildren(el("p", "intro", `Looking up “${clean}”…`));
  try {
    let match = matchEntries(await chunkFor(active, clean), clean);
    // A word can be in one lexicon and not the other; answer with the one that
    // has it rather than sending the reader to a miss.
    if (!match.entries.length) {
      for (const other of all.filter((lexicon) => lexicon.id !== active.id)) {
        const alt = matchEntries(await chunkFor(other, clean), clean);
        if (alt.entries.length) {
          active = other;
          match = alt;
          break;
        }
      }
    }

    if (match.entries.length) {
      const headword = match.entries[0].l;
      const availability = await sourcesFor(headword);
      renderEntry(match.entries, active, availability);
      updateUrl(headword, active);
      renderLetters(fold(headword)[0]);
      notifyParent(headword, active.id);
    } else {
      renderMissing(clean, suggestHeadwords(await chunkFor(active, clean), clean), active);
      updateUrl(clean, active);
      notifyParent(clean, active.id);
    }
  } catch (error) {
    renderError(clean, error);
    notifyParent(clean, active?.id ?? "");
  } finally {
    say("");
  }
}

function renderError(word, error) {
  main.replaceChildren();
  const block = el("section", "missing");
  block.append(el("p", "mono", "Lookup failed"));
  block.append(el("h2", null, `Could not read the entry for “${word}”.`));
  block.append(el("p", null, String(error?.message ?? error)));
  block.append(el("p", null, "The data files are served beside this page. If the page was opened from a file, serve the folder over HTTP instead."));
  main.append(block);
}

async function browse(letter) {
  say("Loading…");
  try {
    const entries = await indexFor(lexica()[0], letter);
    renderBrowse(letter, entries);
    renderLetters(letter);
    updateUrl("");
    input.value = "";
    input.focus();
  } catch (error) {
    renderError(letter, error);
  } finally {
    say("");
  }
}

/* Search ------------------------------------------------------------------ */

let searchToken = 0;
let selected = -1;

const closeSuggestions = () => {
  suggestions.hidden = true;
  suggestions.replaceChildren();
  selected = -1;
};

const showSuggestions = (matches) => {
  suggestions.replaceChildren();
  const shown = matches.slice(0, 12);
  shown.forEach(([lemma, hom]) => {
    const button = el("button");
    button.type = "button";
    button.setAttribute("aria-selected", "false");
    button.append(el("span", "greek", lemma));
    button.append(el("span", "latin", translit(lemma)));
    if (hom > 1) button.append(el("span", "gram", String(hom)));
    button.addEventListener("mousedown", (event) => {
      event.preventDefault();
      openWord(lemma);
      closeSuggestions();
      input.value = lemma;
    });
    suggestions.append(button);
  });
  suggestions.hidden = shown.length === 0;
  selected = -1;
};

async function search() {
  const query = cleanWord(input.value);
  if (!query) {
    closeSuggestions();
    return;
  }
  const token = ++searchToken;
  const letter = letterOf(query);
  try {
    const entries = await indexFor(lexica()[0], letter);
    if (token !== searchToken) return;
    const key = fold(query);
    const latin = query.toLowerCase();
    const matches = entries
      .filter(([lemma]) => fold(lemma).startsWith(key) || lemma.toLowerCase().startsWith(latin) || translit(lemma).startsWith(latin))
      .sort((a, b) => a[0].localeCompare(b[0], "el"));
    showSuggestions(matches);
  } catch {
    closeSuggestions();
  }
}

input.addEventListener("input", search);

input.addEventListener("keydown", (event) => {
  const buttons = [...suggestions.querySelectorAll("button")];
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    if (!buttons.length) return;
    event.preventDefault();
    selected = (selected + (event.key === "ArrowDown" ? 1 : buttons.length - 1)) % buttons.length;
    buttons.forEach((button, index) => button.setAttribute("aria-selected", String(index === selected)));
    buttons[selected].scrollIntoView({ block: "nearest" });
  } else if (event.key === "Enter" && selected >= 0 && buttons[selected]) {
    event.preventDefault();
    buttons[selected].dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  } else if (event.key === "Escape") {
    closeSuggestions();
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  closeSuggestions();
  openTarget(input.value);
});

document.addEventListener("click", (event) => {
  if (!form.contains(event.target)) closeSuggestions();
});

window.addEventListener("hashchange", () => {
  const target = parsePhrase(location.search, location.hash);
  if (target) openTarget(target);
});

/* Focus inside a frame swallows Escape before the panel that framed the page
 * can hear it, so the page asks the panel to close instead. */
if (embedded) {
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    window.parent.postMessage({ type: "bl-lexicon-close" }, "*");
  });
}

/* Boot -------------------------------------------------------------------- */

async function boot() {
  try {
    meta = await json("data/meta.json");
    renderMasthead();
    renderColophon();
    renderLetters("");
  } catch {
    meta = null;
  }
  const params = new URLSearchParams(location.search);
  const target = parsePhrase(location.search, location.hash);
  if (target) {
    input.value = target;
    await openTarget(target, { src: params.get("src") ?? "" });
  } else {
    renderIntro();
    notifyParent("");
  }
}

boot();
