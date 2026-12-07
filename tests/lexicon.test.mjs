import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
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
} from "../lexicon/lib.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = path.join(root, "lexicon", "data");

const meta = JSON.parse(await readFile(path.join(data, "meta.json"), "utf8"));

test("folding meets at the same key however the word was typed", () => {
  assert.equal(fold("λόγος"), "λογοσ");
  assert.equal(fold("ΛΟΓΟΣ"), "λογοσ");
  assert.equal(fold("λόγῳ"), "λογω");
  assert.equal(fold(""), "");
});

test("transliteration is the one a classicist would write", () => {
  assert.equal(translit("λόγος"), "logos");
  assert.equal(translit("ἄνθρωπος"), "anthrōpos");
  assert.equal(translit("ψυχή"), "psychē");
  assert.equal(translit("οἶδα"), "oida");
  assert.equal(translit("ἔχω"), "echō");
  assert.equal(translit("βασιλεύς"), "basileus");
  assert.equal(translit("θάλασσα"), "thalassa");
});

test("the chunk file is the one the builder wrote", () => {
  assert.equal(prefixOf("λόγος"), "lo");
  assert.equal(prefixOf("ἄνθρωπος"), "an");
  assert.equal(prefixOf("ξένος"), "ce");
  assert.equal(prefixOf("ἀ"), "a", "the one-letter article is its own file");
  assert.equal(prefixOf("123"), "other");
  // Every Greek letter the page can name has a file letter of its own.
  assert.equal(Object.keys(FILE_LETTER).length, 24);
});

test("a query picks the letter to read, Greek or Latin", () => {
  assert.equal(letterOf("λόγος"), "λ");
  assert.equal(letterOf("logos"), "λ");
  assert.equal(letterOf("anthropos"), "α");
  assert.equal(letterOf("th"), "θ");
  assert.equal(letterOf("psychē"), "ψ");
  assert.equal(letterOf(""), "");
});

test("routing reads the word from the query or the hash", () => {
  assert.equal(cleanWord("“λόγος,” she said."), "λόγος");
  assert.equal(parseTarget("?word=%CE%BB%CF%8C%CE%B3%CE%BF%CF%82&embed=1", ""), "λόγος");
  assert.equal(parseTarget("", "#λόγος"), "λόγος");
  assert.equal(parseTarget("?word=", "#/ἀρετή"), "ἀρετή");
  assert.equal(parseTarget("", ""), "");
  assert.equal(isEmbedded("?embed=1"), true);
  assert.equal(isEmbedded("?word=λόγος"), false);
});

test("matching prefers the exact headword and keeps every homograph", () => {
  const entries = [
    { l: "ἀ", h: 1 },
    { l: "ἀ", h: 2 },
    { l: "ἄλλος", h: 1 },
  ];
  const exact = matchEntries(entries, "ἀ");
  assert.equal(exact.how, "exact");
  assert.equal(exact.entries.length, 2, "both homographs are returned");
  const folded = matchEntries(entries, "αλλος");
  assert.equal(folded.how, "folded", "an accentless query still finds ἄλλος");
  assert.equal(folded.entries.length, 1);
  assert.equal(matchEntries([{ l: "λόγος", h: 1 }], "ΛΟΓΟΣ").how, "folded");
  assert.equal(matchEntries(entries, "λόγος").how, "none");
});

test("a near miss offers headwords with the same stem", () => {
  const entries = [{ l: "λόγος" }, { l: "λογίζομαι" }, { l: "λύω" }];
  assert.deepEqual(suggestHeadwords(entries, "λόγου").map((entry) => entry.l), ["λόγος"]);
  assert.deepEqual(suggestHeadwords(entries, ""), []);
});

test("the citation and the links name the source", () => {
  assert.match(bibliographicCitation({ l: "λόγος", h: 1 }), /Liddell, Scott & Jones.*s\.v\. “λόγος”\./);
  assert.match(bibliographicCitation({ l: "ἀ", h: 2 }), /“ἀ” \(2\)\./);
  assert.equal(perseusUrl("n63772"), "https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.04.0057:entry=n63772");
  assert.match(logeionUrl("λόγος"), /^https:\/\/logeion\.uchicago\.edu\/lookup\//);
  assert.match(lsjGrUrl("λόγος"), /^https:\/\/lsj\.gr\/wiki\//);
});

test("the built data is whole and the page can find its files", async () => {
  assert.equal(meta.entries, 116501);
  assert.equal(meta.letters.length, 24);
  assert.ok(meta.headwords > 116000, "the letter indexes cover the lexicon");
  assert.equal(meta.source.licence, "CC BY-SA 4.0");
  assert.match(meta.source.text, /^https:\/\/github\.com\/PerseusDL\/lexica/);

  const counts = Object.values(meta.counts).reduce((sum, count) => sum + count, 0);
  assert.equal(counts, meta.headwords, "every headword is in a letter index");

  for (const letter of meta.letters) {
    const file = path.join(data, "index", `${FILE_LETTER[letter]}.json`);
    await stat(file);
  }

  // A headword in each letter must have a chunk file at the page's own prefix.
  for (const letter of meta.letters) {
    const list = JSON.parse(await readFile(path.join(data, "index", `${FILE_LETTER[letter]}.json`), "utf8"));
    const sample = list.find(([, hom], index) => index % 7 === 0 && hom >= 1) ?? list[0];
    await stat(path.join(data, "e", `${prefixOf(sample[0])}.json`));
  }
});

test("the LSJ entry for λόγος is the lexicon's, with its quotations and references", async () => {
  const list = JSON.parse(await readFile(path.join(data, "e", "lo.json"), "utf8"));
  const { entries } = matchEntries(list, "λόγος");
  assert.equal(entries.length, 1);
  const [entry] = entries;
  assert.equal(entry.id, "n63772");
  assert.equal(entry.g, "ὁ");
  assert.ok(entry.s.length > 40, "the entry keeps its sense divisions");
  const text = entry.s.map((sense) => sense.t).join(" ");
  assert.match(text, /Hdt\. 3\.142/, "references stay with the sense they support");
  assert.match(text, /σανίδες/, "the Greek quotation is kept, not reduced to a gloss");
  assert.match(entry.t, /verbal noun of λέγω/, "the entry's lead note is kept");
});
