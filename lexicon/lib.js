/* The pure part of the lexicon page: folding, transliteration, Beta Code,
 * routing and matching. No DOM and no fetch, so tests can run it in Node. */

/* File letters: one Latin letter per Greek letter, the same table
 * scripts/build-lexicon.mjs uses for its chunk names. */
export const FILE_LETTER = {
  α: "a", β: "b", γ: "g", δ: "d", ε: "e", ζ: "z", η: "h", θ: "q", ι: "i",
  κ: "k", λ: "l", μ: "m", ν: "n", ξ: "c", ο: "o", π: "p", ρ: "r", σ: "s",
  τ: "t", υ: "u", φ: "f", χ: "x", ψ: "y", ω: "w",
};

/* How the page spells a headword in Latin letters. Digraphs first, and rough
 * breathings take an h, so a reader can search for what they can pronounce. */
const TRANSLIT = [
  ["ου", "ou"], ["αι", "ai"], ["ει", "ei"], ["οι", "oi"], ["υι", "yi"],
  ["αυ", "au"], ["ευ", "eu"], ["ηυ", "ēu"], ["ωυ", "ōu"],
  ["α", "a"], ["β", "b"], ["γ", "g"], ["δ", "d"], ["ε", "e"], ["ζ", "z"],
  ["η", "ē"], ["θ", "th"], ["ι", "i"], ["κ", "k"], ["λ", "l"], ["μ", "m"],
  ["ν", "n"], ["ξ", "x"], ["ο", "o"], ["π", "p"], ["ρ", "r"], ["σ", "s"],
  ["ς", "s"], ["τ", "t"], ["υ", "y"], ["φ", "ph"], ["χ", "ch"], ["ψ", "ps"],
  ["ω", "ō"],
];

/* Fold to a matching key: lower case, no accents or breathings, final sigma
 * as sigma. λογος, ΛΟΓΟΣ and λόγος all meet at λογοσ. */
export function fold(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ς/g, "σ")
    .normalize("NFC");
}

/* Two Greek letters, as one Latin letter each, and one letter for a one-letter
 * headword. Must stay in step with the builder: a mismatch sends the page to a
 * file that does not exist. */
export function prefixOf(word) {
  const letters = [...fold(word)];
  if (!letters.length || !FILE_LETTER[letters[0]]) return "other";
  const second = letters[1];
  return FILE_LETTER[letters[0]] + (second && FILE_LETTER[second] ? FILE_LETTER[second] : "");
}

export function translit(word) {
  // One pass over the decomposed word: a base letter remembers whether a
  // rough breathing follows it, and every other mark is dropped.
  const bases = [];
  for (const character of String(word ?? "").normalize("NFD")) {
    if (character === "\u0314") {
      if (bases.length) bases[bases.length - 1].rough = true;
      continue;
    }
    if (/\p{M}/u.test(character)) continue;
    bases.push({ letter: character.toLowerCase(), rough: false });
  }

  let result = "";
  for (let index = 0; index < bases.length; index += 1) {
    const pair = bases[index].letter + (bases[index + 1]?.letter ?? "");
    const digraph = TRANSLIT.find(([greek]) => greek.length === 2 && greek === pair);
    if (digraph) {
      result += digraph[1];
      index += 1;
      continue;
    }
    const single = TRANSLIT.find(([greek]) => greek.length === 1 && greek === bases[index].letter);
    result += (bases[index].rough ? "h" : "") + (single ? single[1] : bases[index].letter);
  }
  return result;
}

/* The first letter to read for a query, Greek or Latin. Searching "logos"
 * reads the λ index; "λόγος" reads the same one. */
export function letterOf(query) {
  const cleaned = cleanWord(query);
  if (!cleaned) return "";
  const first = fold(cleaned)[0];
  if (FILE_LETTER[first]) return first;
  const latin = cleaned[0].toLowerCase();
  const pairs = [["th", "θ"], ["ch", "χ"], ["ps", "ψ"], ["ph", "φ"], ["kh", "χ"]];
  const pair = pairs.find(([prefix]) => cleaned.slice(0, 2).toLowerCase() === prefix);
  if (pair) return pair[1];
  const reverse = Object.fromEntries(Object.entries(FILE_LETTER).map(([greek, value]) => [value, greek]));
  return reverse[latin] ?? "";
}

