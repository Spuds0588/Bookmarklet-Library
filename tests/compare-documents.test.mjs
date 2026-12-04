import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// The comparison is pure and hands its helpers to __BL_TEST__ before the panel
// is built, so it runs here without a DOM.
globalThis.__BL_TEST__ = {};
new Function(await readFile(path.join(root, "bookmarklets", "text", "compare-documents.js"), "utf8"))();
const { money, normalise, linesOf, isFurniture, parseKeyed, compareKeyed, diffLines, wordDiff, summarise, pdfText, looksPdf, pdfName } =
  globalThis.__BL_TEST__.compare;
delete globalThis.__BL_TEST__;

// Real-world documents live beside the other fixtures, so the tests read the
// shapes a reader actually meets: a statement, a lease and an invoice.
const fixture = (name) => readFile(path.join(root, "scripts", "fixtures", "compare", name), "utf8");
const repoPdf = (name) => readFile(path.join(root, "scripts", "pdfs", name));

test("whitespace and case are ignored only when asked", () => {
  assert.equal(normalise("  Interest   Rate "), "interest rate");
  assert.equal(normalise("Interest  Rate", { case: false }), "Interest Rate");
  assert.equal(normalise("  a   b  ", { space: false }), "a   b");
  assert.equal(normalise("a\tb", { space: false }), "a\tb");
  assert.equal(normalise("4.15% APY"), "4.15% apy");
});

// A statement writes the same amount three ways; the comparison should see one.
test("currency formatting is normalised, not printed", () => {
  assert.equal(money("$10,000.00"), "¤10000");
  assert.equal(money("10000 USD"), "¤10000");
  assert.equal(money("€ 1,234.50"), "¤1234.5");
  assert.equal(money("4.15% APY"), "4.15% APY");
  assert.equal(normalise("$10,000.00"), normalise("10000 usd"));
  assert.notEqual(normalise("$10,000.00", { money: false }), normalise("$10000", { money: false }));
});

test("page furniture only goes when the toggle says so", () => {
  const doc = ["Member: Dana", "Rate: 4.15%", "Page 1 of 3", "2026-01-05", "Printed on 5 Jan 2026"]
    .concat(Array(10).fill("Detail line"))
    .join("\n");
  assert.equal(linesOf(doc).includes("Page 1 of 3"), false);
  assert.equal(linesOf(doc, { furniture: false }).includes("Page 1 of 3"), true);
  assert.equal(linesOf(doc).some((line) => line === "2026-01-05"), false);
  assert.equal(linesOf(doc).some((line) => line.startsWith("Printed on")), false);
  // A bare number is a page number only in a document long enough to have pages.
  assert.equal(linesOf("Total\n7\nRate\n4").includes("7"), true);
  assert.equal(linesOf(Array(14).fill("Line").concat(["7"]).join("\n")).includes("7"), false);
  assert.equal(isFurniture("Page 2 of 12"), true);
  assert.equal(isFurniture("- 3 -"), true);
  assert.equal(isFurniture("Member: Dana"), false);
});

test("labelled fields and table rows become pairs", () => {
  const colon = parseKeyed("Account: 30-month certificate\nMinimum deposit: $10,000.00\nInterest rate: 4.15%");
  assert.equal(colon.keyed, true);
  assert.deepEqual(colon.pairs.map((pair) => pair.label), ["Account", "Minimum deposit", "Interest rate"]);
  assert.deepEqual(colon.pairs.map((pair) => pair.value), ["30-month certificate", "$10,000.00", "4.15%"]);

  const table = parseKeyed("Field\tA\tB\nRate\t4.15%\t4.25%\nTerm\t30 months\t30 months\nAPY\t4.23%\t4.23%");
  assert.equal(table.keyed, true);
  assert.deepEqual(table.pairs[1], { label: "Rate", value: "4.15% · 4.25%" });

  const spaced = parseKeyed("Rate            4.15%\nTerm            30 months\nPenalty          6 months");
  assert.equal(spaced.keyed, true);
  assert.equal(spaced.pairs[0].value, "4.15%");

  // A paragraph with one colon in it is prose, not a record.
  const prose = parseKeyed(
    "The parties agree as follows. This agreement runs for thirty months from the date above. Either party may terminate on sixty days notice. Notices must be written and delivered by hand.",
  );
  assert.equal(prose.keyed, false);
});

