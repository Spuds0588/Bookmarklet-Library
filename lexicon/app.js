import {
  ABBREVIATIONS,
  bibliographicCitation,
  cleanWord,
  FILE_LETTER,
  fold,
  isEmbedded,
  letterOf,
  logeionUrl,
  lsjGrUrl,
  matchEntries,
  parseTarget,
  perseusUrl,
  prefixOf,
  suggestHeadwords,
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

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
};

const link = (label, href, className) => {
  const node = el("a", className, label);
  node.href = href;
  node.rel = "noopener noreferrer";
  node.target = "_blank";
  return node;
};

const json = async (path) => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} (${response.status})`);
  return response.json();
};

const say = (message) => {
  status.textContent = message || "";
  status.hidden = !message;
};

const chunkFor = async (word) => {
  const prefix = prefixOf(word);
  if (prefix === "other") return [];
  if (!chunks.has(prefix)) chunks.set(prefix, await json(`data/e/${prefix}.json`));
  return chunks.get(prefix);
};

const indexFor = async (letter) => {
  if (!FILE_LETTER[letter]) return [];
  if (!indexes.has(letter)) indexes.set(letter, await json(`data/index/${FILE_LETTER[letter]}.json`));
  return indexes.get(letter);
};

const notifyParent = (word) => {
  if (window.parent === window) return;
  try {
    window.parent.postMessage({ type: "bl-lexicon-ready", word: word ?? "" }, "*");
  } catch {
    /* A parent that is gone is not this page's problem. */
  }
};

/* Rendering --------------------------------------------------------------- */

function renderMasthead() {
  if (!meta) return;
  document.querySelector(".masthead .sub").textContent =
    `${meta.source.name.replace(/, with the 1968 supplement$/, "")} · ${meta.headwords.toLocaleString("en")} headwords`;
}

function renderColophon() {
  colophon.replaceChildren();
  if (!meta) return;
  const line = el("p");
  line.append(
    el("span", "mono", "Source"),
    document.createTextNode(` ${meta.source.name}. Digitised by the `),
    link("Perseus Digital Library", meta.source.text),
    document.createTextNode("; Unicode text from "),
    link("Giuseppe Celano’s conversion", meta.source.unicode),
    document.createTextNode(`. ${meta.entries.toLocaleString("en")} entries, built ${meta.built}.`),
  );
  const licence = el("p");
  licence.append(
    el("span", "mono", "Licence"),
    document.createTextNode(" Text "),
    link("CC BY-SA 4.0", meta.source.licenceUrl),
    document.createTextNode(
      ". Quotations and references are the LSJ’s own. This page keeps the LSJ text whole and links each entry to Perseus, whose copy links every reference.",
    ),
  );
  const built = el("p", "built");
  built.append(
    el("span", "mono", "Rebuild"),
    document.createTextNode(" node scripts/build-lexicon.mjs --source=<the Perseus XML>"),
  );
  colophon.append(line, licence, built);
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

function senseList(entry) {
  const list = el("ol", "senses");
  for (const sense of entry.s || []) {
    const level = Math.min(sense.lv || 1, 5);
    const item = el("li", `sense lv${level}`);
    item.append(el("span", "n", sense.n || "·"));
    item.append(el("p", null, sense.t));
    list.append(item);
  }
  return list;
}

function sourceAside(entry) {
  const aside = el("aside", "aside");
  aside.append(el("h3", "mono", "Source & citation"));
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

  row("Cite this", el("span", null, bibliographicCitation(entry)));
  row("Full entry", link("Perseus, with citations linked", perseusUrl(entry.id)));
  row("Other lexica", link("Logeion", logeionUrl(entry.l)), link("lsj.gr", lsjGrUrl(entry.l)));
  row("Licence", link("CC BY-SA 4.0", meta?.source.licenceUrl ?? "https://creativecommons.org/licenses/by-sa/4.0/"));
  aside.append(dl);
  return aside;
}

function readingGuide() {
  const details = el("details", "reading");
  details.append(el("summary", null, "How to read an LSJ entry"));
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

function renderEntry(entries) {
  main.replaceChildren();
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
      head.append(el("p", "lead", entry.t));
    }
    article.append(head);

    if (entry.s?.length) article.append(senseList(entry));
    if (entry.e) {
      const etym = el("section", "etym");
      etym.append(el("h3", "mono", "Etymology"), el("p", null, entry.e));
      article.append(etym);
    }
    article.append(sourceAside(entry));
    article.append(readingGuide());
    main.append(article);
    if (index === 0) document.title = `${entry.l} — LSJ`;
  });
}

function renderMissing(word, near) {
  main.replaceChildren();
  const block = el("section", "missing");
  block.append(el("p", "mono", "Not in the lexicon"));
  block.append(el("h2", null, "No LSJ headword matches this word."));
  const note = el("p");
  note.append(
    document.createTextNode(`“${word}” may be an inflected form: the LSJ lists headwords, not every case or tense. `),
    link("Logeion", logeionUrl(word)),
    document.createTextNode(" parses inflected forms and reads the same lexica."),
  );
  block.append(note);
  if (near.length) {
    block.append(el("p", "mono", "Headwords nearby"));
    const list = el("ul");
    for (const entry of near) list.append(el("li", null, entry.l));
    block.append(list);
  }
  main.append(block);
  document.title = `${word} — not in the LSJ`;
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
  block.append(el("h2", null, "A lexicon of ancient Greek, read in the browser."));
  block.append(
    el("p", null, "Select a word on any page and run the Ancient Greek lookup bookmarklet, or type a headword above — in Greek letters or in transliteration."),
    el("p", null, "Each entry is the Liddell–Scott–Jones text with its own senses, quotations and references. Every entry links to Perseus for the citations, and to Logeion and lsj.gr for the other classical lexica."),
  );
  const note = el("p", "note");
  note.append(
    document.createTextNode("The LSJ is a historical dictionary: it records how a word was used, with the passages that show it. Read a sense as a claim with evidence attached, not as a single translation."),
  );
  block.append(note);
  main.append(block);
  document.title = "LSJ · A Greek–English Lexicon";
}

/* Routing ----------------------------------------------------------------- */

function updateUrl(word) {
  const params = new URLSearchParams();
  if (word) params.set("word", word);
  if (embedded) params.set("embed", "1");
  const next = `${location.pathname}${params.toString() ? `?${params}` : ""}`;
  history.replaceState(null, "", next);
}

async function openWord(word) {
  const clean = cleanWord(word);
  if (!clean) {
    renderIntro();
    return;
  }
  say("Looking up…");
  main.replaceChildren(el("p", "intro", `Looking up “${clean}”…`));
  try {
    const entries = await chunkFor(clean);
    const match = matchEntries(entries, clean);
    if (match.entries.length) {
      renderEntry(match.entries);
      updateUrl(match.entries[0].l);
      renderLetters(fold(match.entries[0].l)[0]);
      notifyParent(match.entries[0].l);
    } else {
      renderMissing(clean, suggestHeadwords(entries, clean));
      updateUrl(clean);
      notifyParent(clean);
    }
  } catch (error) {
    renderError(clean, error);
    notifyParent(clean);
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
    const entries = await indexFor(letter);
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

const showSuggestions = (matches, query) => {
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
    const entries = await indexFor(letter);
    if (token !== searchToken) return;
    const key = fold(query);
    const latin = query.toLowerCase();
    const matches = entries
      .filter(([lemma]) => fold(lemma).startsWith(key) || lemma.toLowerCase().startsWith(latin) || translit(lemma).startsWith(latin))
      .sort((a, b) => a[0].localeCompare(b[0], "el"));
    showSuggestions(matches, query);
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
  openWord(input.value);
});

document.addEventListener("click", (event) => {
  if (!form.contains(event.target)) closeSuggestions();
});

window.addEventListener("hashchange", () => {
  const word = parseTarget(location.search, location.hash);
  if (word) openWord(word);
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
  const target = parseTarget(location.search, location.hash);
  if (target) {
    input.value = target;
    await openWord(target);
  } else {
    renderIntro();
    notifyParent("");
  }
}

boot();
