import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = await readFile(path.join(root, "bookmarklets", "files", "table-to-excel.js"), "utf8");
globalThis.__BL_TEST__ = {};
new Function(source)();
const BL = globalThis.__BL_TEST__.BL;
delete globalThis.__BL_TEST__;

test("an identifier stays text and a plain number stays a number", () => {
  const cases = [
    ["007", "007"],
    ["00123456", "00123456"],
    ["1234567890123456", "1234567890123456"],
    ["1-2", "1-2"],
    ["12/06/2026", "12/06/2026"],
    ["N/A", "N/A"],
    ["+1 (503) 555-0114", "+1 (503) 555-0114"],
    ["$1,200.00", "$1,200.00"],
    ["42", 42],
    ["-7", -7],
    ["0.5", 0.5],
    ["1200.50", 1200.5],
    ["", ""],
  ];
  for (const [input, expected] of cases) {
    assert.equal(BL.tableCell(input), expected, `${JSON.stringify(input)} should become ${JSON.stringify(expected)}`);
  }
});

test("a fifteen digit number is still a number and a sixteen digit one is not", () => {
  assert.equal(BL.tableCell("123456789012345"), 123456789012345);
  assert.equal(BL.tableCell("1234567890123456"), "1234567890123456");
});

test("rows keep every cell exactly as the table showed it", () => {
  const rows = BL.tableRows([["Region", "Code", "Amount"], ["North", "007", "1,250.00"]]);
  assert.deepEqual(rows, [["Region", "Code", "Amount"], ["North", "007", "1,250.00"]]);
});

test("the preview stops at the row limit and says how many are left", () => {
  const grid = [["A"], ["1"], ["2"], ["3"], ["4"], ["5"], ["6"], ["7"]];
  const preview = BL.tableView(grid, 3);
  assert.match(preview, /^A\n1\n2\n/);
  assert.match(preview, /… 5 more rows$/);
});

test("the workbook reads back with the identifier intact", async () => {
  const grid = [["Account", "Amount", "Date"], ["00123456", "1250", "12/06/2026"], ["1234567890123456789", "0.5", "1-2"]];
  const blob = await BL.writeXlsx([{ name: "Table", rows: BL.tableRows(grid) }]);
  const file = new File([await blob.arrayBuffer()], "table.xlsx");
  const [sheet] = await BL.parseXlsx(file);
  assert.equal(sheet.name, "Table");
  assert.deepEqual(sheet.rows[0], ["Account", "Amount", "Date"]);
  assert.equal(sheet.rows[1][0], "00123456");
  assert.equal(sheet.rows[1][1], "1250");
  assert.equal(sheet.rows[1][2], "12/06/2026");
  assert.equal(sheet.rows[2][0], "1234567890123456789");
  assert.equal(sheet.rows[2][2], "1-2");
});
