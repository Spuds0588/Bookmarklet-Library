import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// The tool exposes its one function and opens no window when __BL_TEST__ is set,
// so the handoff can be checked against a stand-in window.
globalThis.__BL_TEST__ = {};
new Function(await readFile(path.join(root, "bookmarklets", "view", "zoom-instant-call.js"), "utf8"))();
const { NEW_MEETING, WINDOW_NAME, FEATURES, start } = globalThis.__BL_TEST__.zoom;
delete globalThis.__BL_TEST__;

const fakeWindow = (popup) => {
  const calls = { open: [], prompts: [], focused: 0 };
  return {
    calls,
    open(...args) {
      calls.open.push(args);
      return popup;
    },
    prompt(message, value) {
      calls.prompts.push({ message, value });
    },
  };
};

test("the meeting is started by Zoom's own shortcut, with nothing to set up", () => {
  assert.equal(NEW_MEETING, "https://zoom.new");
  assert.doesNotMatch(NEW_MEETING, /[?&]/, "no query means nothing to fill in first");
});

test("the room opens in a named pop-up, big enough for Zoom", () => {
  const win = fakeWindow({ focus() { win.calls.focused++; } });
  const result = start(win);

  assert.equal(win.calls.open.length, 1);
  const [url, name, features] = win.calls.open[0];
  assert.equal(url, NEW_MEETING);
  // A fixed name means a second click reuses the window instead of stacking them.
  assert.equal(name, WINDOW_NAME);
  assert.equal(features, FEATURES);
  assert.match(features, /popup=yes/);
  assert.match(features, /width=1000/);
  assert.equal(win.calls.focused, 1);
  assert.deepEqual(result, { opened: true, url: NEW_MEETING });
  assert.deepEqual(win.calls.prompts, [], "nothing is asked of the user");
});

test("a blocked pop-up hands over the address instead of failing", () => {
  const win = fakeWindow(null);
  const result = start(win);

  assert.equal(result.opened, false);
  assert.equal(win.calls.open.length, 1);
  assert.equal(win.calls.prompts.length, 1);
  assert.equal(win.calls.prompts[0].value, NEW_MEETING);
  assert.match(win.calls.prompts[0].message, /Pop-up blocked/);
});

test("a window that throws on open is treated as blocked", () => {
  const win = fakeWindow(null);
  win.open = () => {
    throw new Error("blocked");
  };
  const result = start(win);

  assert.equal(result.opened, false);
  assert.equal(win.calls.prompts[0].value, NEW_MEETING);
});

test("a pop-up without a focus method still counts as opened", () => {
  const win = fakeWindow({});
  assert.equal(start(win).opened, true);
  assert.deepEqual(win.calls.prompts, []);
});
