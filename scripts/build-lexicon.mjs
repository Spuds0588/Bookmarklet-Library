#!/usr/bin/env node
/**
 * Builds the lexicon data the page reads.
 *
 *   node scripts/build-lexicon.mjs --source=/path/to/lsj-xml [--ml=/path/to/ml.xml]
 *
 * --source is a directory of the Perseus LSJ as Unicode XML, one file per
 * alphabetic division (https://github.com/gcelano/LSJ_GreekUnicode). --ml is
 * Perseus's Middle Liddell XML, which is Beta Code and is converted here.
 *
 * It writes, under lexicon/data/:
 *   index/<letter>.json     LSJ headwords under one letter
 *   e/<prefix>.json         LSJ entries whose headword starts with that prefix
 *   ml/index/<letter>.json  the same for Middle Liddell
 *   ml/e/<prefix>.json
 *   meta.json               counts, lexica, source and licence for the page
 *
 * Both lexica keep every sense with its number, depth, quotations and
 * references. Taking the quotations out was tried and rejected: the LSJ's
 * punctuation hangs on them and the quotation is the evidence for the sense.
 * Each entry links to Perseus, whose copy hyperlinks every reference.
 */
import { readdir, readFile, mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { betaToUnicode, FILE_LETTER, fold, prefixOf } from "../lexicon/lib.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "lexicon", "data");
const arg = (name) => process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);

const sourceDir = arg("source");
const mlFile = arg("ml");
const asFile = arg("as");
if (!sourceDir && !asFile) {
  console.error(
    "usage: node scripts/build-lexicon.mjs --source=/path/to/lsj-xml [--ml=/path/to/ml.xml] [--as=/path/to/abbott-smith.xml]",
  );
  console.error("       node scripts/build-lexicon.mjs --as=/path/to/abbott-smith.xml   (adds Abbott-Smith to the built data)");
  process.exit(1);
}

const LEXICA = {
  lsj: {
    id: "lsj",
    name: "Liddell–Scott–Jones",
    short: "LSJ",
    title: "A Greek–English Lexicon, 9th edition (1940), with the 1968 supplement",
    citation:
      "Liddell, Scott & Jones, A Greek–English Lexicon, 9th ed. with the 1968 supplement (Oxford: Clarendon, 1940)",
    path: "",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    text: "https://github.com/PerseusDL/lexica",
    unicode: "https://github.com/gcelano/LSJ_GreekUnicode",
  },
  ml: {
    id: "ml",
    name: "Middle Liddell",
    short: "Middle Liddell",
    title: "An Intermediate Greek–English Lexicon (1889)",
    citation: "Liddell & Scott, An Intermediate Greek–English Lexicon (Oxford: Clarendon, 1889)",
    path: "ml",
    licence: "CC BY-SA 3.0 US",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/3.0/us/",
    text: "https://github.com/blinskey/middle-liddell",
    unicode: "",
  },
  as: {
    id: "as",
    name: "Abbott-Smith",
    short: "Abbott-Smith",
    title: "A Manual Greek Lexicon of the New Testament (1922)",
    citation: "Abbott-Smith, A Manual Greek Lexicon of the New Testament (New York: Scribner’s, 1922)",
    path: "as",
    licence: "Public domain",
    licenceUrl: "https://creativecommons.org/publicdomain/mark/1.0/",
    text: "https://github.com/translatable-exegetical-tools/Abbott-Smith",
    unicode: "",
  },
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
  // An XML comment is not text: Abbott-Smith marks its proof-reading state in
  // them, and they would otherwise print inside a sense.
  xml = xml.replace(/<!--[\s\S]*?-->/g, "");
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

/* Middle Liddell is Beta Code. Only the Greek it marks is converted: its Latin
 * glosses (oratio, ratio) would turn into nonsense if the whole string went
 * through the table. */
function betaTree(node, inGreek = false) {
  // An explicit lang wins: a Latin word inside a Greek phrase stays Latin.
  const greek = node.attrs?.lang ? node.attrs.lang === "greek" : inGreek;
  if (node.attrs?.key) node.attrs.key = betaToUnicode(node.attrs.key);
  node.parts = node.parts.map((part) => {
    if (typeof part === "string") return greek ? betaToUnicode(part) : part;
    betaTree(part, greek);
    return part;
  });
  return node;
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
      else if (!skip.has(part.name) && part.name !== "entryFree" && part.name !== "entry") {
        pieces.push(" ");
        walk(part);
        pieces.push(" ");
      }
    }
  };
  walk(node);
  return tidy(pieces.join(""));
}

