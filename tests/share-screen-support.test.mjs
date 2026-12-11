import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ALPHABET,
  CODE_LENGTH,
  describe as describeState,
  normalizeCode,
  peerIdFor,
  pointFrom,
  readMessage,
  roomCode,
  supportLink,
  validCode,
} from "../support/app.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bookmarklet = await readFile(path.join(root, "bookmarklets", "view", "share-screen-support.js"), "utf8");

test("a room code is six characters a person can read out loud", () => {
  const code = roomCode(Uint8Array.from([0, 1, 2, 3, 4, 5]));
  assert.equal(code.length, CODE_LENGTH);
  assert.deepEqual([...code], [...ALPHABET.slice(0, 6)]);
  assert.doesNotMatch(code, /[O0I1]/);
  // The same residue always makes the same code, so both sides can type it.
  assert.equal(roomCode(Uint8Array.from([42, 42, 42, 42, 42, 42])), roomCode(Uint8Array.from([10, 10, 10, 10, 10, 10])));
});

test("a typed code is normalised, then checked against the alphabet", () => {
  assert.equal(normalizeCode(" abc-234 "), "ABC234");
  assert.equal(validCode("ABC234"), true);
  assert.equal(validCode("abc234"), true);
  assert.equal(validCode("ABC23"), false);
  assert.equal(validCode("ABC23O"), false);
  assert.equal(validCode("ABC230"), false);
  assert.equal(validCode("ABC23I"), false);
  assert.equal(peerIdFor("abc234"), "blsupport-ABC234");
});

test("a pointer becomes a fraction of the shared picture", () => {
  const rect = { left: 100, top: 50, width: 400, height: 200 };
  assert.deepEqual(pointFrom({ clientX: 100, clientY: 50 }, rect), { x: 0, y: 0 });
  assert.deepEqual(pointFrom({ clientX: 300, clientY: 150 }, rect), { x: 0.5, y: 0.5 });
  // A pointer dragged past the edge is clamped, not dropped.
  assert.deepEqual(pointFrom({ clientX: 900, clientY: -50 }, rect), { x: 1, y: 0 });
  assert.equal(pointFrom({ clientX: 1, clientY: 1 }, null), null);
  assert.equal(pointFrom({ clientX: 1, clientY: 1 }, { left: 0, top: 0, width: 0, height: 10 }), null);
});

test("only the known messages survive the wire", () => {
  assert.deepEqual(readMessage({ type: "point", x: 0.25, y: 0.75 }), { type: "point", x: 0.25, y: 0.75 });
  assert.equal(readMessage({ type: "point", x: 2, y: 0.5 }), null);
  assert.equal(readMessage({ type: "point", x: "north", y: 0.5 }), null);
  assert.deepEqual(readMessage({ type: "say", text: "  click the blue button  " }), { type: "say", text: "click the blue button" });
  assert.equal(readMessage({ type: "say", text: "   " }), null);
  assert.equal(readMessage({ type: "say", text: "x".repeat(900) }).text.length, 500);
  // The refusal a second helper receives, so they read a reason rather than
  // waiting on a connection that will never open.
  assert.deepEqual(readMessage({ type: "full" }), { type: "full" });
  assert.equal(readMessage({ type: "run", code: "alert(1)" }), null);
  assert.equal(readMessage("point"), null);
  assert.equal(readMessage(null), null);
});

test("a share link keeps the page and replaces any old room", () => {
  const link = supportLink("https://example.com/support/?room=OLD234", "abc234");
  assert.equal(link, "https://example.com/support/?room=ABC234");
});

test("the state line never claims a connection that is not there", () => {
  assert.match(describeState("waiting"), /Waiting/);
  assert.match(describeState("connected"), /connected/i);
  assert.match(describeState("idle"), /Not sharing/);
  assert.equal(describeState("nonsense"), "Not sharing");
});

test("the bookmarklet opens the hosted page, and the test override moves it", () => {
  assert.match(bookmarklet, /@traits network, web-app, third-party, no-cors/);
  let opened = null;
  const win = {
    open(url, name) {
      opened = { url, name };
      return { closed: false, focus() {} };
    },
  };
  globalThis.__BL_SUPPORT_BASE__ = "http://127.0.0.1:4173/support/";
  new Function("window", bookmarklet)(win);
  delete globalThis.__BL_SUPPORT_BASE__;
  assert.equal(opened.url, "http://127.0.0.1:4173/support/");
  assert.equal(opened.name, "bl-support");
});

test("the hosted page has no way to drive the other computer", async () => {
  const app = await readFile(path.join(root, "support", "app.js"), "utf8");
  const html = await readFile(path.join(root, "support", "index.html"), "utf8");
  for (const sink of ["execCommand", "dispatchEvent(new KeyboardEvent", "sendInputEvent", "robotjs"]) {
    assert.equal(app.includes(sink), false, `app.js should not contain ${sink}`);
  }
  assert.doesNotMatch(app, /getUserMedia/, "the session is screen and pointer only");
  assert.match(app, /getDisplayMedia/);
  // The picker opens on the tab in front of the sharer, so the helper sees the
  // page the person needs help with rather than the whole desktop.
  assert.match(app, /displaySurface: "browser"/);
  // Never preselect this window's own tab: the picker would offer the support
  // page instead of the page that needs help.
  assert.doesNotMatch(app, /preferCurrentTab/);
  assert.match(html, /unpkg\.com\/peerjs@1\.5\.4/);
  assert.match(html, /name="robots" content="noindex"/);
  assert.match(html, /view only/i);
});