test("a URL is not a label", () => {
  const parsed = parseKeyed("See https://example.com/terms: the terms\nRate: 4.15%\nTerm: 30 months\nAPY: 4.23%");
  assert.equal(parsed.pairs.some((pair) => pair.label === "https"), false);
  assert.equal(parsed.pairs.some((pair) => /example\.com/.test(pair.label)), false);
  // A labelled URL keeps its label and its value.
  const website = parseKeyed("Website: https://northwind.example/terms\nRate: 4.15%\nTerm: 30 months");
  assert.equal(website.pairs[0].label, "Website");
  assert.equal(website.pairs[0].value, "https://northwind.example/terms");
});

test("keyed comparison pairs the same label and counts the rest", () => {
  const a = "Account: 30-month certificate\nMinimum deposit: $10,000.00\nInterest rate: 4.15%\nMaturity date: 2028-06-30";
  const b = "Account: 30-month certificate\nMinimum deposit: $10000\nInterest rate: 4.25%\nEarly withdrawal penalty: 6 months";
  const result = compareKeyed(a, b);
  assert.equal(result.keyed, true);
  assert.deepEqual(result.summary, { same: 2, changed: 1, removed: 1, added: 1, total: 5 });
  assert.deepEqual(result.rows.map((row) => row.status), ["same", "same", "changed", "removed", "added"]);
  assert.equal(result.rows[2].label, "Interest rate");
  assert.equal(result.rows[2].a, "4.15%");
  assert.equal(result.rows[2].b, "4.25%");
  assert.equal(result.rows[4].label, "Early withdrawal penalty");
});

// Turning the currency toggle off is what makes the formatted value matter.
test("currency formatting is a difference only while the toggle is off", () => {
  const a = "Deposit: $10,000.00\nRate: 4.15%\nTerm: 30 months";
  const b = "Deposit: $10000\nRate: 4.15%\nTerm: 30 months";
  assert.equal(compareKeyed(a, b).rows[0].status, "same");
  assert.equal(compareKeyed(a, b, { money: false }).rows[0].status, "changed");
});

test("a lowercase label is the same field", () => {
  const result = compareKeyed("Interest Rate: 4.15%\nTerm: 30 months\nAPY: 4.23%", "interest rate: 4.15%\nterm: 30 months\napy: 4.23%");
  assert.equal(result.summary.same, 3);
  assert.equal(result.summary.changed, 0);
});

test("two rows with the same label stay two rows", () => {
  const result = compareKeyed("Fee: $10\nFee: $20\nTerm: 30 months", "Fee: $10\nTerm: 30 months");
  assert.deepEqual(result.rows.map((row) => row.status), ["same", "removed", "same"]);
});

// Page numbers must not make two copies of one document look different.
test("a paginated export matches the copy without the furniture", () => {
  const a = [
    "Rate: 4.15%",
    "Page 1 of 2",
    "Term: 30 months",
    "2026-01-05",
    "APY: 4.23%",
    "Page 2 of 2",
    "Penalty: 6 months",
    "Minimum: $1,000",
    "Member: Dana",
    "Branch: North",
    "Notes: none",
    "Status: open",
  ].join("\n");
  const b = a
    .split("\n")
    .filter((line) => !/^(?:Page|\d{4}-)/.test(line))
    .join("\n");
  const result = compareKeyed(a, b);
  assert.equal(result.keyed, true);
  assert.equal(result.summary.same, 9);
  assert.equal(result.summary.changed + result.summary.removed + result.summary.added, 0);
});

test("a line diff pairs a replacement and keeps the order", () => {
  const result = diffLines("Alpha\nBravo\nCharlie\nDelta", "Alpha\nBravo two\nCharlie\nEcho");
  assert.deepEqual(result.rows.map((row) => row.status), ["same", "changed", "same", "changed"]);
  assert.equal(result.rows[1].a, "Bravo");
  assert.equal(result.rows[1].b, "Bravo two");
  assert.equal(result.rows[3].a, "Delta");
  assert.equal(result.rows[3].b, "Echo");
  assert.equal(result.coarse, false);
});

test("an insertion and a deletion keep their own lines", () => {
  const added = diffLines("Alpha\nCharlie", "Alpha\nBravo\nCharlie");
  assert.deepEqual(added.rows.map((row) => row.status), ["same", "added", "same"]);
  assert.equal(added.rows[1].b, "Bravo");
  assert.equal(added.rows[1].a, "");

  const removed = diffLines("Alpha\nBravo\nCharlie", "Alpha\nCharlie");
  assert.deepEqual(removed.rows.map((row) => row.status), ["same", "removed", "same"]);
  assert.equal(removed.rows[1].a, "Bravo");
});

test("identical documents produce nothing but matches", () => {
  const doc = Array.from({ length: 120 }, (_, index) => `Field ${index}: value ${index}`).join("\n");
  const result = diffLines(doc, doc);
  assert.equal(result.summary.same, 120);
  assert.equal(result.summary.changed + result.summary.removed + result.summary.added, 0);
  assert.equal(result.coarse, false);
});

