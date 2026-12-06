import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// The engine is pure and hands itself to __BL_TEST__ before the panel exists.
globalThis.__BL_TEST__ = {};
new Function(await readFile(path.join(root, "bookmarklets", "text", "reconcile-two-lists.js"), "utf8"))();
const { parseAmount, amountCell, dateOf, inferOrder, parseList, similarity, refKey, refIn, reconcile } =
  globalThis.__BL_TEST__.reconcile;
delete globalThis.__BL_TEST__;

const fixture = (name) => readFile(path.join(root, "scripts", "fixtures", "reconcile", name), "utf8");
const rowsOf = (text, opts) => parseList(text, opts).rows;

test("amounts read in both separators, brackets and DR/CR", () => {
  assert.equal(parseAmount("$1,234.50"), 1234.5);
  assert.equal(parseAmount("1.234,56 €"), 1234.56);
  assert.equal(parseAmount("(312.88)"), -312.88);
  assert.equal(parseAmount("45.00 DR"), -45);
  assert.equal(parseAmount("45.00 CR"), 45);
  assert.equal(parseAmount("-8420.00"), -8420);
  assert.equal(parseAmount("50.00-"), -50);
  assert.equal(parseAmount("1,234"), 1234);
  assert.equal(parseAmount("18"), 18);
  // An identifier is not money, however many digits it holds.
  assert.equal(parseAmount("INV-1042"), null);
  assert.equal(parseAmount("—"), null);
  assert.equal(amountCell("INV-1042"), null);
  assert.equal(amountCell("12"), null);
  assert.equal(amountCell("1,245.00"), 1245);
});

test("dates parse in every shape and the list settles an ambiguous order", () => {
  assert.deepEqual(dateOf("2026-01-31", "mdy"), { y: 2026, mo: 1, d: 31 });
  assert.deepEqual(dateOf("31/01/2026", "dmy"), { y: 2026, mo: 1, d: 31 });
  assert.deepEqual(dateOf("01/31/2026", "mdy"), { y: 2026, mo: 1, d: 31 });
  assert.deepEqual(dateOf("31 Jan 2026", "mdy"), { y: 2026, mo: 1, d: 31 });
  assert.deepEqual(dateOf("Jan 31, 2026", "dmy"), { y: 2026, mo: 1, d: 31 });
  assert.deepEqual(dateOf("31-Jan-26", "dmy"), { y: 2026, mo: 1, d: 31 });
  assert.equal(dateOf("31/02/2026", "dmy"), null);
  assert.equal(dateOf("01/02/2026", "auto"), null);

  // A day past the twelfth can only be a day, so the whole list follows it.
  assert.equal(inferOrder("12/22/2026\n12/30/2026"), "mdy");
  assert.equal(inferOrder("22/12/2026\n30/12/2026"), "dmy");
  assert.equal(inferOrder("2026-12-22\n2026-12-30"), null);
});

test("a CSV header picks the columns, and debit/credit becomes one signed amount", () => {
  const rows = rowsOf(
    "Date,Description,Debit,Credit\n2026-06-01,Payment in,,250.00\n2026-06-02,Payment out,40.00,",
  );
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((row) => row.amount), [250, -40]);
  assert.equal(rows[0].day, Math.round(Date.UTC(2026, 5, 1) / 86400000));
});

test("a quoted description keeps its comma", () => {
  const rows = rowsOf('Date,Description,Amount\n2026-06-01,"ACME, INC",-10.00');
  assert.equal(rows[0].description, "ACME, INC");
  assert.equal(rows[0].amount, -10);
});

test("pasted statement text keeps the amount and drops the running balance", () => {
  const [row] = rowsOf("01/15/2026  ACME OFFICE SUPPLY  INV-1042  1,245.00  8,412.33");
  assert.equal(row.amount, 1245);
  assert.equal(row.description, "ACME OFFICE SUPPLY INV-1042");
  assert.equal(row.ref, "INV1042");
  assert.deepEqual([row.date.y, row.date.mo, row.date.d], [2026, 1, 15]);
});

test("a total line is not a transaction", () => {
  const parsed = parseList("Balance forward 8,000.00\n2026-06-01 REAL ROW 10.00");
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.skipped, 1);
});

test("references ignore punctuation and leading zeroes", () => {
  assert.equal(refKey("INV-0042"), refKey("inv 42"));
  assert.equal(refIn("ACME HARDWARE INV-0042"), "INV42");
  assert.equal(refIn("NOTHING HERE"), "");
});