function nodesNamed(node, name) {
  const found = [];
  const walk = (current) => {
    for (const part of current.parts) {
      if (typeof part === "string" || part.name === "sense") continue;
      if (part.name === name) found.push(part);
      else walk(part);
    }
  };
  walk(node);
  return found;
}

const NESTED_SENSES = new Set(["sense"]);

function readSenses(node, level, out, useLevel) {
  for (const part of node.parts) {
    if (typeof part === "string" || part.name !== "sense") continue;
    const text = textOf(part, NESTED_SENSES);
    const number = part.attrs.n ?? "";
    const depth = useLevel && part.attrs.level != null ? Number(part.attrs.level) + 1 : level;
    if (text) out.push({ lv: depth, n: number, t: text });
    readSenses(part, level + 1, out, useLevel);
  }
}

function readEntry(node, { useLevel }) {
  const key = node.attrs.key ?? "";
  const numbered = key.match(/^(.*?)(\d+)$/);
  const lemma = numbered && numbered[1] ? numbered[1] : key;
  const hom = numbered && numbered[1] ? Number(numbered[2]) : 1;

  const entry = { l: lemma, h: hom, id: node.attrs.id ?? "" };
  const folded = fold(lemma);
  const orth = nodesNamed(node, "orth")
    .map((item) => textOf(item, new Set()).replace(/[,\s]+$/, ""))
    .filter((spelling) => spelling && fold(spelling) !== folded);
  if (orth.length) entry.o = orth;

  const gen = node.parts.find((part) => typeof part !== "string" && part.name === "gen");
  if (gen) entry.g = textOf(gen, new Set());
  const pos = node.parts
    .filter((part) => typeof part !== "string" && part.name === "itype")
    .filter((item) => item.attrs.lang !== "greek")
    .map((item) => textOf(item, new Set()))
    .filter(Boolean);
  if (pos.length) entry.p = pos.join(" ");
  const dial = node.parts
    .filter((part) => typeof part !== "string" && part.name === "dial")
    .map((item) => textOf(item, new Set()))
    .filter(Boolean);
  if (dial.length) entry.d = dial.join(" ");
  const etym = node.parts.find((part) => typeof part !== "string" && part.name === "etym");
  if (etym) entry.e = textOf(etym, new Set());
  // Middle Liddell prints the headword and its article in an "alt" note; the
  // rest of the entry outside the senses is the form and the etymology cross-
  // reference, which would read as "λόγος λόγος, ὁ, λέγω3".
  const note = node.parts.find((part) => typeof part !== "string" && part.name === "note" && part.attrs.type === "alt");
  const head = note ? textOf(note, new Set()).replace(/[,\s]+$/, "") : textOf(node, new Set(["sense", "entry", "entryFree"]));
  if (head) entry.t = head;
  const senses = [];
  readSenses(node, 1, senses, useLevel);
  if (senses.length) entry.s = senses;
  return entry;
}

/* Abbott-Smith is TEI/OSIS rather than Perseus's TEI.2: an <entry n="λόγος|G3056">
 * holds the headword before the pipe and the head note in <form>, and its
 * senses carry the meanings in <gloss> next to the New Testament references.
 * The Greek is already Unicode, so nothing is converted. */
function readAbbottSmith(node) {
  const key = String(node.attrs.n ?? "");
  // The entry id also carries the Strong's number (λόγος|G3056), and a
  // homograph is marked on the lemma itself (μήν_2). Neither belongs in the
  // headword a reader sees.
  const numbered = key.split("|")[0].trim().match(/^(.*?)(?:_(\d+))?$/);
  const lemma = numbered?.[1] ?? "";
  const entry = { l: lemma, h: numbered?.[2] ? Number(numbered[2]) : 0, id: "" };
  const form = node.parts.find((part) => typeof part !== "string" && part.name === "form");
  const head = form ? textOf(form, new Set()).replace(/^†\s*/, "").replace(/[,\s]+$/, "") : "";
  if (head) entry.t = head;
  const etym = node.parts.find((part) => typeof part !== "string" && part.name === "etym");
  if (etym) entry.e = textOf(etym, new Set());
  const senses = [];
  readSenses(node, 1, senses, false);
  if (senses.length) entry.s = senses;
  return entry;
}