test("only the words that changed are marked", () => {
  const { a, b } = wordDiff("Interest rate: 4.15%", "Interest rate: 4.25%");
  assert.equal(a.filter((part) => part.changed).map((part) => part.text).join(""), "4.15%");
  assert.equal(b.filter((part) => part.changed).map((part) => part.text).join(""), "4.25%");

  const same = wordDiff("Deposit: $10,000.00", "Deposit: $10000");
  assert.equal(same.a.some((part) => part.changed), false);
  assert.equal(same.b.some((part) => part.changed), false);

  const rebuilt = (parts) => parts.map((part) => part.text).join("");
  assert.equal(rebuilt(a), "Interest rate: 4.15%");
  assert.equal(rebuilt(b), "Interest rate: 4.25%");
});

test("summaries count every kind of row", () => {
  const summary = summarise([{ status: "same" }, { status: "changed" }, { status: "removed" }, { status: "added" }]);
  assert.deepEqual(summary, { same: 1, changed: 1, removed: 1, added: 1, total: 4 });
});

/* Real-world documents --------------------------------------------------- */

// Statements print the amount in a currency column without a symbol on some
// pages and with one on others; that is formatting, not a change.
test("an amount without a symbol is the same amount", () => {
  assert.equal(normalise("4,660.35"), normalise("$4,660.35"));
  assert.equal(normalise("1,500.00"), normalise("$1500"));
  assert.notEqual(normalise("4,660.35", { money: false }), normalise("$4,660.35", { money: false }));
  assert.equal(money("1,500.00"), "¤1500");
  // A rate is a percentage, and a count is a count.
  assert.equal(normalise("4.15%"), "4.15%");
  assert.equal(normalise("30 days"), "30 days");
  const result = compareKeyed(
    "Ending balance: 4,660.35\nInterest rate: 0.45%\nTerm: 30 months",
    "Ending balance: $4,660.35\nInterest rate: 0.45%\nTerm: 30 months",
  );
  assert.equal(result.rows[0].status, "same");
});

// A PDF often sets "fi" as one glyph; the word is still "figures".
test("a ligature and a soft hyphen are the letters they stand for", () => {
  assert.equal(normalise("\ufb01gures"), normalise("figures"));
  assert.equal(normalise("e\ufb03cient"), normalise("efficient"));
  assert.equal(normalise("soft\u00adhyphen"), "softhyphen");
});

test("a statement pair is compared field by field", async () => {
  const january = await fixture("statement-january.txt");
  const february = await fixture("statement-february.txt");
  const result = compareKeyed(january, february);
  assert.equal(result.keyed, true);
  assert.deepEqual(result.summary, { same: 1, changed: 7, removed: 0, added: 0, total: 8 });
  assert.deepEqual(
    result.rows.filter((row) => row.status === "changed").map((row) => row.label),
    ["Statement period", "Beginning balance", "Deposits", "Withdrawals", "Ending balance", "Interest rate", "Average daily balance"],
  );
  // The closing balance is the next statement's opening balance: a match.
  assert.equal(result.rows.find((row) => row.label === "Account number").status, "same");
  assert.equal(result.rows.find((row) => row.label === "Beginning balance").b, "$4,660.35");
  // The page number is not a field at all.
  assert.equal(result.rows.some((row) => /page/i.test(row.label)), false);
});

test("a printed stamp and a page number are furniture only while ignored", () => {
  const a = "Beginning balance: $4,210.55\nPrinted: 2026-02-01\nPage 1 of 2\nEnding balance: $4,660.35";
  const b = "Beginning balance: $4,210.55\nPrinted: 2026-02-03\nPage 2 of 2\nEnding balance: $4,660.35";
  assert.equal(compareKeyed(a, b).summary.changed, 0);
  const kept = compareKeyed(a, b, { furniture: false });
  assert.equal(kept.summary.changed, 1);
  assert.equal(kept.rows.find((row) => row.status === "changed").label, "Printed");
});

test("a lease pair reads as prose, and each changed clause is one row", async () => {
  const first = await fixture("lease-v1.txt");
  const second = await fixture("lease-v2.txt");
  assert.equal(compareKeyed(first, second).keyed, false);
  const result = diffLines(first, second);
  assert.equal(result.coarse, false);
  const changed = result.rows.filter((row) => row.status === "changed").map((row) => row.b).join("\n");
  for (const change of ["February 28, 2028", "$1,925.00", "third day", "$100", "thirty (30) days", "One cat"])
    assert.ok(changed.includes(change), `missing ${change}`);
  // A clause nobody touched stays a match, even beside a changed one.
  assert.ok(result.rows.some((row) => row.status === "same" && row.a.startsWith("8. Entry")));
  assert.equal(result.rows.some((row) => row.status === "removed" || row.status === "added"), false);
});