test("a repeated amount finds its own partner", () => {
  const payload = reconcile(
    "2026-01-05 FUEL STOP 50.00\n2026-01-05 FUEL STOP 50.00",
    "2026-01-05 Fuel Stop 50.00",
  );
  assert.equal(payload.matched.length, 1);
  assert.equal(payload.onlyA.length, 1);
  assert.equal(payload.onlyB.length, 0);
});

test("the date window decides, and a reference outranks it", () => {
  const far = reconcile("01/05/2026 FUEL STOP 64.20", "01/11/2026 Fuel stop 64.20");
  assert.equal(far.matched.length, 0);
  assert.equal(far.onlyA.length, 1);
  const wider = reconcile("01/05/2026 FUEL STOP 64.20", "01/11/2026 Fuel stop 64.20", { window: 7 });
  assert.equal(wider.matched.length, 1);
  assert.equal(wider.matched[0].dd, 6);

  // A cheque clears long after it was written, so the reference carries it.
  const cheque = reconcile("2026-02-01 ACME HARDWARE INV-0042 500.00", "2026-02-14 Acme Hardware INV42 500.00");
  assert.equal(cheque.matched.length, 1);
  assert.equal(cheque.matched[0].kind, "reference");
  assert.equal(cheque.matched[0].dd, 13);
});

test("a tolerance needs support in the description", () => {
  const supported = reconcile("01/05/2026 OFFICE RENT 1800.00", "01/05/2026 Office rent payment 1799.50", { tolerance: 1 });
  assert.equal(supported.matched.length, 1);
  assert.equal(supported.matched[0].kind, "tolerance");
  assert.equal(supported.matched[0].check, true);
  const guess = reconcile("01/05/2026 ACME SUPPLIES 100.00", "01/05/2026 ZZZ OTHER 100.50", { tolerance: 1 });
  assert.equal(guess.matched.length, 0);
});

test("amount alone is optional and marked for a look", () => {
  const a = "2026-05-01 SOMETHING 12.00";
  const b = "2026-05-01 DIFFERENT 12.00";
  const loose = reconcile(a, b);
  assert.equal(loose.matched.length, 1);
  assert.equal(loose.matched[0].kind, "amount");
  assert.equal(loose.matched[0].check, true);
  assert.equal(reconcile(a, b, { loose: false }).matched.length, 0);
  assert.equal(similarity("Office rent", "Rent office"), 1);
});

test("one line matches the two entries that add up to it", () => {
  const payload = reconcile(
    "2026-03-02 CARD CHARGE 49.00\n2026-03-02 PROCESSOR FEE 1.50",
    "2026-03-02 Card charge and fee 50.50",
  );
  assert.equal(payload.matched.length, 1);
  assert.equal(payload.matched[0].kind, "split");
  assert.deepEqual(payload.matched[0].split.parts, [49, 1.5]);
  assert.equal(payload.onlyA.length, 0);
  assert.equal(payload.onlyB.length, 0);
});

test("a ledger written with the opposite sign matches when told", () => {
  const a = "2026-04-01 RENT 1800.00";
  const b = "2026-04-01 Rent paid -1800.00";
  assert.equal(reconcile(a, b).matched.length, 0);
  assert.equal(reconcile(a, b, { invertB: true }).matched.length, 1);
});

test("a month of statement and books reconciles to its real differences", async () => {
  const bank = await fixture("bank-december.csv");
  const books = await fixture("books-december.tsv");
  const parsed = parseList(bank);
  assert.equal(parsed.order, "mdy");
  assert.equal(parsed.rows.length, 12);

  const payload = reconcile(bank, books);
  assert.equal(payload.counts.a, 12);
  assert.equal(payload.counts.b, 11);
  assert.equal(payload.matched.length, 10);
  assert.equal(payload.matched.filter((pair) => pair.kind === "reference").length, 4);
  assert.equal(payload.matched.filter((pair) => pair.kind === "split").length, 1);

  // The bank charged for the account; the check had not cleared.
  assert.deepEqual(payload.onlyA.map((row) => row.amount), [-18]);
  assert.deepEqual(payload.onlyB.map((row) => row.amount), [-320]);
  assert.equal(payload.totalA, -8531.9);
  assert.equal(payload.totalB, -8833.9);
  assert.equal(payload.difference, 302);
});
