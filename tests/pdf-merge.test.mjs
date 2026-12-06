import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { A4, LADDER, MARGIN, fitBox, mergedName, moveItem, nextRung, pagesLabel, targetBytes } from "../pdf-merge/app.js";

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

test("a size target is a ceiling, and zero means none", () => {
  assert.equal(targetBytes("5"), 5 * 1024 * 1024);
  assert.equal(targetBytes(0.5), 524288);
  assert.equal(targetBytes(""), 0);
  assert.equal(targetBytes(undefined), 0);
  assert.equal(targetBytes("nonsense"), 0);
  assert.equal(targetBytes(-4), 0);
});

test("the re-encode ladder only gets smaller, and stops at the end", () => {
  for (let index = 1; index < LADDER.length; index += 1) {
    assert.ok(LADDER[index].scale < LADDER[index - 1].scale);
    assert.ok(LADDER[index].quality < LADDER[index - 1].quality);
  }
  assert.equal(nextRung(0), 1);
  assert.equal(nextRung(LADDER.length - 1), LADDER.length - 1);
  assert.equal(nextRung(99), LADDER.length - 1);
});

test("a row says what it contributes", () => {
  assert.equal(pagesLabel({ kind: "pdf", pages: 3 }), "3 pages");
  assert.equal(pagesLabel({ kind: "pdf", pages: 1 }), "1 page");
  assert.equal(pagesLabel({ kind: "image", width: 1200, height: 800 }), "1200 × 800");
  assert.equal(pagesLabel({ kind: "pdf", error: "could not be read (encrypted or damaged)" }), "could not be read (encrypted or damaged)");
});

const bookmarklet = await readFile(path.join(root, "bookmarklets", "files", "pdf-merge.js"), "utf8");

const loadBookmarklet = () => {
  globalThis.__BL_TEST__ = {};
  new Function(bookmarklet)();
  const api = globalThis.__BL_TEST__.pdfMerge;
  delete globalThis.__BL_TEST__;
  return api;
};

test("the panel is our page with its own title suppressed", () => {
  const api = loadBookmarklet();
  assert.equal(api.EMBED, "https://spuds0588.github.io/Bookmarklet-Library/pdf-merge/");
  assert.equal(api.PANEL, "https://spuds0588.github.io/Bookmarklet-Library/pdf-merge/?embed=1");
  assert.equal(api.ORIGIN, "https://spuds0588.github.io");
  assert.deepEqual(api.SURFACES, ["iframe", "popup"], "the panel on the page, with a popup as the way out");
});

test("the popup is the only fallback", () => {
  const api = loadBookmarklet();
  assert.deepEqual(api.fallbackOrder({ open: true }), ["popup"]);
  assert.deepEqual(api.fallbackOrder({ open: false }), []);
  assert.doesNotMatch(bookmarklet, /documentPictureInPicture/, "no floating-window path remains");
});

test("the popup takes the panel's place instead of sitting beside it", () => {
  assert.match(
    bookmarklet,
    /popup = win;[\s\S]{0,300}host\.remove\(\)/,
    "the modal is destroyed as soon as the popup exists",
  );
});

test("the test override moves the panel to a local server", () => {
  globalThis.__BL_PDF_MERGE_BASE__ = "http://127.0.0.1:4173/pdf-merge/";
  const api = loadBookmarklet();
  assert.equal(api.PANEL, "http://127.0.0.1:4173/pdf-merge/?embed=1");
  assert.equal(api.ORIGIN, "http://127.0.0.1:4173");
  delete globalThis.__BL_PDF_MERGE_BASE__;
});

test("the target box is wired to the rebuild loop", async () => {
  const html = await readFile(path.join(root, "pdf-merge", "index.html"), "utf8");
  assert.match(html, /id="target"/);
  assert.match(html, /Fit under/);
  const app = await readFile(path.join(root, "pdf-merge", "app.js"), "utf8");
  assert.match(app, /targetBytes\(doc\.getElementById\("target"\)/);
  assert.match(app, /while \(target && result\.bytes\.length > target/);
  assert.match(app, /nextRung/);
});

test("the page announces itself and asks the panel to close on Escape", async () => {
  const app = await readFile(path.join(root, "pdf-merge", "app.js"), "utf8");
  assert.match(app, /type: "merge:ready"/);
  assert.match(app, /type: "merge:close"/);
  assert.match(app, /win\.close\(\)/, "in the popup, Escape closes the window itself");
  assert.match(app, /dataset\.embed/);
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
