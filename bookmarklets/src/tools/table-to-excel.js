/**
 * @name 📗 Table to Excel
 * @category files
 * @description Pick a table on the page and save it as .xlsx with codes, dates and long numbers kept as text.
 * @tags table, excel, xlsx, spreadsheet, export, numbers, leading zeros
 * @traits offline, self-contained, no-cors, private-safe
 * @added 2026-12-03
 * @featured false
 */
// @parts ui,zip,xml,spreadsheet
const TABLE_ID = "bl-table-excel";

const cleanCell = (value) => String(value ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
const isHiddenCell = (element) => {
  if (element.hidden || element.getAttribute("aria-hidden") === "true") return true;
  const style = getComputedStyle(element);
  return style.display === "none" || style.visibility === "hidden";
};

// Read a table into a rectangular grid. Spans are expanded so a covered cell
// does not shift every later value one column left.
BL.tableGrid = (table) => {
  const grid = [];
  const occupied = new Set();
  for (const row of table.rows) {
    if (row.closest("table") !== table) continue;
    const values = [];
    let column = 0;
    for (const cell of row.cells) {
      if (cell.closest("table") !== table || isHiddenCell(cell)) continue;
      while (occupied.has(`${grid.length}:${column}`)) column++;
      const colspan = Math.max(1, Math.min(20, cell.colSpan || 1));
      const rowspan = Math.max(1, Math.min(100, cell.rowSpan || 1));
      const value = cleanCell(cell.innerText);
      for (let y = 0; y < rowspan; y++) {
        for (let x = 0; x < colspan; x++) {
          occupied.add(`${grid.length + y}:${column + x}`);
          if (x === 0) values[column] = value;
          else values[column + x] = "";
        }
      }
      column += colspan;
    }
    if (values.some((value) => value !== "")) grid.push(values);
  }
  const width = Math.max(0, ...grid.map((row) => row.length));
  for (const row of grid) while (row.length < width) row.push("");
  return grid;
};

// A cell becomes a number only when nothing about it could be an identifier:
// no leading zero, no padding, and inside Excel's 15 significant digits. Every
// other value stays text, which is the whole point of the tool.
BL.tableCell = (value) => {
  const text = String(value ?? "");
  const trimmed = text.trim();
  if (!/^-?(0|[1-9]\d*)(\.\d+)?$/.test(trimmed)) return text;
  const digits = trimmed.replace(/[-.]/g, "").replace(/^0+/, "");
  if (digits.length > 15) return text;
  const number = Number(trimmed);
  return Number.isFinite(number) ? number : text;
};

BL.tableRows = (grid, textual = false) =>
  grid.map((row) => row.map((cell) => (textual ? String(cell ?? "") : BL.tableCell(cell))));

BL.tableView = (grid, limit = 6) => {
  const rows = grid.slice(0, limit);
  const width = grid[0]?.length ?? 0;
  const line = (row) => row.map((cell) => String(cell ?? "").replace(/\t/g, " ")).join("\t");
  const shown = rows.map(line);
  if (grid.length > limit) shown.push(`… ${grid.length - limit} more row${grid.length - limit === 1 ? "" : "s"}`);
  return shown.join("\n").slice(0, 1400);
};

BL.saveBlob = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.style.display = "none";
  (document.body || document.documentElement).appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
};

