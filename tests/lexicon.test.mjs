import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  betaToUnicode,
  bibliographicCitation,
  cleanPhrase,
  cleanWord,
  FILE_LETTER,
  fold,
  guessHeadwords,
  isEmbedded,
  isPhrase,
  letterOf,
  MAX_TOKENS,
  logeionUrl,
  lsjGrUrl,
  matchEntries,
  matchIndex,
  parsePhrase,
  parseTarget,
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
  unicodeToBeta,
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

test("a sentence keeps its words in order, and its punctuation out of the lookup", () => {
  const phrase = cleanPhrase("  ἄνδρες   Ἀθηναῖοι, ταῦτα\nἐβουλεύσαντο.  ");
  assert.equal(phrase, "ἄνδρες Ἀθηναῖοι, ταῦτα ἐβουλεύσαντο.");
  assert.deepEqual(phraseWords(phrase), ["ἄνδρες", "Ἀθηναῖοι,", "ταῦτα", "ἐβουλεύσαντο."]);
  assert.equal(tokenWord("Ἀθηναῖοι,"), "Ἀθηναῖοι", "the row keeps the comma, the lookup does not");
  assert.equal(tokenWord("ἐβουλεύσαντο."), "ἐβουλεύσαντο");
  assert.equal(tokenWord("·"), "");
  assert.equal(cleanPhrase("α".repeat(500)).length, 400);

  assert.equal(isPhrase("λόγος"), false);
  assert.equal(isPhrase("λόγος, ὁ"), true);
  assert.equal(isPhrase(""), false);
});

test("routing reads a whole sentence, from the query or the hash", () => {
  const sentence = "ἄνδρες Ἀθηναῖοι, ταῦτα ἐβουλεύσαντο";
  assert.equal(parsePhrase(`?phrase=${encodeURIComponent(sentence)}&embed=1`, ""), sentence);
  assert.equal(
    parsePhrase(`?word=${encodeURIComponent(sentence)}`, ""),
    sentence,
    "a sentence that arrives as `word` is not cut down to its first word",
  );
  assert.equal(parsePhrase("?phrase=", "#/λόγος"), "λόγος");
  assert.equal(parsePhrase("?word=λόγος", ""), "λόγος");
  assert.equal(parsePhrase("", ""), "");
  assert.equal(parsePhrase(`?phrase=${encodeURIComponent(sentence)}`, "").split(" ").length, 4);
  assert.equal(MAX_TOKENS, 40);
});

