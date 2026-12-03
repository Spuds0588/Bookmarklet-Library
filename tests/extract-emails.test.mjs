import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// The tool hands its pure helpers to __BL_TEST__ and returns before touching the
// DOM, so the parsing can be checked without a browser.
globalThis.__BL_TEST__ = {};
new Function(await readFile(path.join(root, "bookmarklets", "text", "extract-emails.js"), "utf8"))();
const { emailsIn, normaliseEmail, decodeCfEmail, phoneIn, splitName, dedupe, toCsv } = globalThis.__BL_TEST__.emails;
delete globalThis.__BL_TEST__;

const protect = (email, key = 0x3c) =>
  key.toString(16).padStart(2, "0") +
  [...email].map((character) => (character.charCodeAt(0) ^ key).toString(16).padStart(2, "0")).join("");

test("a mailto is reduced to the address it points at", () => {
  assert.equal(normaliseEmail("mailto:dana@northwind.example"), "dana@northwind.example");
  assert.equal(normaliseEmail("mailto:Dana@Northwind.Example?subject=Route%20notes"), "dana@northwind.example");
  assert.equal(normaliseEmail("mailto:dana%40northwind.example"), "dana@northwind.example");
  assert.equal(normaliseEmail("(dana@northwind.example)."), "dana@northwind.example");
  assert.equal(normaliseEmail("  CREW@northwind.example  "), "crew@northwind.example");
  assert.equal(normaliseEmail("dana@northwind"), "");
  assert.equal(normaliseEmail("not an address"), "");
  assert.equal(normaliseEmail(""), "");
});

test("plus addressing survives, and trailing punctuation does not", () => {
  assert.deepEqual(emailsIn("Write to dana+news@northwind.example."), ["dana+news@northwind.example"]);
  // A raw match finds the address twice in a mailto anchor; dedupe() folds them.
  assert.deepEqual([...new Set(emailsIn('<a href="mailto:crew@northwind.example">crew@northwind.example</a>'))], ["crew@northwind.example"]);
  assert.deepEqual(emailsIn("crew&#64;northwind.example"), ["crew@northwind.example"]);
  assert.deepEqual(emailsIn("press@northwind.example, corrections@northwind.example"), ["press@northwind.example", "corrections@northwind.example"]);
  assert.deepEqual(emailsIn("nothing here"), []);
});

test("a Cloudflare-protected address decodes with its own key", () => {
  assert.equal(decodeCfEmail(protect("dana@northwind.example")), "dana@northwind.example");
  assert.equal(decodeCfEmail(protect("dana@northwind.example", 0x7f)), "dana@northwind.example");
  assert.equal(decodeCfEmail("3c"), "");
  assert.equal(decodeCfEmail("3c1"), "");
  assert.equal(decodeCfEmail("zzzz"), "");
  assert.equal(decodeCfEmail(""), "");
});

test("phones are found without swallowing dates or addresses", () => {
  assert.equal(phoneIn("Call +1 (503) 555-0142 any time"), "+1 (503) 555-0142");
  assert.equal(phoneIn("503.555.0142 ext. 12"), "503.555.0142 ext. 12");
  assert.equal(phoneIn("dana@northwind.example"), "");
  assert.equal(phoneIn("Updated March 4, 2026"), "");
  assert.equal(phoneIn("Order 4412"), "");
});

test("a name splits once, at the first space", () => {
  assert.deepEqual(splitName("Dana Whitfield"), { first: "Dana", last: "Whitfield" });
  assert.deepEqual(splitName("  Dana   van der Berg "), { first: "Dana", last: "van der Berg" });
  assert.deepEqual(splitName("Dana"), { first: "Dana", last: "" });
  assert.deepEqual(splitName(""), { first: "", last: "" });
});

test("a second sighting fills the blanks and is counted", () => {
  const merged = dedupe([
    { email: "dana@northwind.example", name: "", company: "Northwind", phone: "", link: "" },
    { email: "dana@northwind.example", name: "Dana Whitfield", company: "", phone: "+1 503 555 0142", link: "" },
    { email: "crew@northwind.example", name: "Crew", company: "", phone: "", link: "" },
  ]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].name, "Dana Whitfield");
  assert.equal(merged[0].company, "Northwind");
  assert.equal(merged[0].phone, "+1 503 555 0142");
  assert.equal(merged[0].seen, 2);
  assert.equal(merged[1].seen, 1);
});

test("CSV quotes only the cells that need it", () => {
  assert.equal(toCsv([["Email", "Company"], ["dana@northwind.example", "Northwind, Ltd"]]), 'Email,Company\r\ndana@northwind.example,"Northwind, Ltd"');
  assert.equal(toCsv([['a"b']]), '"a""b"');
  assert.equal(toCsv([["line\nbreak"]]), '"line\nbreak"');
});
