import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = await readFile(path.join(root, "bookmarklets", "text", "greek-word-lookup.js"), "utf8");

globalThis.__BL_TEST__ = {};
new Function(source)();
const { greek } = globalThis.__BL_TEST__;
assert.ok(greek, "the tool exports its helpers");

const extract = `\n== Ancient Greek ==\n\n=== Etymology ===\n\nFrom Proto-Hellenic *lógos.\n\n=== Pronunciation ===\n\nIPA(key): /ló.ɡos/\n\n=== Noun ===\nλόγος • (lógos) m (genitive λόγου); second declension\n\nthat which is said: word, sentence, speech\nthat which is thought: idea, reason\n\n==== Declension ====\n\nλόγος λόγου λόγῳ\n\n==== Derived terms ====\n\nλογικός\n\n== Greek ==\n\n=== Noun ===\nλόγος • (lógos) m\n\nspeech, word\n`;

test("a selection becomes the one word it was wrapped around", () => {
  assert.equal(greek.cleanWord("“λόγος,” she said."), "λόγος");
  assert.equal(greek.cleanWord("  (ἀρετή)  "), "ἀρετή");
  assert.equal(greek.cleanWord("λόγος\nἀρετή"), "λόγος");
  assert.equal(greek.cleanWord(""), "");
  assert.equal(greek.cleanWord("   ·  "), "");
  // Polytonic breathings and accents survive; the form is normalized.
  assert.equal(greek.cleanWord("α\u0313\u0301"), "α\u0313\u0301".normalize("NFC"));
  assert.equal(greek.cleanWord("α".repeat(200)).length, 60);
});

test("a search key drops accents and folds final sigma", () => {
  assert.equal(greek.bareWord("λόγος"), "λογοσ");
  assert.equal(greek.bareWord("ἀρετή"), "αρετη");
  assert.equal(greek.bareWord("φέρειν"), "φερειν");
  assert.equal(greek.bareWord("ψυχή"), "ψυχη");
});

test("only the Ancient Greek section is read", () => {
  const section = greek.greekSection(extract);
  assert.match(section, /that which is said/);
  assert.doesNotMatch(section, /speech, word/);
  assert.match(section, /Derived terms/, "subsections stay inside the section for the block reader");
  assert.equal(greek.greekSection("== Latin ==\n\nword\n"), "");
  assert.equal(greek.greekSection(""), "");
});

test("blocks keep the headword line apart from the definitions", () => {
  const parts = greek.blocks(greek.greekSection(extract));
  assert.deepEqual(
    parts.map((block) => block.heading),
    ["Etymology", "Pronunciation", "Noun", "Declension", "Derived terms"],
  );
  assert.equal(parts[2].lines[0], "λόγος • (lógos) m (genitive λόγου); second declension");
});

test("the panel view skips tables and keeps meaning plus etymology", () => {
  const view = greek.entryView(greek.greekSection(extract));
  assert.equal(view.parts.length, 1);
  assert.equal(view.parts[0].heading, "Noun");
  assert.match(view.parts[0].head, /second declension/);
  assert.deepEqual(view.parts[0].definitions, ["that which is said: word, sentence, speech", "that which is thought: idea, reason"]);
  assert.equal(view.etymology, "From Proto-Hellenic *lógos.");
  assert.ok(!JSON.stringify(view).includes("λόγῳ"), "the declension table is not a definition");
});

test("a form-of entry keeps its inflection lines as the meaning", () => {
  const form = `== Ancient Greek ==\n\n=== Verb ===\nλέγει • (légei)\n\ninflection of λέγω (légō):\nthird-person singular present active indicative\n`;
  const view = greek.entryView(greek.greekSection(form));
  assert.equal(view.parts[0].head, "λέγει • (légei)");
  assert.deepEqual(view.parts[0].definitions, [
    "inflection of λέγω (légō):",
    "third-person singular present active indicative",
  ]);
});

test("the request URLs carry the word and ask for a cross-origin answer", () => {
  const entry = new URL(greek.entryUrl("λόγος"));
  assert.equal(entry.searchParams.get("origin"), "*");
  assert.equal(entry.searchParams.get("titles"), "λόγος");
  assert.equal(entry.searchParams.get("explaintext"), "1");
  assert.equal(entry.searchParams.get("formatversion"), "2");
  assert.equal(entry.searchParams.get("redirects"), "1");

  const search = new URL(greek.searchUrl("λόγος"));
  assert.equal(search.searchParams.get("srsearch"), "intitle:λογοσ");
  assert.equal(search.searchParams.get("list"), "search");

  assert.equal(greek.pageUrl("λόγος"), "https://en.wiktionary.org/wiki/%CE%BB%CF%8C%CE%B3%CE%BF%CF%82");
  assert.match(greek.logeionUrl("λόγος"), /^https:\/\/logeion\.uchicago\.edu\/lookup\//);
  assert.match(greek.lsjUrl("λόγος"), /^https:\/\/lsj\.gr\/wiki\//);
});