test("a missing form guesses its lemma from the stem, and the guess is limited", () => {
  const entries = [
    { l: "λόγος", h: 1 },
    { l: "λογίζομαι", h: 2 },
    { l: "λέγω", h: 1 },
    { l: "λύω", h: 1 },
  ];
  assert.deepEqual(guessHeadwords(entries, "λόγου").map((entry) => entry.l), ["λόγος"]);
  assert.deepEqual(guessHeadwords(entries, "λέγει").map((entry) => entry.l), ["λέγω"]);
  assert.deepEqual(guessHeadwords(entries, "λόγοισι").map((entry) => entry.l), ["λόγος"]);
  assert.deepEqual(guessHeadwords(entries, "λύω").map((entry) => entry.l), [], "a headword is not guessed from itself");
  assert.deepEqual(guessHeadwords(entries, "ξένος").map((entry) => entry.l), []);
  assert.equal(
    guessHeadwords([{ l: "μηνίω" }, { l: "μήνη" }, { l: "μῆνις" }], "μῆνιν")[0].l,
    "μῆνις",
    "the longest stem wins over a shorter headword that happens to start the same way",
  );
  assert.deepEqual(guessHeadwords(entries, "").map((entry) => entry.l), []);
  assert.ok(guessHeadwords([{ l: "λόγος" }, { l: "λογικός" }, { l: "λόγχη" }], "λόγου", 2).length <= 2);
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

test("the citation names the lexicon that is being read", () => {
  const lsj = { id: "lsj", citation: "Liddell, Scott & Jones, A Greek–English Lexicon, 9th ed. (Oxford: Clarendon, 1940)" };
  const ml = { id: "ml", citation: "Liddell & Scott, An Intermediate Greek–English Lexicon (Oxford: Clarendon, 1889)" };
  assert.match(bibliographicCitation({ l: "λόγος", h: 1 }, lsj), /Liddell, Scott & Jones.*s\.v\. “λόγος”\./);
  assert.match(bibliographicCitation({ l: "λόγος", h: 1 }, ml), /Intermediate Greek–English Lexicon.*s\.v\. “λόγος”\./);
  assert.match(bibliographicCitation({ l: "ἀ", h: 2 }, lsj), /“ἀ” \(2\)\./);
  assert.equal(perseusUrl("n63772"), "https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.04.0057:entry=n63772");
  assert.match(logeionUrl("λόγος"), /^https:\/\/logeion\.uchicago\.edu\/lookup\//);
  assert.match(lsjGrUrl("λόγος"), /^https:\/\/lsj\.gr\/wiki\//);
});

test("the deep links go to the entry in the lexicon a scholar would open", () => {
  assert.equal(
    perseusMiddleLiddellUrl("λόγος"),
    "https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.04.0058:entry=lo%2Fgos",
    "Perseus reads Middle Liddell in Beta Code",
  );
  assert.equal(perseusMorphUrl("λόγος"), "https://www.perseus.tufts.edu/hopper/morph?l=lo%2Fgos&la=greek");
  assert.equal(scaifeSearchUrl("ἄνθρωπος"), "https://scaife.perseus.org/search/?q=%E1%BC%84%CE%BD%CE%B8%CF%81%CF%89%CF%80%CE%BF%CF%82");
  const translation = new URL(translateUrl("λόγος, ὁ"));
  assert.equal(translation.origin + translation.pathname, "https://translate.google.com/");
  assert.equal(translation.searchParams.get("sl"), "el", "the source language is Greek");
  assert.equal(translation.searchParams.get("tl"), "en");
  assert.equal(translation.searchParams.get("text"), "λόγος, ὁ", "every word is carried to the translator");
});

test("Beta Code keeps the breathing and the accent the lexicon prints", () => {
  assert.equal(betaToUnicode("lo/gos"), "λόγος");
  assert.equal(betaToUnicode("a)nh/r"), "ἀνήρ");
  assert.equal(betaToUnicode("o("), "ὁ", "( is the rough breathing, so o( is the article");
  assert.equal(betaToUnicode("a)"), "ἀ", ") is the smooth breathing");
  assert.equal(betaToUnicode("qeo/s"), "θεός");
  assert.equal(betaToUnicode("a)/nqrwpos"), "ἄνθρωπος");
  assert.equal(betaToUnicode("*a"), "Α");

  assert.equal(unicodeToBeta("λόγος"), "lo/gos");
  assert.equal(unicodeToBeta("ὁ"), "o(");
  assert.equal(unicodeToBeta("ἄνθρωπος"), "a)/nqrwpos");
  for (const word of ["λόγος", "ἀνήρ", "ψυχή", "ἄνθρωπος", "θεός", "ὁ"]) {
    assert.equal(betaToUnicode(unicodeToBeta(word)), word, `${word} survives the round trip`);
  }
});

test("a letter index answers in the same shapes as the entries", () => {
  const rows = [
    ["λόγος", 1, "n63772", "ὁ"],
    ["λόγος", 2, "n63773", "ὁ"],
  ];
  assert.equal(matchIndex(rows, "λόγος").entries.length, 2);
  assert.equal(matchIndex(rows, "λογος").how, "folded");
  assert.equal(matchIndex(rows, "λόγου").how, "none");
  assert.equal(matchIndex(null, "λόγος").how, "none");
});

test("the built data is whole and the page can find its files", async () => {
  assert.equal(meta.entries, 116501);
  assert.equal(meta.letters.length, 24);
  assert.ok(meta.headwords > 116000, "the letter indexes cover the lexicon");
  assert.equal(meta.source.licence, "CC BY-SA 4.0");
  assert.match(meta.source.text, /^https:\/\/github\.com\/PerseusDL\/lexica/);

  assert.deepEqual(meta.lexica.map((lexicon) => lexicon.id), ["lsj", "ml", "as"], "the page offers all three lexica");
  const ml = meta.lexica[1];
  assert.equal(ml.path, "ml", "Middle Liddell sits in its own folder");
  assert.ok(ml.entries > 36000, "Middle Liddell was built, not skipped");
  assert.match(ml.citation, /Intermediate Greek–English Lexicon/);
  assert.match(ml.licence, /CC BY-SA 3\.0 US/);
  const as = meta.lexica[2];
  assert.equal(as.path, "as", "Abbott-Smith sits in its own folder");
  assert.ok(as.entries > 5000, "Abbott-Smith was built, not skipped");
  assert.match(as.citation, /Manual Greek Lexicon of the New Testament/);
  assert.match(as.licence, /Public domain/);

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

test("the Middle Liddell entry is its own text, in Greek letters", async () => {
  const list = JSON.parse(await readFile(path.join(data, "ml", "e", "lo.json"), "utf8"));
  const { entries } = matchEntries(list, "λόγος");
  assert.equal(entries.length, 1);
  const [entry] = entries;
  assert.equal(entry.id, "n19870");
  assert.equal(entry.t, "λόγος, ὁ", "the lead is the headword and its article");
  assert.ok(entry.s.length > 20, "the shorter lexicon is still a full entry");
  const text = entry.s.map((sense) => sense.t).join(" ");
  assert.match(text, /oratio/, "the English senses are kept");
  assert.match(text, /λόγου ἕνεκα/, "the Greek quotations are converted from Beta Code");
  assert.doesNotMatch(text, /lo\/gos|a\)nh\/r/, "the Beta Code was converted, not copied");
});

test("the Abbott-Smith entry is the New Testament lexicon's own text", async () => {
  const list = JSON.parse(await readFile(path.join(data, "as", "e", "ag.json"), "utf8"));
  const { entries } = matchEntries(list, "ἀγάπη");
  assert.equal(entries.length, 1);
  const [entry] = entries;
  assert.equal(entry.t, "ἀγάπη, -ης, ἡ");
  assert.ok(entry.s.length > 4, "the entry keeps its sense divisions");
  const text = entry.s.map((sense) => sense.t).join(" ");
  assert.match(text, /^love, goodwill, esteem/, "the first sense starts with the meaning");
  assert.match(text, /Mt 22:37|Jo 13:35/, "the New Testament references are kept");

  const logos = JSON.parse(await readFile(path.join(data, "as", "e", "lo.json"), "utf8"));
  const { entries: found } = matchEntries(logos, "λόγος");
  assert.ok(found[0].s.length > 10);
  assert.match(found[0].s.map((sense) => sense.t).join(" "), /a word/, "λόγος is glossed, not only numbered");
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
