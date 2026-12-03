import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

globalThis.__BL_TEST__ = {};
new Function(await readFile(path.join(root, "bookmarklets", "files", "unzip-to-page.js"), "utf8"))();
const BL = globalThis.__BL_TEST__.BL;
delete globalThis.__BL_TEST__;

const sample = async () => new File([await readFile(path.join(root, "scripts", "fixtures", "sample.zip"))], "field-notes.zip");
const zipOf = async (entries) => BL.unzip(new File([await BL.makeZip(entries)], "test.zip"));

// A page stand-in: the parts only ask for querySelectorAll, getClientRects and
// dispatchEvent, so plain objects carry the tests without a DOM.
const fakeDoc = (inputs) => ({ querySelectorAll: (selector) => (selector === 'input[type="file"]' ? inputs : []) });
const fakeInput = ({ id = "", multiple = false, disabled = false, visible = true, accepts = true } = {}) => {
  const events = [];
  const input = {
    tagName: "INPUT",
    id,
    multiple,
    disabled,
    accept: "",
    files: null,
    events,
    getClientRects: () => (visible ? [{}] : []),
    getAttribute: () => null,
    dispatchEvent(event) {
      events.push(event);
      return true;
    },
  };
  if (!accepts) {
    let ignored = null;
    Object.defineProperty(input, "files", {
      get: () => ignored,
      set: (value) => { ignored = null; },
    });
  }
  return input;
};

// A real DataTransfer exposes files as a live FileList; the stand-in keeps that
// shape so the code reads `length` the way it does in a browser.
const transferClass = () => {
  class Transfer {
    constructor() {
      this.items = {
        list: [],
        add: (file) => this.items.list.push(file),
      };
    }
    get files() {
      const list = this.items.list;
      return { length: list.length, item: (index) => list[index] ?? null, [Symbol.iterator]: () => list[Symbol.iterator]() };
    }
  }
  return Transfer;
};

const fakeWin = (extra = {}) => ({
  File,
  DataTransfer: transferClass(),
  Event: class {
    constructor(type, init = {}) {
      this.type = type;
      this.bubbles = Boolean(init.bubbles);
      this.cancelable = Boolean(init.cancelable);
    }
  },
  ...extra,
});

test("a real ZIP becomes uploadable files with their bytes and types", async () => {
  const zip = await BL.unzip(await sample());
  const files = BL.zipFiles(zip);
  assert.deepEqual(files.map((file) => file.name).sort(), ["2026-10-20.md", "2026-10-21.md", "README.md", "visits.csv"]);
  const readme = files.find((file) => file.name === "README.md");
  assert.equal(readme.type, "text/markdown");
  assert.equal(readme.size, 47);
  assert.equal(await readme.blob.text(), await zip.text("field-notes/README.md"));
  assert.equal(files.find((file) => file.name === "visits.csv").type, "text/csv");
});

test("archive junk and folder rows never reach the page", async () => {
  const zip = await zipOf([
    { name: "__MACOSX/._report.pdf", blob: new Blob(["fork"]) },
    { name: ".DS_Store", blob: new Blob(["finder"]) },
    { name: "Thumbs.db", blob: new Blob(["thumbs"]) },
    { name: "report.pdf", blob: new Blob(["%PDF-1.4"]) },
  ]);
  const files = BL.zipFiles(zip);
  assert.deepEqual(files.map((file) => file.name), ["report.pdf"]);
  assert.equal(files[0].type, "application/pdf");
});

test("colliding base names keep their folder, and a third copy gets a counter", async () => {
  const names = BL.zipNames(["q1/report.pdf", "q2/report.pdf", "q3/report.pdf", "notes.txt"]);
  assert.deepEqual(names.map((entry) => entry.name), ["report.pdf", "q2-report.pdf", "q3-report.pdf", "notes.txt"]);
});

