#!/usr/bin/env node
/**
 * Builds the LSJ data the lexicon page reads.
 *
 * Input is the Perseus LSJ as Unicode XML, one file per alphabetic division:
 * https://github.com/gcelano/LSJ_GreekUnicode (the Perseus text, converted from
 * Beta Code by Giuseppe Celano; Perseus publishes it under CC BY-SA).
 *
 *   node scripts/build-lexicon.mjs --source=/path/to/lsj-xml
 *
 * It writes, under lexicon/data/:
 *   index/<letter>.json every headword under one letter, for search and the
 *                       browse list; a page only reads the letter it is on
 *   e/<prefix>.json     full entries whose headword starts with that
 *                       transliterated two-letter prefix
 *   meta.json           counts, source and licence, for the page's colophon
 *
 * Each sense keeps the LSJ text as it reads, quotations and references in
 * place: taking the quotations out leaves punctuation hanging ("account of
 * money handled,;") and the citation is the evidence for the sense. The page
 * links every entry to Perseus, whose copy hyperlinks each reference, and
 * explains how to read the abbreviated ones.
 */
import { readdir, readFile, mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "lexicon", "data");
const sourceArg = process.argv.find((arg) => arg.startsWith("--source="))?.slice("--source=".length);
if (!sourceArg) {
  console.error("usage: node scripts/build-lexicon.mjs --source=/path/to/lsj-xml");
  process.exit(1);
}
const sourceDir = path.resolve(sourceArg);

/* One letter each, so a transliterated filename is unique and URL-safe. The
 * digraphs a reader would expect (th, ch, ps) are not used here: this is a
 * filename, and the page does the reader-facing transliteration. */
const LATIN = {
  α: "a", β: "b", γ: "g", δ: "d", ε: "e", ζ: "z", η: "h", θ: "q", ι: "i",
  κ: "k", λ: "l", μ: "m", ν: "n", ξ: "c", ο: "o", π: "p", ρ: "r", σ: "s",
  τ: "t", υ: "u", φ: "f", χ: "x", ψ: "y", ω: "w",
};

/* Fold a headword to the form used for matching: lower case, no accents or
 * breathings, final sigma as sigma. A reader who types λογος must land on
 * λόγος, and one who types ΛΟΓΟΣ must too. */
const fold = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ς/g, "σ")
    .normalize("NFC");

/* One letter for a one-letter headword (the article, the alphabet entries),
 * two otherwise. A second character that is not Greek falls back to the first,
 * so every headword lands in a file the page can compute. */
const prefixOf = (lemma) => {
  const letters = [...fold(lemma)];
  if (!letters.length || !LATIN[letters[0]]) return "other";
  const second = letters[1];
  return LATIN[letters[0]] + (second && LATIN[second] ? LATIN[second] : "");
};

/* Parsing -----------------------------------------------------------------
 * A small tag walker rather than an XML dependency: the files are large, flat
 * and regular, and each node keeps its children in document order next to the
 * text between them, which is what mixed Greek/English prose needs.
 */