/* What a selection or a typed phrase means: the first token, without the
 * punctuation a sentence wraps it in, in one Unicode form. */
export function cleanWord(value) {
  const first = String(value ?? "").trim().split(/\s+/).filter(Boolean)[0] ?? "";
  return first.replace(/^[^\p{L}\p{M}]+|[^\p{L}\p{M}]+$/gu, "").normalize("NFC").slice(0, 60);
}

export function parseTarget(search, hash) {
  const params = new URLSearchParams(String(search ?? "").replace(/^\?/, ""));
  const fromQuery = cleanWord(params.get("word") ?? "");
  if (fromQuery) return fromQuery;
  return cleanWord(decodeURIComponent(String(hash ?? "").replace(/^#\/?/, "")));
}

export function isEmbedded(search) {
  return new URLSearchParams(String(search ?? "").replace(/^\?/, "")).get("embed") === "1";
}

/* Entries that answer a word. An exact headword wins; otherwise a headword
 * that folds to the same key (λογος → λόγος). Every homograph is returned so
 * the two ἀ entries are read as two, not one. */
export function matchEntries(entries, word) {
  const list = Array.isArray(entries) ? entries : [];
  const exact = list.filter((entry) => entry.l === word);
  if (exact.length) return { entries: exact, how: "exact" };
  const key = fold(word);
  const folded = list.filter((entry) => fold(entry.l) === key);
  if (folded.length) return { entries: folded, how: "folded" };
  return { entries: [], how: "none" };
}

/* The same match against a letter index, whose rows are
 * [lemma, homograph, perseus id, article]. */
export function matchIndex(rows, word) {
  const list = (Array.isArray(rows) ? rows : []).map(([l, h, id, g]) => ({ l, h, id, g }));
  return matchEntries(list, word);
}

/* Headwords worth offering when the exact word is missing: same first four
 * letters after folding, so λόγου still shows λόγος and λογίζομαι. */
export function suggestHeadwords(entries, word, limit = 12) {
  const key = fold(word);
  if (!key) return [];
  const stem = [...key].slice(0, Math.min(4, key.length)).join("");
  return (Array.isArray(entries) ? entries : [])
    .filter((entry) => {
      const folded = fold(entry.l);
      return folded.startsWith(stem) || stem.startsWith(folded);
    })
    .slice(0, limit);
}

export function bibliographicCitation(entry, lexicon) {
  const hom = entry?.h > 1 ? ` (${entry.h})` : "";
  const title = lexicon?.citation ?? "";
  return `${title}, s.v. “${entry?.l ?? ""}”${hom}.`;
}

/* Perseus Beta Code, the encoding its lexica are stored in. Middle Liddell is
 * read from it and the Perseus deep links are written in it. */
const BETA_LETTER = {
  a: "α", b: "β", g: "γ", d: "δ", e: "ε", z: "ζ", h: "η", q: "θ", i: "ι",
  k: "κ", l: "λ", m: "μ", n: "ν", c: "ξ", o: "ο", p: "π", r: "ρ", s: "σ",
  j: "ς", t: "τ", u: "υ", f: "φ", x: "χ", y: "ψ", w: "ω",
};
const GREEK_BETA = Object.fromEntries(
  Object.entries(BETA_LETTER).map(([beta, greek]) => [greek, beta === "j" ? "s" : beta]),
);
/* In Beta Code `(` is the rough breathing and `)` the smooth one: ὁ is o( and
 * ἀ is a). Getting these the wrong way round turns every aspirate into a
 * smooth vowel, which is the sort of error a dictionary must not make. */
const BETA_MARK = {
  "(": "\u0314", ")": "\u0313", "/": "\u0301", "\\": "\u0300",
  "=": "\u0302", "|": "\u0345", "+": "\u0308",
};
const MARK_BETA = {
  "\u0314": "(", "\u0313": ")", "\u0301": "/", "\u0300": "\\",
  "\u0302": "=", "\u0345": "|", "\u0308": "+",
};

/* Beta Code to Unicode: base letter, then breathing, accent and iota
 * subscript as combining marks, composed afterwards. A trailing s is a final
 * sigma, which is what a Greek word ends with. */
export function betaToUnicode(value) {
  const text = String(value ?? "");
  let out = "";
  for (let index = 0; index < text.length; index += 1) {
    let letter = text[index];
    let upper = false;
    if (letter === "*") {
      upper = true;
      letter = text[++index] ?? "";
    }
    const base = BETA_LETTER[letter];
    if (!base) {
      out += (upper ? "*" : "") + letter;
      continue;
    }
    let marks = "";
    while (index + 1 < text.length && BETA_MARK[text[index + 1]]) marks += BETA_MARK[text[++index]];
    const atEnd = index + 1 >= text.length || !/[A-Za-z*]/.test(text[index + 1]);
    const greek = upper ? base.toUpperCase() : letter === "s" && atEnd ? "ς" : base;
    out += (greek + marks).normalize("NFC");
  }
  return out;
}

/* Unicode to Beta Code, for the Perseus deep links: λόγος → lo/gos. */
export function unicodeToBeta(value) {
  let out = "";
  for (const character of String(value ?? "").normalize("NFD")) {
    if (/\p{M}/u.test(character)) {
      out += MARK_BETA[character] ?? "";
      continue;
    }
    const lower = character.toLowerCase();
    const beta = GREEK_BETA[lower];
    if (!beta) {
      out += character;
      continue;
    }
    out += (character !== lower ? "*" : "") + beta;
  }
  return out;
}

export const perseusUrl = (id) =>
  id
    ? `https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.04.0057:entry=${encodeURIComponent(id)}`
    : "https://www.perseus.tufts.edu/hopper/collection?collection=Perseus:collection:Greco-Roman";
export const perseusMiddleLiddellUrl = (word) =>
  `https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.04.0058:entry=${encodeURIComponent(unicodeToBeta(word))}`;
export const perseusMorphUrl = (word) =>
  `https://www.perseus.tufts.edu/hopper/morph?l=${encodeURIComponent(unicodeToBeta(word))}&la=greek`;
export const scaifeSearchUrl = (word) => `https://scaife.perseus.org/search/?q=${encodeURIComponent(word)}`;
export const logeionUrl = (word) => `https://logeion.uchicago.edu/lookup/${encodeURIComponent(word)}`;
export const lsjGrUrl = (word) => `https://lsj.gr/wiki/${encodeURIComponent(word)}`;

/* The grammatical labels LSJ compresses. Shown in the page's legend so a
 * reader who is not a classicist can still read "aor. part. med.". */
export const ABBREVIATIONS = [
  ["acc.", "accusative"], ["act.", "active"], ["adj.", "adjective"], ["adv.", "adverb"],
  ["aor.", "aorist"], ["c.", "cum (with)"], ["cf.", "confer (compare)"], ["dat.", "dative"],
  ["decl.", "declension"], ["dual", "dual number"], ["f.", "feminine"], ["fut.", "future"],
  ["gen.", "genitive"], ["ib.", "ibidem (same work)"], ["imper.", "imperative"],
  ["impf.", "imperfect"], ["indecl.", "indeclinable"], ["inf.", "infinitive"],
  ["m.", "masculine"], ["med.", "middle"], ["n.", "neuter"], ["opt.", "optative"],
  ["part.", "participle"], ["pass.", "passive"], ["pf.", "perfect"], ["pl.", "plural"],
  ["plqpf.", "pluperfect"], ["prep.", "preposition"], ["pres.", "present"],
  ["pron.", "pronoun"], ["sg.", "singular"], ["subj.", "subjunctive"], ["v.", "vide (see)"],
];
