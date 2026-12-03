import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// The tool exposes its functions and opens no window when __BL_TEST__ is set,
// so the address it picks and the pop-up it opens can be checked directly.
globalThis.__BL_TEST__ = {};
new Function(await readFile(path.join(root, "bookmarklets", "view", "zoom-instant-call.js"), "utf8"))();
const { NEW_MEETING, STORE_KEY, WINDOW_NAME, FEATURES, windowFor, resolve, start } =
  globalThis.__BL_TEST__.zoom;
delete globalThis.__BL_TEST__;

const fakeWindow = ({ popup = "auto", answers = [], storage = new Map() } = {}) => {
  const calls = { open: [], prompts: [], focused: 0 };
  const win = {
    calls,
    localStorage: {
      getItem: (key) => (storage.has(key) ? storage.get(key) : null),
      setItem: (key, value) => storage.set(key, value),
    },
    open(...args) {
      calls.open.push(args);
      return popup;
    },
    prompt(message, value) {
      calls.prompts.push({ message, value });
      return answers.length ? answers.shift() : null;
    },
  };
  // The default pop-up counts focus calls, so it is built once `calls` exists.
  if (popup === "auto") popup = { focus: () => calls.focused++ };
  return win;
};

test("the web client start route needs no launcher and names the browser app", () => {
  assert.equal(windowFor("1234567890"), "https://app.zoom.us/wc/1234567890/start?fromPWA=1");
  assert.doesNotMatch(windowFor("1234567890"), /\/join/);
});

test("the fallback is Zoom's own shortcut, not an invented one", () => {
  assert.equal(NEW_MEETING, "https://zoom.new");
  assert.doesNotMatch(NEW_MEETING, /javascript:/);
});

test("a saved meeting id goes straight to the web client, with no prompt", () => {
  const win = fakeWindow({ storage: new Map([[STORE_KEY, "9876543210"]]) });
  const result = start(win);

  assert.equal(result.url, "https://app.zoom.us/wc/9876543210/start?fromPWA=1");
  assert.deepEqual(win.calls.prompts, []);
  const [url, name, features] = win.calls.open[0];
  assert.equal(url, result.url);
  // A fixed name means a second click reuses the window instead of stacking them.
  assert.equal(name, WINDOW_NAME);
  assert.equal(features, FEATURES);
  assert.equal(win.calls.focused, 1);
});

test("the first run asks for the id, then remembers it", () => {
  const storage = new Map();
  const first = fakeWindow({ storage, answers: [" 123 456 7890 "] });
  assert.equal(resolve(first).url, NEW_MEETING, "an id with spaces is not accepted");
  assert.equal(first.calls.prompts.length, 1);
  assert.equal(storage.has(STORE_KEY), false);

  const second = fakeWindow({ storage, answers: ["1234567890"] });
  assert.equal(resolve(second).url, "https://app.zoom.us/wc/1234567890/start?fromPWA=1");
  assert.equal(storage.get(STORE_KEY), "1234567890");

  const third = fakeWindow({ storage });
  assert.equal(resolve(third).asked, false, "later clicks do not ask again");
  assert.equal(third.calls.prompts.length, 0);
});

test("a blank answer is remembered as a choice, not asked again", () => {
  const storage = new Map();
  const first = fakeWindow({ storage, answers: [""] });
  assert.equal(resolve(first).url, NEW_MEETING);
  assert.equal(storage.get(STORE_KEY), "");

  const second = fakeWindow({ storage });
  assert.equal(resolve(second).url, NEW_MEETING);
  assert.equal(second.calls.prompts.length, 0);
});

test("a dismissed or malformed answer is not stored, so it is asked again", () => {
  const storage = new Map();
  assert.equal(resolve(fakeWindow({ storage, answers: [null] })).url, NEW_MEETING);
  assert.equal(storage.has(STORE_KEY), false);

  assert.equal(resolve(fakeWindow({ storage, answers: ["my room"] })).url, NEW_MEETING);
  assert.equal(storage.has(STORE_KEY), false);

  assert.equal(resolve(fakeWindow({ storage, answers: ["12345"] })).url, NEW_MEETING);
  assert.equal(storage.has(STORE_KEY), false);
});

test("storage that throws still lets the tool run", () => {
  const win = fakeWindow({ answers: ["1234567890"] });
  win.localStorage = {
    getItem() {
      throw new Error("denied");
    },
    setItem() {
      throw new Error("denied");
    },
  };
  assert.equal(start(win).url, "https://app.zoom.us/wc/1234567890/start?fromPWA=1");
});

test("a blocked pop-up hands over the address instead of failing", () => {
  const win = fakeWindow({ popup: null, storage: new Map([[STORE_KEY, "1234567890"]]) });
  const result = start(win);

  assert.equal(result.opened, false);
  assert.equal(win.calls.prompts.length, 1);
  assert.equal(win.calls.prompts[0].value, "https://app.zoom.us/wc/1234567890/start?fromPWA=1");
  assert.match(win.calls.prompts[0].message, /Pop-up blocked/);
});

test("a window that throws on open is treated as blocked", () => {
  const win = fakeWindow({ storage: new Map([[STORE_KEY, "1234567890"]]) });
  win.open = () => {
    throw new Error("blocked");
  };
  assert.equal(start(win).opened, false);
  assert.match(win.calls.prompts[0].message, /Pop-up blocked/);
});

test("a pop-up without a focus method still counts as opened", () => {
  const win = fakeWindow({ popup: {}, storage: new Map([[STORE_KEY, "1234567890"]]) });
  assert.equal(start(win).opened, true);
  assert.deepEqual(win.calls.prompts, []);
});
