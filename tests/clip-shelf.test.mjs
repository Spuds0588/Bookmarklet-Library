import assert from "node:assert/strict";
import test from "node:test";

import {
  LIMIT,
  addItem,
  countItems,
  makeItem,
  normalizeText,
  prune,
  readShelf,
  removeItem,
  searchItems,
  writeShelf,
} from "../shelf/store.js";

const fakeStorage = () => {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    read: () => map,
  };
};

test("an item is trimmed and normalised", () => {
  const item = makeItem({ text: "  line one  \r\nline two   \r\n", label: "  A page  ", url: "https://example.com/x", at: 1000, id: "a" });
  assert.equal(item.text, "line one\nline two");
  assert.equal(item.label, "A page");
  assert.equal(item.id, "a");
  assert.equal(makeItem({ text: "   " }), null);
  assert.equal(normalizeText("a\r\nb"), "a\nb");
  assert.equal(makeItem({ text: "x" }).label, "Untitled");
});

test("the newest copy is first, and re-copying moves a card up instead of duplicating it", () => {
  let items = [];
  items = addItem(items, makeItem({ text: "alpha", at: 100, id: "a" }));
  items = addItem(items, makeItem({ text: "beta", at: 200, id: "b" }));
  assert.deepEqual(items.map((item) => item.id), ["b", "a"]);
  items = addItem(items, makeItem({ text: "alpha", at: 300, id: "a2" }));
  assert.equal(items.length, 2);
  assert.deepEqual(items.map((item) => item.text), ["alpha", "beta"]);
  assert.equal(items[0].at, 300);
});

test("the shelf keeps its limit and drops the oldest", () => {
  let items = [];
  for (let index = 0; index < LIMIT + 5; index++) {
    items = addItem(items, makeItem({ text: `item ${index}`, at: index, id: `i${index}` }));
  }
  assert.equal(countItems(items), LIMIT);
  assert.equal(items[0].text, `item ${LIMIT + 4}`);
  assert.ok(!items.some((item) => item.text === "item 0"));
  assert.equal(prune(items, 3).length, 3);
});

test("search looks at the label, the address and the text", () => {
  const items = [
    makeItem({ text: "12 Harbour Road", label: "Northwind", url: "https://portal.example/loan", at: 2, id: "a" }),
    makeItem({ text: "dana@northwind.example", label: "Email", at: 1, id: "b" }),
  ];
  assert.equal(searchItems(items, "harbour").length, 1);
  assert.equal(searchItems(items, "PORTAL").length, 1);
  assert.equal(searchItems(items, "northwind").length, 2);
  assert.equal(searchItems(items, "northwind dana").length, 1);
  assert.equal(searchItems(items, "").length, 2);
});

test("removing one card leaves the rest", () => {
  const items = [makeItem({ text: "a", id: "a" }), makeItem({ text: "b", id: "b" })];
  assert.deepEqual(removeItem(items, "a").map((item) => item.id), ["b"]);
});

test("the shelf round-trips through storage and survives bad data", () => {
  const storage = fakeStorage();
  const items = [makeItem({ text: "kept", label: "Card", at: 5, id: "a" })];
  assert.equal(writeShelf(storage, items), true);
  assert.deepEqual(readShelf(storage).map((item) => item.text), ["kept"]);
  storage.setItem("bl:shelf", "{not json");
  assert.deepEqual(readShelf(storage), []);
  storage.setItem("bl:shelf", JSON.stringify({ nope: true }));
  assert.deepEqual(readShelf(storage), []);
  assert.deepEqual(readShelf(fakeStorage()), []);
});