const TAG = /<(\/?)([A-Za-z][\w.:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;

const attrsOf = (raw) => {
  const attrs = {};
  for (const match of raw.matchAll(/([\w.:-]+)\s*=\s*"([^"]*)"/g)) attrs[match[1]] = match[2];
  return attrs;
};

function parse(xml) {
  const top = { name: "#root", attrs: {}, parts: [] };
  const stack = [top];
  let cursor = 0;
  let match;
  TAG.lastIndex = 0;
  while ((match = TAG.exec(xml))) {
    const [, closing, name, attributes, selfClosing] = match;
    const text = xml.slice(cursor, match.index);
    if (text) stack.at(-1).parts.push(text);
    cursor = TAG.lastIndex;
    if (closing) {
      for (let index = stack.length - 1; index > 0; index -= 1) {
        if (stack[index].name === name) {
          stack.length = index;
          break;
        }
      }
      continue;
    }
    const node = { name, attrs: attrsOf(attributes), parts: [] };
    stack.at(-1).parts.push(node);
    if (!selfClosing) stack.push(node);
  }
  const tail = xml.slice(cursor);
  if (tail) stack.at(-1).parts.push(tail);
  return top;
}

const tidy = (text) =>
  text
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:·)\]])/g, "$1")
    .replace(/([([{])\s+/g, "$1")
    .replace(/\s+([’'᾽])/g, "$1")
    .trim();

/* Mixed content as prose. Block elements are skipped by name; an entry's
 * nested sub-entries are skipped too, because they are entries of their own. */
function textOf(node, skip) {
  const pieces = [];
  const walk = (current) => {
    for (const part of current.parts) {
      if (typeof part === "string") pieces.push(part);
      else if (!skip.has(part.name) && part.name !== "entryFree") {
        pieces.push(" ");
        walk(part);
        pieces.push(" ");
      }
    }
  };
  walk(node);
  return tidy(pieces.join(""));
}

function nodesNamed(node, name, stopAt = "sense") {
  const found = [];
  const walk = (current) => {
    for (const part of current.parts) {
      if (typeof part === "string") continue;
      if (part.name === name) found.push(part);
      else if (part.name !== stopAt) walk(part);
    }
  };
  walk(node);
  return found;
}

const NESTED_SENSES = new Set(["sense"]);

function readSenses(node, level, out) {
  for (const part of node.parts) {
    if (typeof part === "string" || part.name !== "sense") continue;
    const text = textOf(part, NESTED_SENSES);
    const number = part.attrs.n ?? "";
    if (text) out.push({ lv: level, n: number, t: text });
    readSenses(part, level + 1, out);
  }
}

function readEntry(node) {
  const key = node.attrs.key ?? "";
  const numbered = key.match(/^(.*?)(\d+)$/);
  const lemma = numbered && numbered[1] ? numbered[1] : key;
  const hom = numbered && numbered[1] ? Number(numbered[2]) : 1;
  const direct = (name) => node.parts.filter((part) => typeof part !== "string" && part.name === name);

  const entry = { l: lemma, h: hom, id: node.attrs.id ?? "" };
  // Only alternate spellings that differ from the headword; the rest is noise.
  const folded = fold(lemma);
  const orth = direct("orth")
    .map((item) => textOf(item, new Set()).replace(/[,\s]+$/, ""))
    .filter((spelling) => spelling && fold(spelling) !== folded);
  if (orth.length) entry.o = orth;
  const gen = direct("gen")[0];
  if (gen) entry.g = textOf(gen, new Set());
  const pos = direct("itype")
    .filter((item) => item.attrs.lang !== "greek")
    .map((item) => textOf(item, new Set()))
    .filter(Boolean);
  if (pos.length) entry.p = pos.join(" ");
  const dial = direct("dial").map((item) => textOf(item, new Set())).filter(Boolean);
  if (dial.length) entry.d = dial.join(" ");
  const etym = direct("etym")[0];
  if (etym) entry.e = textOf(etym, new Set());
  const head = textOf(node, new Set(["sense", "entryFree"]));
  if (head) entry.t = head;
  const senses = [];
  readSenses(node, 1, senses);
  if (senses.length) entry.s = senses;
  return entry;
}

/* Build ------------------------------------------------------------------- */
const files = (await readdir(sourceDir)).filter((name) => /^grc\.lsj\.perseus-eng\d+\.xml$/.test(name)).sort();
if (!files.length) {
  console.error(`no grc.lsj.perseus-eng*.xml files in ${sourceDir}`);
  process.exit(1);
}

const chunks = new Map();
const indexByLetter = new Map();
let entries = 0;
let unparsed = 0;

for (const file of files) {
  const xml = await readFile(path.join(sourceDir, file), "utf8");
  const start = xml.indexOf("<entryFree");
  const end = xml.lastIndexOf("</entryFree>");
  if (start < 0 || end < 0) {
    console.error(`${file}: no entries`);
    continue;
  }
  const body = parse(xml.slice(start, end + "</entryFree>".length));
  const walk = (node) => {
    for (const part of node.parts) {
      if (typeof part === "string") continue;
      if (part.name === "entryFree") {
        const entry = readEntry(part);
        if (!entry.l) {
          unparsed += 1;
          continue;
        }
        const prefix = prefixOf(entry.l);
        if (!chunks.has(prefix)) chunks.set(prefix, []);
        chunks.get(prefix).push(entry);
        const letter = fold(entry.l)[0] || "";
        if (LATIN[letter]) {
          if (!indexByLetter.has(letter)) indexByLetter.set(letter, []);
          indexByLetter.get(letter).push([entry.l, entry.h, entry.id, entry.g || ""]);
        }
        entries += 1;
      }
      walk(part);
    }
  };
  walk(body);
  console.log(`${file}: ${entries} entries so far`);
}

await rm(outDir, { recursive: true, force: true });
await mkdir(path.join(outDir, "e"), { recursive: true });

let bytes = 0;
for (const [prefix, list] of [...chunks].sort()) {
  list.sort((a, b) => a.l.localeCompare(b.l, "el") || a.h - b.h);
  const json = JSON.stringify(list);
  bytes += Buffer.byteLength(json);
  await writeFile(path.join(outDir, "e", `${prefix}.json`), json);
}

const letters = [...indexByLetter.keys()].sort((a, b) => a.localeCompare(b, "el"));
await mkdir(path.join(outDir, "index"), { recursive: true });
let indexBytes = 0;
const counts = {};
for (const letter of letters) {
  const list = indexByLetter.get(letter).sort((a, b) => a[0].localeCompare(b[0], "el") || a[1] - b[1]);
  const json = JSON.stringify(list);
  indexBytes += Buffer.byteLength(json);
  counts[letter] = list.length;
  await writeFile(path.join(outDir, "index", `${LATIN[letter]}.json`), json);
}

const headwords = letters.reduce((sum, letter) => sum + counts[letter], 0);

const meta = {
  built: new Date().toISOString().slice(0, 10),
  entries,
  headwords,
  counts,
  letters,
  prefixes: chunks.size,
  source: {
    name: "Liddell–Scott–Jones, A Greek-English Lexicon, 9th ed. (1940), with the 1968 supplement",
    publisher: "Clarendon Press, Oxford",
    digitisation: "Perseus Digital Library, Tufts University",
    text: "https://github.com/PerseusDL/lexica",
    unicode: "https://github.com/gcelano/LSJ_GreekUnicode",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  format: "Entries omit the Greek quotations; every sense keeps its LSJ text and its references. The Perseus entry link opens the entry with the quotations.",
};

await writeFile(path.join(outDir, "meta.json"), `${JSON.stringify(meta, null, 2)}\n`);

console.log(
  `wrote ${chunks.size} entry files (${(bytes / 1048576).toFixed(1)} MB), ` +
    `${letters.length} index files (${(indexBytes / 1048576).toFixed(1)} MB), ` +
    `${entries} entries${unparsed ? `, ${unparsed} unreadable` : ""}`,
);