test("an invoice's table rows keep their own labels", async () => {
  const result = compareKeyed(await fixture("invoice-v1.txt"), await fixture("invoice-v2.txt"));
  assert.equal(result.keyed, true);
  const design = result.rows.find((row) => row.label === "Design sprint");
  assert.equal(design.status, "changed");
  assert.equal(design.a, "10 · $150.00 · $1,500.00");
  assert.equal(design.b, "12 · $150.00 · $1,800.00");
  assert.equal(result.rows.find((row) => row.label === "Copy review").status, "same");
  assert.equal(result.rows.find((row) => row.label === "Total due").status, "changed");
  assert.equal(result.rows.find((row) => row.label === "Terms").status, "changed");
});

/* PDFs ------------------------------------------------------------------- */

// A minimal one-page PDF with a Flate content stream, written here so the
// reader is tested on a document no other tool in the repo produced.
const makePdf = (lines) => {
  const content = lines
    .map((line, index) => `BT /F1 12 Tf 72 ${740 - index * 18} Td (${line.replace(/([()\\])/g, "\\$1")}) Tj ET`)
    .join("\n");
  const stream = zlib.deflateSync(Buffer.from(content, "latin1"));
  let out = "%PDF-1.4\n";
  out += "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n";
  out += "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n";
  out += "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>\nendobj\n";
  out += `4 0 obj\n<< /Length ${stream.length} /Filter /FlateDecode >>\nstream\n`;
  out += stream.toString("latin1") + "\nendstream\nendobj\n";
  out += "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n";
  out += "trailer\n<< /Root 1 0 R >>\n%%EOF\n";
  return new Uint8Array(Buffer.from(out, "latin1"));
};

test("a PDF's text is read from its content stream", async () => {
  const parsed = await pdfText(makePdf(["Account: 30-month certificate", "Interest rate: 4.15%", "Term: 30 months"]));
  assert.equal(parsed.pages, 1);
  assert.equal(parsed.encrypted, false);
  assert.match(parsed.text, /Interest rate: 4\.15%/);
  assert.deepEqual(
    parsed.text.split("\n").filter(Boolean),
    ["Account: 30-month certificate", "Interest rate: 4.15%", "Term: 30 months"],
  );
});

test("two PDFs are compared as the documents they are", async () => {
  const before = await pdfText(
    makePdf(["Account: 30-month certificate", "Minimum deposit: $10,000.00", "Interest rate: 4.15%", "Page 1 of 1"]),
  );
  const after = await pdfText(
    makePdf(["Account: 30-month certificate", "Minimum deposit: $10000", "Interest rate: 4.25%", "Page 1 of 1"]),
  );
  const result = compareKeyed(before.text, after.text);
  assert.equal(result.keyed, true);
  assert.deepEqual(result.summary, { same: 2, changed: 1, removed: 0, added: 0, total: 3 });
  assert.equal(result.rows.find((row) => row.label === "Interest rate").status, "changed");
  assert.deepEqual(wordDiff("Interest rate: 4.15%", "Interest rate: 4.25%").b.filter((part) => part.changed).map((part) => part.text), ["4.25%"]);
});

// The repository already carries real PDFs; the W-4 has a text layer.
test("a real PDF is read page by page", async () => {
  const parsed = await pdfText(new Uint8Array(await repoPdf("real-07.pdf")));
  assert.ok(parsed.pages >= 4, `only ${parsed.pages} pages`);
  assert.match(parsed.text, /Employee.s Withholding Certificate/);
  assert.ok(parsed.text.split(/\s+/).filter(Boolean).length > 500);
});

// A scan has no text layer: the tool reports that rather than pretending.
test("a scanned PDF has no text to compare", async () => {
  const parsed = await pdfText(new Uint8Array(await repoPdf("scan-01.pdf")));
  assert.equal(parsed.text.trim(), "");
  assert.equal(parsed.pages, 0);
});

test("PDFs are recognised by name and by header", () => {
  assert.equal(looksPdf("statement.pdf", new Uint8Array()), true);
  assert.equal(looksPdf("statement.bin", new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31])), true);
  assert.equal(looksPdf("notes.txt", new Uint8Array([0x68, 0x69])), false);
  assert.equal(pdfName("file:///Users/dana/My%20Statements/January%20statement.pdf"), "January statement.pdf");
});