/* Build ------------------------------------------------------------------- */

function collectEntries(xml, entryName, useLevel) {
  const start = xml.indexOf(`<${entryName}`);
  const end = xml.lastIndexOf(`</${entryName}>`);
  if (start < 0 || end < 0) return [];
  const body = parse(xml.slice(start, end + entryName.length + 3));
  const found = [];
  const walk = (node) => {
    for (const part of node.parts) {
      if (typeof part === "string") continue;
      if (part.name === entryName) {
        if (part.attrs.key) found.push(readEntry(part, { useLevel }));
      }
      walk(part);
    }
  };
  walk(body);
  return found;
}

async function writeDataset(dataset, entries) {
  const base = path.join(outDir, dataset.path);
  await rm(path.join(base, "e"), { recursive: true, force: true });
  await rm(path.join(base, "index"), { recursive: true, force: true });
  await mkdir(path.join(base, "e"), { recursive: true });
  await mkdir(path.join(base, "index"), { recursive: true });

  const chunks = new Map();
  const byLetter = new Map();
  for (const entry of entries) {
    const prefix = prefixOf(entry.l);
    if (!chunks.has(prefix)) chunks.set(prefix, []);
    chunks.get(prefix).push(entry);
    const letter = fold(entry.l)[0] ?? "";
    if (FILE_LETTER[letter]) {
      if (!byLetter.has(letter)) byLetter.set(letter, []);
      byLetter.get(letter).push([entry.l, entry.h, entry.id, entry.g ?? ""]);
    }
  }

  let bytes = 0;
  for (const [prefix, list] of [...chunks].sort()) {
    list.sort((a, b) => a.l.localeCompare(b.l, "el") || a.h - b.h);
    const json = JSON.stringify(list);
    bytes += Buffer.byteLength(json);
    await writeFile(path.join(base, "e", `${prefix}.json`), json);
  }

  const letters = [...byLetter.keys()].sort((a, b) => a.localeCompare(b, "el"));
  const counts = {};
  let indexBytes = 0;
  for (const letter of letters) {
    const list = byLetter.get(letter).sort((a, b) => a[0].localeCompare(b[0], "el") || a[1] - b[1]);
    const json = JSON.stringify(list);
    indexBytes += Buffer.byteLength(json);
    counts[letter] = list.length;
    await writeFile(path.join(base, "index", `${FILE_LETTER[letter]}.json`), json);
  }

  return {
    chunkCount: chunks.size,
    entryBytes: bytes,
    indexBytes,
    letters,
    counts,
    headwords: letters.reduce((sum, letter) => sum + counts[letter], 0),
  };
}

const ORDER = ["lsj", "ml", "as"];
const metaPath = path.join(outDir, "meta.json");
// A run with no --source adds a lexicon to the data already built. The LSJ is
// 228 MB of source XML, and adding Abbott-Smith must not require it.
const existing = sourceDir ? null : JSON.parse(await readFile(metaPath, "utf8"));
const lexica = [];
let lsjStats = null;

if (sourceDir) {
  const files = (await readdir(sourceDir))
    .filter((name) => /^grc\.lsj\.perseus-eng\d+\.xml$/.test(name))
    .sort();
  if (!files.length) {
    console.error(`no grc.lsj.perseus-eng*.xml files in ${sourceDir}`);
    process.exit(1);
  }

  const lsjEntries = [];
  for (const file of files) {
    const xml = await readFile(path.join(sourceDir, file), "utf8");
    lsjEntries.push(...collectEntries(xml, "entryFree", false));
    console.log(`${file}: ${lsjEntries.length} LSJ entries so far`);
  }

  const lsj = await writeDataset(LEXICA.lsj, lsjEntries);
  console.log(`LSJ: ${lsjEntries.length} entries, ${lsj.chunkCount} files, ${(lsj.entryBytes / 1048576).toFixed(1)} MB`);
  lsjStats = { ...lsj, entries: lsjEntries.length };
  lexica.push({
    ...LEXICA.lsj,
    entries: lsjEntries.length,
    headwords: lsj.headwords,
    letters: lsj.letters,
    counts: lsj.counts,
    prefixes: lsj.chunkCount,
  });
}

