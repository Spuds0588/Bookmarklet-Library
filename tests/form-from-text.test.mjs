import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = await readFile(path.join(root, "bookmarklets", "devtools", "form-from-text.js"), "utf8");
globalThis.__BL_TEST__ = {};
new Function(source)();
const { parseBlock, labelKey, planFill } = globalThis.__BL_TEST__.formFill;
delete globalThis.__BL_TEST__;

test("a pasted block becomes labelled values", () => {
  const text = [
    "Borrower name: Dana Whitfield",
    "Property address\t12 Harbour Road, Portland OR",
    "Loan number | 00123456",
    "Amount = 1,250.00",
    '  Quoted: "kept as written"  ',
    "",
    "# a comment",
  ].join("\n");
  assert.deepEqual(parseBlock(text), [
    { label: "Borrower name", value: "Dana Whitfield" },
    { label: "Property address", value: "12 Harbour Road, Portland OR" },
    { label: "Loan number", value: "00123456" },
    { label: "Amount", value: "1,250.00" },
    { label: "Quoted", value: "kept as written" },
  ]);
});

test("a line without a separator, or with an empty value, is not a field", () => {
  assert.deepEqual(parseBlock("just a note\n\nName:\n: value"), []);
});

test("labels compare on words, not punctuation", () => {
  assert.equal(labelKey("Borrower Name *"), "borrower name");
  assert.equal(labelKey("Email (required)"), "email");
  assert.equal(labelKey("  Loan #:  "), "loan");
  assert.equal(labelKey("First_Name"), "first name");
  assert.equal(labelKey(""), "");
});

const fields = [
  { index: 0, keys: ["borrower name", "name"], weight: 4 },
  { index: 1, keys: ["email", "contact email"], weight: 5 },
  { index: 2, keys: ["loan number", "loan"], weight: 4 },
  { index: 3, keys: ["notes", "comments"], weight: 5 },
];

test("labels match the fields on the page", () => {
  const plan = planFill(parseBlock("Borrower name: Dana\nEmail Address: dana@northwind.example\nLoan number: 00123456"), fields);
  assert.deepEqual(plan.matched.map((item) => [item.index, item.value]), [
    [0, "Dana"],
    [1, "dana@northwind.example"],
    [2, "00123456"],
  ]);
  assert.deepEqual(plan.missed, []);
});

test("an unmatched line is reported instead of being guessed at", () => {
  const plan = planFill(parseBlock("Borrower name: Dana\nSpouse name: Alex"), fields);
  assert.equal(plan.matched.length, 1);
  assert.deepEqual(plan.missed.map((item) => item.label), ["Spouse name"]);
});

test("two lines never take the same field", () => {
  const plan = planFill(parseBlock("Email: one@example.com\nContact email: two@example.com"), fields);
  assert.equal(plan.matched.length, 1);
  assert.equal(plan.matched[0].value, "one@example.com");
  assert.deepEqual(plan.missed.map((item) => item.label), ["Contact email"]);
});