if (!globalThis.__BL_TEST__) {
  document.getElementById(TABLE_ID)?.remove();
  let host = null;
  let banner = null;
  let outline = null;
  let ui = null;

  const restore = () => {
    if (outline) {
      outline.style.outline = outline.dataset.blExcelOutline ?? "";
      outline.style.outlineOffset = outline.dataset.blExcelOffset ?? "";
      delete outline.dataset.blExcelOutline;
      delete outline.dataset.blExcelOffset;
      outline = null;
    }
    document.removeEventListener("mousemove", onMove, true);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("keydown", onKey, true);
    banner?.remove();
    banner = null;
  };

  const close = () => {
    restore();
    try { ui?.(); } catch {}
    ui = null;
    host?.remove();
    host = null;
  };

  const onKey = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  };

  const onMove = (event) => {
    const table = event.target?.closest?.("table");
    if (!table || table === outline) return;
    if (outline) {
      outline.style.outline = outline.dataset.blExcelOutline ?? "";
      outline.style.outlineOffset = outline.dataset.blExcelOffset ?? "";
    }
    outline = table;
    outline.dataset.blExcelOutline = table.style.outline;
    outline.dataset.blExcelOffset = table.style.outlineOffset;
    table.style.outline = "2px solid #111";
    table.style.outlineOffset = "4px";
  };

  const onClick = (event) => {
    const table = event.target?.closest?.("table");
    if (!table) return;
    event.preventDefault();
    event.stopPropagation();
    const grid = BL.tableGrid(table);
    const index = [...document.querySelectorAll("table")].indexOf(table) + 1;
    restore();
    if (!grid.length) {
      alert("That table has no readable rows.");
      return;
    }
    showPanel(grid, index);
  };

  function showPanel(grid, index) {
    const name = `${BL.safeName(document.title, "table")}.xlsx`;
    const modal = document.createElement("div");
    modal.id = TABLE_ID;
    modal.style.cssText = "position:fixed;inset:0;z-index:2147483647";
    const root = modal.attachShadow({ mode: "open" });
    root.innerHTML = `<style>
      :host{color-scheme:light dark;font:14px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
      *{box-sizing:border-box}
      .scrim{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:22px;background:rgba(0,0,0,.52)}
      .panel{width:min(640px,100%);max-height:min(780px,calc(100vh - 44px));display:flex;flex-direction:column;background:#fff;color:#111;border:1px solid #111;box-shadow:0 24px 80px rgba(0,0,0,.35)}
      @media(prefers-color-scheme:dark){.panel{background:#111;color:#f5f5f5;border-color:#f5f5f5}.scrim{background:rgba(0,0,0,.72)}}
      header{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:18px 20px 14px;border-bottom:1px solid #bbb}
      @media(prefers-color-scheme:dark){header{border-color:#3a3a3a}}
      .kicker{margin:0 0 4px;font:10px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;opacity:.62}
      h2{margin:0;font-size:20px;line-height:1.2;font-weight:600}
      button{font:inherit}
      .close{width:32px;height:32px;flex:none;border:1px solid #bbb;background:transparent;color:inherit;font-size:20px;line-height:1;cursor:pointer}
      .body{padding:16px 20px 8px;overflow:auto;display:flex;flex-direction:column;gap:12px}
      .meta{font:11px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.62}
      pre{margin:0;padding:10px;max-height:240px;overflow:auto;background:#f4f4f4;border:1px solid #d5d5d5;font:11px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre;color:#111}
      @media(prefers-color-scheme:dark){pre{background:#1b1b1b;border-color:#3a3a3a;color:#f5f5f5}}
      .note{margin:0;font-size:11px;line-height:1.5;opacity:.66}
      .status{min-height:17px;font-size:12px;opacity:.68}.status[data-kind=ok]{color:#086b3a;opacity:1}.status[data-kind=error]{color:#a11;opacity:1}
      @media(prefers-color-scheme:dark){.status[data-kind=ok]{color:#7ee2a8}.status[data-kind=error]{color:#ff8d8d}}
      footer{padding:12px 20px 18px;border-top:1px solid #bbb;display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}
      @media(prefers-color-scheme:dark){footer{border-color:#3a3a3a}}
      .btn{border:1px solid #bbb;background:transparent;color:inherit;padding:8px 12px;font-size:12px;font-weight:600;cursor:pointer}
      .btn:hover:not(:disabled){border-color:currentColor}.btn:disabled{opacity:.4;cursor:not-allowed}
      .primary{background:#111;border-color:#111;color:#fff}
      @media(prefers-color-scheme:dark){.primary{background:#f5f5f5;border-color:#f5f5f5;color:#111}}
      @media(max-width:560px){.scrim{padding:10px}.panel{max-height:calc(100vh - 20px)}header,.body,footer{padding-left:14px;padding-right:14px}}
    </style>
    <div class="scrim">
      <section class="panel" role="dialog" aria-modal="true" aria-labelledby="bl-excel-title">
        <header><div><p class="kicker">Table ${index} · ${grid.length} row${grid.length === 1 ? "" : "s"}</p><h2 id="bl-excel-title">Table to Excel</h2></div><button class="close" type="button" aria-label="Close">×</button></header>
        <div class="body">
          <p class="meta">${grid[0]?.length ?? 0} column${(grid[0]?.length ?? 0) === 1 ? "" : "s"} · saving as ${BL.escapeHtml(name)}</p>
          <pre>${BL.escapeHtml(BL.tableView(grid))}</pre>
          <p class="note">Codes, dates and numbers over 15 digits are written as text, so <code>007</code> stays <code>007</code> and an account number keeps its last digits. Plain amounts and counts stay numbers.</p>
          <p class="status" role="status" aria-live="polite">Save the workbook, then open it in Excel, Numbers or Sheets.</p>
        </div>
        <footer>
          <button class="btn" type="button" data-close>Close</button>
          <button class="btn primary" type="button" data-save>Save .xlsx</button>
        </footer>
      </section>
    </div>`;

    const status = root.querySelector(".status");
    const save = root.querySelector("[data-save]");
    const shutdown = () => {
      document.removeEventListener("keydown", onKey, true);
      root.removeEventListener("keydown", localKey);
    };
    const localKey = (event) => {
      if (event.key === "Escape") close();
    };
    root.querySelector(".close").addEventListener("click", close);
    root.querySelector("[data-close]").addEventListener("click", close);
    root.querySelector(".scrim").addEventListener("click", (event) => {
      if (event.target === root.querySelector(".scrim")) close();
    });
    save.addEventListener("click", async () => {
      save.disabled = true;
      status.textContent = "Writing the workbook…";
      status.dataset.kind = "";
      try {
        const blob = await BL.writeXlsx([{ name: BL.baseName(name), rows: BL.tableRows(grid) }]);
        BL.saveBlob(blob, name);
        status.textContent = `Saved ${name}.`;
        status.dataset.kind = "ok";
      } catch (error) {
        status.textContent = `Could not write the workbook: ${error.message}`;
        status.dataset.kind = "error";
      } finally {
        save.disabled = false;
      }
    });
    root.addEventListener("keydown", localKey);
    document.addEventListener("keydown", onKey, true);
    (document.body || document.documentElement).appendChild(modal);
    host = modal;
    ui = shutdown;
    save.focus();
  }

  banner = document.createElement("div");
  banner.textContent = "Table to Excel — click a table";
  banner.style.cssText =
    "position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:2147483647;background:#111;color:#fff;padding:8px 12px;font:12px/1.3 ui-monospace,Menlo,Consolas,monospace;pointer-events:none;box-shadow:0 8px 24px rgba(0,0,0,.25)";
  (document.body || document.documentElement).appendChild(banner);
  document.addEventListener("mousemove", onMove, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKey, true);
}