if (mlFile) {
  const xml = await readFile(path.resolve(mlFile), "utf8");
  const tree = parse(xml.slice(xml.indexOf("<TEI.2"), xml.lastIndexOf("</TEI.2>") + 8));
  betaTree(tree);
  const mlEntries = [];
  const walk = (node) => {
    for (const part of node.parts) {
      if (typeof part === "string") continue;
      if (part.name === "entry" && part.attrs.key) mlEntries.push(readEntry(part, { useLevel: true }));
      walk(part);
    }
  };
  walk(tree);
  const ml = await writeDataset(LEXICA.ml, mlEntries);
  lexica.push({
    ...LEXICA.ml,
    entries: mlEntries.length,
    headwords: ml.headwords,
    letters: ml.letters,
    counts: ml.counts,
    prefixes: ml.chunkCount,
  });
  console.log(`Middle Liddell: ${mlEntries.length} entries, ${ml.chunkCount} files, ${(ml.entryBytes / 1048576).toFixed(1)} MB`);
} else if (sourceDir) {
  console.log("no --ml given: Middle Liddell was left as it is");
}

if (asFile) {
  const xml = await readFile(path.resolve(asFile), "utf8");
  const start = xml.indexOf("<entry");
  const end = xml.lastIndexOf("</entry>");
  if (start < 0 || end < 0) {
    console.error(`no <entry> elements in ${asFile}`);
    process.exit(1);
  }
  const tree = parse(xml.slice(start, end + 8));
  const asEntries = [];
  const seen = new Map();
  const walk = (node) => {
    for (const part of node.parts) {
      if (typeof part === "string") continue;
      if (part.name === "entry" && part.attrs.n) {
        const entry = readAbbottSmith(part);
        if (entry.l) {
          if (!entry.h) {
            entry.h = (seen.get(entry.l) ?? 0) + 1;
            seen.set(entry.l, entry.h);
          }
          asEntries.push(entry);
        }
      }
      walk(part);
    }
  };
  walk(tree);
  const as = await writeDataset(LEXICA.as, asEntries);
  console.log(`Abbott-Smith: ${asEntries.length} entries, ${as.chunkCount} files, ${(as.entryBytes / 1048576).toFixed(1)} MB`);
  lexica.push({
    ...LEXICA.as,
    entries: asEntries.length,
    headwords: as.headwords,
    letters: as.letters,
    counts: as.counts,
    prefixes: as.chunkCount,
  });
}

if (!sourceDir) {
  lexica.push(...(existing.lexica ?? []).filter((lexicon) => !lexica.some((next) => next.id === lexicon.id)));
}
lexica.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));

const meta = sourceDir
  ? {
      built: new Date().toISOString().slice(0, 10),
      entries: lsjStats.entries,
      headwords: lsjStats.headwords,
      counts: lsjStats.counts,
      letters: lsjStats.letters,
      prefixes: lsjStats.chunkCount,
      lexica,
      source: {
        name: "Liddell–Scott–Jones, A Greek-English Lexicon, 9th ed. (1940), with the 1968 supplement",
        publisher: "Clarendon Press, Oxford",
        digitisation: "Perseus Digital Library, Tufts University",
        text: "https://github.com/PerseusDL/lexica",
        unicode: "https://github.com/gcelano/LSJ_GreekUnicode",
        licence: "CC BY-SA 4.0",
        licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      },
      format:
        "Each entry keeps its senses, quotations and references; the page links the entry to Perseus, whose copy hyperlinks every reference.",
    }
  : { ...existing, built: new Date().toISOString().slice(0, 10), lexica };

await writeFile(metaPath, `${JSON.stringify(meta, null, 2)}\n`);
console.log(`wrote meta.json with ${lexica.length} lexica`);