test("the page's file field gets the files and both events", async () => {
  const input = fakeInput({ id: "upload" });
  const win = fakeWin();
  const entries = [
    { name: "a.txt", blob: new Blob(["a"]), type: "text/plain" },
    { name: "b.txt", blob: new Blob(["b"]), type: "text/plain" },
  ];
  const result = BL.attachFiles(entries, { doc: fakeDoc([input]), win });

  assert.equal(result.ok, true);
  assert.equal(result.mode, "input");
  assert.equal(result.accepted, 2);
  assert.equal(result.label, "#upload");
  assert.equal(input.files.length, 2);
  assert.equal(input.files.item(0).name, "a.txt");
  assert.deepEqual(input.events.map((event) => event.type), ["input", "change"]);
  assert.ok(input.events.every((event) => event.bubbles), "frameworks listen from a root, so both events bubble");
});

test("a field that refuses the files is reported, not assumed", () => {
  const input = fakeInput({ id: "locked", accepts: false });
  const result = BL.attachFiles([{ name: "a.txt", blob: new Blob(["a"]) }], { doc: fakeDoc([input]), win: fakeWin() });
  assert.equal(result.ok, false);
  assert.equal(result.accepted, 0);
  assert.match(result.reason, /ignored/);
});

test("no file field on the page asks the reader to pick a drop area", () => {
  const result = BL.attachFiles([{ name: "a.txt", blob: new Blob(["a"]) }], { doc: fakeDoc([]), win: fakeWin() });
  assert.equal(result.mode, "pick");
  assert.equal(result.files.length, 1, "the files come back so the picker can drop them");
  assert.equal(result.files[0].name, "a.txt");
});

test("several fields: the one that can take the whole set wins", () => {
  const avatar = fakeInput({ id: "avatar", multiple: false });
  const attachments = fakeInput({ id: "attachments", multiple: true });
  const many = BL.rankInputs([avatar, attachments], 3);
  assert.equal(many[0].id, "attachments");

  const single = BL.rankInputs([avatar, attachments], 1);
  assert.equal(single[0].id, "avatar", "a single file does not need the multiple field");
});

test("a visible field beats a hidden one, and ties keep document order", () => {
  const hidden = fakeInput({ id: "hidden", multiple: true, visible: false });
  const visible = fakeInput({ id: "visible", multiple: true });
  const first = fakeInput({ id: "first" });
  const second = fakeInput({ id: "second" });
  assert.equal(BL.rankInputs([hidden, visible], 2)[0].id, "visible");
  assert.deepEqual(BL.rankInputs([first, second], 1).map((input) => input.id), ["first", "second"]);
});

test("disabled fields are skipped before ranking", () => {
  const doc = fakeDoc([fakeInput({ id: "off", disabled: true }), fakeInput({ id: "on" })]);
  assert.deepEqual(BL.fileInputs(doc).map((input) => input.id), ["on"]);
});

test("a drop area receives the drag trio in order with the files attached", () => {
  const events = [];
  const zone = {
    id: "zone",
    getClientRects: () => [{}],
    getAttribute: () => null,
    dispatchEvent(event) {
      events.push(event);
      return true;
    },
  };
  const ok = BL.dropOn(zone, [{ name: "a.txt" }], fakeWin());
  assert.equal(ok, true);
  assert.deepEqual(events.map((event) => event.type), ["dragenter", "dragover", "drop"]);
  assert.equal(events[2].dataTransfer.files.length, 1);
  assert.ok(events.every((event) => event.bubbles && event.cancelable));
});

test("a browser without DataTransfer is reported instead of throwing", () => {
  const input = fakeInput({ id: "upload" });
  const win = fakeWin({ DataTransfer: undefined });
  const result = BL.attachToInput(input, [], win);
  assert.equal(result.ok, false);
  assert.match(result.reason, /cannot build a file list/);
  assert.equal(BL.dropOn({ dispatchEvent: () => true }, [], win), false);
});
