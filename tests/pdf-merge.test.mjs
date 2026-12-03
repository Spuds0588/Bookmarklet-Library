import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { A4, MARGIN, fitBox, mergedName, moveItem, pagesLabel } from "../pdf-merge/app.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("a photo is centred on an A4 page and never enlarged", () => {
  const wide = fitBox(1000, 500);
  const available = A4.width - MARGIN * 2;
  assert.ok(Math.abs(wide.width - available) < 0.01);
  assert.ok(Math.abs(wide.height - available / 2) < 0.01);
  assert.ok(Math.abs(wide.x - MARGIN) < 0.01);
  assert.ok(Math.abs(wide.y - (A4.height - wide.height) / 2) < 0.01);

  const small = fitBox(200, 100);
  assert.equal(small.width, 200);
  assert.equal(small.height, 100);
  assert.equal(small.x, (A4.width - 200) / 2);
});

test("a missing size still produces a usable box", () => {
  const box = fitBox(0, 0);
  assert.ok(box.width > 0 && box.height > 0);
  assert.ok(Number.isFinite(box.x) && Number.isFinite(box.y));
});

test("items move by one and the ends hold", () => {
  const items = ["a", "b", "c"];
  assert.deepEqual(moveItem(items, 1, -1), ["b", "a", "c"]);
  assert.deepEqual(moveItem(items, 1, 1), ["a", "c", "b"]);
  assert.deepEqual(moveItem(items, 0, -1), ["a", "b", "c"]);
  assert.deepEqual(moveItem(items, 2, 1), ["a", "b", "c"]);
  assert.deepEqual(moveItem(items, 9, 1), ["a", "b", "c"]);
});

test("the merged file is named after the first file", () => {
  assert.equal(mergedName("Loan File.PDF"), "Loan File-merged.pdf");
  assert.equal(mergedName("a/b:c*?.pdf"), "a-b-c--merged.pdf");
  assert.equal(mergedName(""), "combined-merged.pdf");
});

test("a row says what it contributes", () => {
  assert.equal(pagesLabel({ kind: "pdf", pages: 3 }), "3 pages");
  assert.equal(pagesLabel({ kind: "pdf", pages: 1 }), "1 page");
  assert.equal(pagesLabel({ kind: "image", width: 1200, height: 800 }), "1200 × 800");
  assert.equal(pagesLabel({ kind: "pdf", error: "could not be read (encrypted or damaged)" }), "could not be read (encrypted or damaged)");
});

test("the bookmarklet opens the hosted page and honours the test override", async () => {
  const source = await readFile(path.join(root, "bookmarklets", "files", "pdf-merge.js"), "utf8");
  globalThis.location = { href: "https://portal.example/loan/123" };
  globalThis.__BL_TEST__ = {};
  new Function(source)();
  assert.equal(globalThis.__BL_TEST__.pdfMerge.target, "https://spuds0588.github.io/Bookmarklet-Library/pdf-merge/");
  globalThis.__BL_PDF_MERGE_BASE__ = "http://127.0.0.1:4173/pdf-merge/";
  globalThis.__BL_TEST__ = {};
  new Function(source)();
  assert.equal(globalThis.__BL_TEST__.pdfMerge.target, "http://127.0.0.1:4173/pdf-merge/");
  delete globalThis.__BL_TEST__;
  delete globalThis.location;
  delete globalThis.__BL_PDF_MERGE_BASE__;
});

test("the page ships the engine, its licence and a noindex directive", async () => {
  const html = await readFile(path.join(root, "pdf-merge", "index.html"), "utf8");
  assert.match(html, /name="robots" content="noindex"/);
  assert.match(html, /src="pdf-lib\.min\.js"/);
  assert.match(html, /src="app\.js"/);
  const engine = await stat(path.join(root, "pdf-merge", "pdf-lib.min.js"));
  assert.ok(engine.size > 100000, "the vendored engine is present");
  const licence = await readFile(path.join(root, "pdf-merge", "LICENSE-pdf-lib.txt"), "utf8");
  assert.match(licence, /MIT License/);
  assert.match(licence, /Andrew Dillon/);
});
