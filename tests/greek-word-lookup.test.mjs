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

test("a selection becomes the one word it was wrapped around", () => {
  assert.equal(greek.cleanWord("“λόγος,” she said."), "λόγος");
  assert.equal(greek.cleanWord("  (ἀρετή)  "), "ἀρετή");
  assert.equal(greek.cleanWord("λόγος\nἀρετή"), "λόγος");
  assert.equal(greek.cleanWord(""), "");
  assert.equal(greek.cleanWord("   ·  "), "");
  assert.equal(greek.cleanWord("α".repeat(200)).length, 60);
});

test("the page is asked for the word, in embed mode", () => {
  const url = new URL(greek.lexiconUrl("https://example.test/lexicon/", "λόγος"));
  assert.equal(url.origin + url.pathname, "https://example.test/lexicon/");
  assert.equal(url.searchParams.get("word"), "λόγος");
  assert.equal(url.searchParams.get("embed"), "1");

  const browse = new URL(greek.lexiconUrl("https://example.test/lexicon/", ""));
  assert.equal(browse.searchParams.get("word"), null);
  assert.equal(browse.searchParams.get("embed"), "1");
});

test("a whole sentence travels as a phrase, not as its first word", () => {
  const sentence = "ἄνδρες Ἀθηναῖοι, ταῦτα ἐβουλεύσαντο.";
  assert.equal(greek.cleanPhrase("  ἄνδρες  Ἀθηναῖοι,  "), "ἄνδρες Ἀθηναῖοι,");
  assert.equal(greek.isPhrase(sentence), true);
  assert.equal(greek.isPhrase("λόγος"), false);

  const url = new URL(greek.lexiconUrl("https://example.test/lexicon/", sentence));
  assert.equal(url.searchParams.get("phrase"), sentence, "every word is kept");
  assert.equal(url.searchParams.get("word"), null);
  assert.equal(url.searchParams.get("embed"), "1");

  const single = new URL(greek.lexiconUrl("https://example.test/lexicon/", "λόγος"));
  assert.equal(single.searchParams.get("word"), "λόγος");
  assert.equal(single.searchParams.get("phrase"), null);
});

test("a ready message counts only from our frame and our origin", () => {
  const frame = { contentWindow: {} };
  const ready = { source: frame.contentWindow, origin: "https://example.test", data: { type: "bl-lexicon-ready", word: "λόγος" } };
  assert.equal(greek.isReady(ready, frame, "https://example.test"), true);
  assert.equal(greek.isReady({ ...ready, source: {} }, frame, "https://example.test"), false, "another window is not the frame");
  assert.equal(greek.isReady({ ...ready, origin: "https://evil.test" }, frame, "https://example.test"), false, "another origin is not the page");
  assert.equal(greek.isReady({ ...ready, data: { type: "hello" } }, frame, "https://example.test"), false, "only the ready message settles the panel");
  assert.equal(greek.isReady(ready, null, "https://example.test"), false, "no frame, no message");

  const close = { source: frame.contentWindow, origin: "https://example.test", data: { type: "bl-lexicon-close" } };
  assert.equal(greek.isClose(close, frame, "https://example.test"), true, "Escape inside the frame closes the panel");
  assert.equal(greek.isClose({ ...close, origin: "https://evil.test" }, frame, "https://example.test"), false);
  assert.equal(greek.isClose(ready, frame, "https://example.test"), false, "a ready message is not a close");
});

test("the origin comes from the base URL, not the page the tool runs on", () => {
  assert.equal(greek.originOf("https://spuds0588.github.io/Bookmarklet-Library/lexicon/"), "https://spuds0588.github.io");
  assert.equal(greek.originOf("not a url"), "");
});
