import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = await readFile(path.join(root, "bookmarklets", "view", "allow-paste.js"), "utf8");

test("inline paste handlers are cleared and a capture guard is installed", () => {
  const listeners = [];
  const field = { onpaste: () => "blocked", oncopy: () => {}, oncut: () => {} };
  const body = { onpaste: () => "blocked", oncopy: () => {}, oncut: () => {} };
  const html = { onpaste: null, oncopy: null, oncut: null };
  const document = {
    querySelectorAll: () => [field],
    body,
    documentElement: html,
    addEventListener: (type, handler, capture) => listeners.push({ type, handler, capture }),
  };
  const previous = globalThis.document;
  globalThis.document = document;
  try {
    new Function(source)();
  } finally {
    globalThis.document = previous;
  }
  assert.equal(field.onpaste, null);
  assert.equal(body.onpaste, null);
  assert.deepEqual(listeners.map((item) => item.type), ["paste", "keydown"]);
  assert.ok(listeners.every((item) => item.capture === true), "both guards run in the capture phase");

  // The guard stops the event without touching the browser's own paste.
  const event = { stopImmediatePropagation: () => { event.stopped = true; } };
  listeners[0].handler(event);
  assert.equal(event.stopped, true);
  assert.equal(event.defaultPrevented, undefined);

  const blocked = { key: "v", ctrlKey: true, altKey: false, metaKey: false, stopImmediatePropagation: () => { blocked.stopped = true; } };
  listeners[1].handler(blocked);
  assert.equal(blocked.stopped, true);
  const typing = { key: "v", ctrlKey: false, altKey: false, metaKey: false, stopImmediatePropagation: () => { typing.stopped = true; } };
  listeners[1].handler(typing);
  assert.equal(typing.stopped, undefined, "plain typing is left alone");
});
