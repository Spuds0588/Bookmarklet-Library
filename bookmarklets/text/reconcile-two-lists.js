/**
 * @name 🧾 Reconcile Two Lists
 * @category text
 * @description Match a statement against a ledger or checklist by amount, date and description, and list what is missing on either side.
 * @tags reconcile, bank, statement, ledger, matching, csv, accounting, compare
 * @traits offline, self-contained, no-cors, private-safe
 * @added 2026-12-06
 * @featured false
 */
(() => {
  const ID = "bl-reconcile-host";

  // Everything above the test export is pure. A reconciliation is a matching
  // problem, not a diff: the same payment is written once in each list, and
  // neither side is the "right" one.

  const clean = (value) => String(value ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  const round = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  const DEFAULTS = { window: 5, tolerance: 0.01, order: "auto", invertB: false, loose: true };
  const options = (overrides) => ({ ...DEFAULTS, ...(overrides ?? {}) });

  // A money cell, not any number: the last group decides how a separator is
  // read, so "1,234.56", "1.234,56" and "(45.00)" all land on the same value.
  const CURRENCY_CODE = /(?:USD|EUR|GBP|CAD|AUD|NZD|CHF|JPY|SEK|NOK|DKK|INR|ZAR|MXN|SGD|HKD|PLN|BRL)$/i;
  const parseAmount = (raw) => {
    let text = clean(raw);
    if (!text) return null;
    let negative = false;
    const suffix = /(?:^|\s)(DR|CR)\.?$/i.exec(text);
    if (suffix) {
      if (suffix[1].toUpperCase() === "DR") negative = true;
      text = text.slice(0, suffix.index).trim();
    }
    if (/^\(.*\)$/.test(text)) {
      negative = !negative;
      text = text.slice(1, -1).trim();
    }
    if (text.startsWith("-")) {
      negative = !negative;
      text = text.slice(1).trim();
    }
    if (text.endsWith("-")) {
      negative = !negative;
      text = text.slice(0, -1).trim();
    }
    text = text.replace(/[$€£¥]/g, "").replace(CURRENCY_CODE, "").replace(/[\s'’]/g, "");
    if (!text || !/\d/.test(text) || /[^\d.,]/.test(text)) return null;
    const pieces = text.split(/[.,]/);
    const hasDot = text.includes(".");
    const hasComma = text.includes(",");
    const tail = pieces[pieces.length - 1];
    const thousands =
      pieces.length > 2
        ? !(hasDot && hasComma) || tail.length !== 2
        : pieces.length === 2 && tail.length === 3 && pieces[0].length <= 3;
    let number;
    if (pieces.length === 1) number = Number(pieces[0]);
    else if (!thousands) {
      const decimals = tail.length <= 2 ? tail : "00";
      const whole = pieces.slice(0, pieces.length === 1 ? 1 : -1).join("") || "0";
      number = Number(`${whole}.${decimals}`);
    } else number = Number(pieces.join(""));
    if (!Number.isFinite(number)) return null;
    return round(negative ? -number : number);
  };

  // A printable cell can be a money value; a bare small integer cannot, because
  // a quantity, a page number and a store number all look like one.
  const amountCell = (raw) => {
    const text = clean(raw);
    if (!text) return null;
    if (!/(?:[$€£¥]|[.,]\d{2}\b|,\d{3}\b|\(\s*\d|\b(?:DR|CR)\b)/i.test(text)) return null;
    return parseAmount(text);
  };

  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const monthOf = (name) => MONTHS[String(name).slice(0, 3).toLowerCase()] ?? 0;

  const NUMERIC_DATE = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/;
  const dateOf = (raw, order) => {
    const text = clean(raw).replace(/(\d)(?:st|nd|rd|th)\b/gi, "$1");
    if (!text) return null;
    let match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(text);
    if (match) return validDate(Number(match[1]), Number(match[2]), Number(match[3]));
    match = NUMERIC_DATE.exec(text);
    if (match) {
      const first = Number(match[1]);
      const second = Number(match[2]);
      let year = Number(match[3]);
      if (year < 100) year += year >= 70 ? 1900 : 2000;
      // With no chosen order the layout is undecidable here; the list decides.
      if (order === "dmy") return validDate(year, second, first);
      if (order === "mdy") return validDate(year, first, second);
      return null;
    }
    match = /^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(text);
    if (match && monthOf(match[1])) return validDate(Number(match[3]), monthOf(match[1]), Number(match[2]));
    match = /^(\d{1,2})[\s/-]+([A-Za-z]{3,9})\.?,?[\s/-]+(\d{2,4})$/.exec(text);
    if (match && monthOf(match[2])) {
      let year = Number(match[3]);
      if (year < 100) year += year >= 70 ? 1900 : 2000;
      return validDate(year, monthOf(match[2]), Number(match[1]));
    }
    return null;
  };

  function validDate(year, month, day) {
    if (!(month >= 1 && month <= 12) || !(day >= 1 && day <= 31)) return null;
    const stamp = new Date(Date.UTC(year, month - 1, day));
    if (stamp.getUTCFullYear() !== year || stamp.getUTCMonth() !== month - 1 || stamp.getUTCDate() !== day) return null;
    return { y: year, mo: month, d: day };
  }

  const serial = (date) => (date ? Math.round(Date.UTC(date.y, date.mo - 1, date.d) / 86400000) : null);

  // "31/01/2026" can only be day-first; "01/31/2026" can only be month-first.
  // When neither appears, the list is read day-first unless the option says.
  const inferOrder = (text) => {
    let dmy = 0;
    let mdy = 0;
    for (const match of String(text ?? "").matchAll(/(?<!\d)(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?!\d)/g)) {
      if (Number(match[1]) > 12) dmy += 1;
      if (Number(match[2]) > 12) mdy += 1;
    }
    if (dmy > mdy) return "dmy";
    if (mdy > dmy) return "mdy";
    return null;
  };

  // When no row settles the order, the reader's own locale decides, because a
  // statement covering only the 1st to the 12th is genuinely ambiguous.
  const localeOrder = () => {
    try {
      return /^en[-_]us/i.test(new Intl.DateTimeFormat().resolvedOptions().locale) ? "mdy" : "dmy";
    } catch {
      return "dmy";
    }
  };

  const HEADERS = {
    date: ["date", "posted", "posting date", "transaction date", "value date", "day"],
    description: ["description", "details", "detail", "memo", "payee", "narrative", "particulars", "transaction"],
    amount: ["amount", "value", "total"],
    debit: ["debit", "withdrawal", "withdrawals", "paid out", "money out", "out"],
    credit: ["credit", "deposit", "deposits", "paid in", "money in", "in"],
    reference: ["reference", "ref", "cheque", "check", "cheque no", "check no", "invoice", "invoice no", "inv"],
  };
  const headerRole = (cell) => {
    const text = clean(cell).toLowerCase().replace(/[^a-z ]/g, "").trim();
    for (const [role, names] of Object.entries(HEADERS)) if (names.includes(text)) return role;
    return null;
  };
  const headerMap = (cells) => {
    const map = {};
    cells.forEach((cell, index) => {
      const role = headerRole(cell);
      if (role && map[role] === undefined) map[role] = index;
    });
    return map.date !== undefined || map.amount !== undefined || map.debit !== undefined ? map : null;
  };

  const SPLIT = /\t+|\s{2,}/;
  const fields = (line, delimiter) => {
    if (!delimiter) return line.split(SPLIT);
    const out = [];
    let value = "";
    let quoted = false;
    for (let index = 0; index < line.length; index += 1) {
      const char = line[index];
      if (quoted) {
        if (char === '"') {
          if (line[index + 1] === '"') {
            value += '"';
            index += 1;
          } else quoted = false;
        } else value += char;
      } else if (char === '"') quoted = true;
      else if (char === delimiter) {
        out.push(value);
        value = "";
      } else value += char;
    }
    out.push(value);
    return out.map((cell) => cell.trim());
  };

  const delimiterOf = (lines) => {
    const count = (delimiter) => lines.filter((line) => line.split(delimiter).length >= 3).length;
    const needed = Math.max(2, Math.round(lines.length * 0.6));
    if (count("\t") >= needed) return "\t";
    if (count(";") >= needed) return ";";
    if (count(",") >= needed) return ",";
    return null;
  };

  // A reference is compared with its punctuation and leading zeroes gone, so
  // INV-0042, INV42 and inv 42 are one key. Banks truncate them, so it is a
  // strong hint rather than a requirement.
  const refKey = (value) =>
    String(value ?? "")
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "")
      .replace(/\d+/g, (digits) => String(Number(digits)));
  // The prefix is part of the key, and the token has to hold a digit, so
  // "PAYROLL" and "PO BOX" are not mistaken for references.
  const refIn = (text) => {
    const match = /\b(?:INV|INVOICE|REF|CHQ|CHECK|CHEQUE|CHK|TXN|TRN)[-.# ]?([A-Z0-9][A-Z0-9/-]*\d[A-Z0-9/-]*)/i.exec(text);
    const hash = /#\s?([A-Z0-9][A-Z0-9/-]*\d[A-Z0-9/-]*)/i.exec(text);
    return match ? refKey(match[0]) : hash ? refKey(hash[0]) : "";
  };

  // A line written with single spaces has no columns to split on, so the date
  // and the money are found by position instead: at the start, and before the
  // running balance.
  const DATE_AT_START =
    /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|[A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4}|\d{1,2}[\s/-]+[A-Za-z]{3,9}\.?,?[\s/-]+\d{2,4})\b/i;
  const MONEY_AT = /(?:[$€£¥]\s*)?\(?-?\d[\d.,'’]*(?:\s?(?:DR|CR))?/gi;

  const TOTAL_LINE = /^(?:total|subtotal|balance|closing|opening|brought forward|carried forward|amount due)\b/i;
  const STOP = new Set([
    "the", "and", "for", "from", "with", "ltd", "llc", "inc", "corp", "pty", "payment", "pmt",
    "purchase", "pos", "debit", "credit", "card", "transfer", "deposit", "withdrawal", "invoice",
  ]);
  const wordsOf = (text) =>
    new Set(
      String(text ?? "")
        .toLowerCase()
        .match(/[\p{L}\p{N}]{3,}/gu)
        ?.filter((word) => !STOP.has(word)) ?? [],
    );
  const similarity = (a, b) => {
    const left = wordsOf(a);
    const right = wordsOf(b);
    if (!left.size && !right.size) return 0;
    let shared = 0;
    for (const word of left) if (right.has(word)) shared += 1;
    return shared / (left.size + right.size - shared);
  };

  const rowOf = (cells, order, index) => {
    let date = null;
    let dateAt = -1;
    const money = [];
    cells.forEach((cell, at) => {
      if (dateAt === -1 && !date) {
        date = dateOf(cell, order);
        if (date) {
          dateAt = at;
          return;
        }
      }
      const value = amountCell(cell);
      if (value !== null) money.push({ at, value });
    });
    if (!money.length) return null;
    const description = cells
      .filter((cell, at) => at !== dateAt && !money.some((entry) => entry.at === at))
      .map(clean)
      .filter(Boolean)
      .join(" ");
    if (!date && (!description || TOTAL_LINE.test(description))) return null;
    // A row with amount and running balance hands over both. The running
    // balance is the last one; the amount is the first non-zero of the rest.
    const usable = money.length > 1 ? money.slice(0, -1) : money;
    const picked = usable.find((entry) => entry.value !== 0) ?? usable[0];
    return { index, date, day: serial(date), description, amount: picked.value, ref: refIn(description) };
  };

  const rowOfLine = (line, order, index) => {
    const text = clean(line);
    if (!text) return null;
    const start = DATE_AT_START.exec(text);
    const date = start ? dateOf(start[1], order) : null;
    const body = start ? text.slice(start[0].length).trim() : text;
    const money = [];
    for (const match of body.matchAll(MONEY_AT)) {
      if (amountCell(match[0]) === null) continue;
      money.push({ at: match.index, value: parseAmount(match[0]) });
    }
    if (!money.length) return null;
    const description = body.slice(0, money[0].at).replace(/[\s·|,;-]+$/, "").trim();
    if (!date && (!description || TOTAL_LINE.test(description))) return null;
    const usable = money.length > 1 ? money.slice(0, -1) : money;
    const picked = usable.find((entry) => entry.value !== 0) ?? usable[0];
    return { index, date, day: serial(date), description, amount: picked.value, ref: refIn(description) };
  };

  const parseList = (text, overrides) => {
    const opts = options(overrides);
    const raw = String(text ?? "").split(/\r?\n/).map((line) => line.replace(/\u00a0/g, " ").replace(/\s+$/, ""));
    const lines = raw.filter((line) => line.trim());
    const order = opts.order === "auto" ? inferOrder(text) ?? localeOrder() : opts.order;
    const delimiter = delimiterOf(lines);
    const rows = [];
    let skipped = 0;
    if (delimiter) {
      const table = lines.map((line) => fields(line, delimiter));
      let map = null;
      let start = 0;
      for (let at = 0; at < Math.min(3, table.length) && !map; at += 1) {
        map = headerMap(table[at]);
        if (map) start = at + 1;
      }
      if (!map) start = 0;
      table.slice(start).forEach((cells, offset) => {
        if (map) {
          const date = map.date !== undefined ? dateOf(cells[map.date], order) : null;
          let amount = map.amount !== undefined ? parseAmount(cells[map.amount]) : null;
          if (amount === null && (map.debit !== undefined || map.credit !== undefined)) {
            const debit = map.debit !== undefined ? parseAmount(cells[map.debit]) ?? 0 : 0;
            const credit = map.credit !== undefined ? parseAmount(cells[map.credit]) ?? 0 : 0;
            // A bank prints money out in the debit column; the signed value is
            // what came in minus what went out.
            if (debit || credit) amount = round(credit - Math.abs(debit));
          }
          if (amount === null) {
            skipped += 1;
            return;
          }
          const description = map.description !== undefined ? clean(cells[map.description]) : "";
          const reference = map.reference !== undefined ? clean(cells[map.reference]) : "";
          rows.push({
            index: offset,
            date,
            day: serial(date),
            description,
            amount,
            ref: refKey(reference) || refIn(description),
          });
          return;
        }
        const row = rowOf(cells, order, offset);
        if (row) rows.push(row);
        else skipped += 1;
      });
    } else {
      lines.forEach((line, index) => {
        const cells = fields(line, null);
        const row = (cells.length > 1 ? rowOf(cells, order, index) : null) ?? rowOfLine(line, order, index);
        if (row) rows.push(row);
        else skipped += 1;
      });
    }
    // Only a numeric date can be ambiguous; an ISO list is never a reason to
    // warn that the day/month order had to be guessed.
    const ambiguous = /(?<!\d)\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}(?!\d)/.test(String(text ?? ""));
    return { rows, order, skipped, delimiter, looseDates: opts.order === "auto" && ambiguous && !inferOrder(text) };
  };

  const RANK = { reference: 0, strong: 1, tolerance: 2, amount: 3 };
  const VIA = {
    reference: "same reference",
    strong: "date and description",
    tolerance: "within tolerance",
    amount: "amount only, check it",
    split: "one line, two entries",
  };

  const compareRows = (a, b, opts) => {
    const delta = round(a.amount - b.amount);
    if (Math.abs(delta) > opts.tolerance + 1e-9) return null;
    const dd = a.day !== null && b.day !== null ? Math.abs(a.day - b.day) : null;
    const sim = similarity(a.description, b.description);
    const sameRef = Boolean(a.ref && b.ref && a.ref === b.ref);
    // A cheque is written days before it clears, so one reference settles the
    // pair however far apart the two dates are. Everything else has a window.
    if (dd !== null && dd > opts.window && !sameRef) return null;
    let kind = null;
    if (sameRef) kind = "reference";
    else if (delta === 0 && sim >= 0.2) kind = "strong";
    else if (delta !== 0 && sim >= 0.2) kind = "tolerance";
    else if (delta === 0 && opts.loose) kind = "amount";
    if (!kind) return null;
    return {
      a,
      b,
      kind,
      delta,
      dd,
      sim,
      check: kind !== "reference" && (sim < 0.2 || delta !== 0 || (dd !== null && dd > 3)),
    };
  };

  const reconcile = (aText, bText, overrides) => {
    const opts = options(overrides);
    const left = parseList(aText, opts);
    const right = parseList(bText, opts);
    const a = left.rows.map((row) => ({ ...row, amount: row.amount }));
    const b = right.rows.map((row) => ({ ...row, amount: opts.invertB ? round(-row.amount) : row.amount }));
    const limit = { rows: 2000 };
    const truncated = a.length > limit.rows || b.length > limit.rows;
    const leftRows = a.slice(0, limit.rows);
    const rightRows = b.slice(0, limit.rows);

    // Every plausible pair is scored once, then taken best-first. Greedy is
    // right for this job: duplicates are real, so a row is used exactly once
    // and the second $64.20 looks for its own partner.
    const candidates = [];
    for (const row of leftRows) {
      for (const other of rightRows) {
        const pair = compareRows(row, other, opts);
        if (pair) candidates.push(pair);
      }
    }
    candidates.sort(
      (x, y) =>
        RANK[x.kind] - RANK[y.kind] ||
        Math.abs(x.delta) - Math.abs(y.delta) ||
        (x.dd ?? 0) - (y.dd ?? 0) ||
        y.sim - x.sim ||
        x.a.index - y.a.index ||
        x.b.index - y.b.index,
    );
    const usedA = new Set();
    const usedB = new Set();
    const matched = [];
    for (const pair of candidates) {
      if (usedA.has(pair.a.index) || usedB.has(pair.b.index)) continue;
      usedA.add(pair.a.index);
      usedB.add(pair.b.index);
      matched.push(pair);
    }

    // One statement line that matches the sum of two entries is the shape a
    // processor fee makes: the charge and its fee arrive separately. The two
    // entries must be on the same side of zero, or a refund would cancel.
    const findSplit = (one, many, oneUsed, manyUsed, side) => {
      for (const row of one) {
        if (oneUsed.has(row.index)) continue;
        const near = many.filter(
          (other) =>
            !manyUsed.has(other.index) &&
            Math.sign(other.amount) === Math.sign(row.amount) &&
            Math.abs(other.amount) < Math.abs(row.amount) &&
            (row.day === null || other.day === null || Math.abs(other.day - row.day) <= opts.window),
        );
        if (near.length < 2) continue;
        const pool = near.slice(0, 120);
        let best = null;
        for (let i = 0; i < pool.length; i += 1) {
          for (let j = i + 1; j < pool.length; j += 1) {
            const sum = round(pool[i].amount + pool[j].amount);
            if (Math.abs(sum - row.amount) > opts.tolerance + 1e-9) continue;
            if (pool[i].ref && pool[j].ref && pool[i].ref === pool[j].ref) continue;
            const sim = (similarity(row.description, pool[i].description) + similarity(row.description, pool[j].description)) / 2;
            const spread = [pool[i].day, pool[j].day]
              .filter((day) => day !== null && row.day !== null)
              .map((day) => Math.abs(day - row.day));
            const dd = spread.length ? Math.max(...spread) : 0;
            const score = sim * 100 - dd * 2;
            if (!best || score > best.score) best = { score, sim, dd, parts: [pool[i], pool[j]] };
          }
        }
        if (!best) continue;
        oneUsed.add(row.index);
        manyUsed.add(best.parts[0].index);
        manyUsed.add(best.parts[1].index);
        matched.push({
          a: side === "a" ? row : best.parts[0],
          b: side === "a" ? best.parts[0] : row,
          kind: "split",
          delta: 0,
          dd: best.dd,
          sim: best.sim,
          check: true,
          split: { total: row.amount, parts: [best.parts[0].amount, best.parts[1].amount] },
        });
      }
    };
    findSplit(leftRows, rightRows, usedA, usedB, "a");
    findSplit(rightRows, leftRows, usedB, usedA, "b");

    const onlyA = leftRows.filter((row) => !usedA.has(row.index));
    const onlyB = rightRows.filter((row) => !usedB.has(row.index));
    const sum = (rows) => round(rows.reduce((total, row) => total + row.amount, 0));
    const totalA = sum(leftRows);
    const totalB = sum(rightRows);
    matched.sort((x, y) => (serial(x.a.date) ?? 0) - (serial(y.a.date) ?? 0));
    return {
      matched,
      onlyA,
      onlyB,
      totalA,
      totalB,
      difference: round(totalA - totalB),
      order: left.order === right.order ? left.order : `${left.order} / ${right.order}`,
      counts: { a: leftRows.length, b: rightRows.length },
      skipped: left.skipped + right.skipped,
      truncated,
      looseDates: left.looseDates || right.looseDates,
    };
  };

  if (globalThis.__BL_TEST__) {
    globalThis.__BL_TEST__.reconcile = {
      parseAmount,
      amountCell,
      dateOf,
      inferOrder,
      parseList,
      similarity,
      refKey,
      refIn,
      reconcile,
    };
    return;
  }

  const money = (value) =>
    new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value ?? 0);
  // ISO on the way out, whatever the list used on the way in: 01/12 next to a
  // month of 12/01 rows reads as January to anyone who wrote the latter.
  const shortDate = (date) =>
    date ? `${date.y}-${String(date.mo).padStart(2, "0")}-${String(date.d).padStart(2, "0")}` : "—";

  document.getElementById(ID)?.remove();
  const previousFocus = document.activeElement;
  const host = document.createElement("div");
  host.id = ID;
  host.style.cssText = "position:fixed;inset:0;z-index:2147483647";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>
    :host{color-scheme:light dark;font:14px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
    *{box-sizing:border-box}
    .scrim{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.52)}
    .panel{width:min(1120px,100%);height:min(800px,calc(100vh - 32px));display:flex;flex-direction:column;background:#fff;color:#111;border:1px solid #111;box-shadow:0 24px 80px rgba(0,0,0,.35)}
    @media(prefers-color-scheme:dark){.panel{background:#111;color:#f5f5f5;border-color:#f5f5f5}.scrim{background:rgba(0,0,0,.72)}}
    header{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:16px 20px 12px;border-bottom:1px solid #bbb}
    @media(prefers-color-scheme:dark){header{border-color:#3a3a3a}}
    .kicker{margin:0 0 4px;font:10px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;opacity:.62}
    h2{margin:0;font-size:20px;line-height:1.2;font-weight:600}
    button{font:inherit}
    .close{width:32px;height:32px;flex:none;border:1px solid #bbb;background:transparent;color:inherit;font-size:20px;line-height:1;cursor:pointer}
    .body{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;padding:12px 20px 0;overflow:hidden}
    .sides{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .side{display:flex;flex-direction:column;gap:6px;min-width:0}
    .side-head{display:flex;align-items:center;gap:8px;min-width:0}
    .tag{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;flex:none;border:1px solid currentColor;font:11px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
    .picked{font:11px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.62;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    textarea{width:100%;height:118px;resize:vertical;border:1px solid #ccc;background:transparent;color:inherit;padding:8px;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
    textarea:focus{outline:1px solid currentColor;outline-offset:-2px}
    @media(prefers-color-scheme:dark){textarea{border-color:#3a3a3a}}
    .side-foot{display:flex;gap:6px}
    .chip{border:1px solid #bbb;background:transparent;color:inherit;padding:4px 8px;font:11px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;cursor:pointer}
    .chip:hover{border-color:currentColor}
    @media(prefers-color-scheme:dark){.chip{border-color:#3a3a3a}}
    .drop{width:100%;border:1px dashed #bbb;background:transparent;color:inherit;padding:6px 8px;font:11px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.03em;text-align:left;cursor:pointer}
    .drop:hover{border-color:currentColor}
    .side.over textarea,.side.over .drop{border-color:currentColor;border-style:dashed}
    .side.over .drop{background:#f2efe9}
    @media(prefers-color-scheme:dark){.drop{border-color:#3a3a3a}.side.over .drop{background:#1b1b1b}}
    .options{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px;font-size:12px}
    .options label{display:inline-flex;align-items:center;gap:6px;cursor:pointer}
    .options input[type=checkbox]{margin:0;accent-color:#111}
    @media(prefers-color-scheme:dark){.options input[type=checkbox]{accent-color:#f5f5f5}}
    .options input[type=number],.options select{border:1px solid #bbb;background:transparent;color:inherit;padding:2px 4px;font:11px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
    @media(prefers-color-scheme:dark){.options input[type=number],.options select{border-color:#3a3a3a}}
    .options input[type=number]{width:56px}
    .status{min-height:17px;margin:0;font-size:12px;opacity:.7}
    .status[data-kind=error]{color:#a11;opacity:1}
    @media(prefers-color-scheme:dark){.status[data-kind=error]{color:#ff8d8d}}
    .result{flex:1;min-height:0;overflow:auto;border-top:1px solid #bbb;padding-top:2px}
    @media(prefers-color-scheme:dark){.result{border-color:#3a3a3a}}
    .strip{display:flex;flex-wrap:wrap;gap:4px 18px;padding:9px 0 3px;font:11px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;position:sticky;top:0;background:#fff;z-index:2}
    @media(prefers-color-scheme:dark){.strip{background:#111}}
    .strip b{font-weight:600}
    h3{margin:14px 0 4px;font:10px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;opacity:.66;display:flex;gap:8px;align-items:center}
    h3 span{opacity:.7;font-weight:400}
    table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px}
    th{text-align:left;font:10px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.1em;text-transform:uppercase;opacity:.55;padding:4px 8px 4px 0;border-bottom:1px solid #ddd;white-space:nowrap}
    @media(prefers-color-scheme:dark){th{border-color:#333}}
    td{padding:6px 14px 6px 0;border-bottom:1px solid #eee;vertical-align:top;overflow-wrap:anywhere}
    @media(prefers-color-scheme:dark){td{border-color:#262626}}
    .date{font:11px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:nowrap;opacity:.7}
    .num{font:12px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:nowrap;text-align:right}
    .line{display:flex;align-items:baseline;gap:8px}
    .line .desc{flex:1;min-width:0}
    .line .num{margin-left:auto}
    .desc{font-weight:500}
    .note{font:10px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.55}
    tr[data-check=true] .note{opacity:1}
    tr[data-check=true] td:first-child{box-shadow:inset 2px 0 0 #b8860b}
    .only td{background:#faf7f1}
    @media(prefers-color-scheme:dark){.only td{background:#1a1a1a}}
    .empty{opacity:.4}
    .hint{padding:18px 2px;font-size:13px;opacity:.6}
    footer{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 20px 14px;border-top:1px solid #bbb}
    @media(prefers-color-scheme:dark){footer{border-color:#3a3a3a}}
    .meta{margin:0;font:11px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.62}
    .actions{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
    .btn{border:1px solid #bbb;background:transparent;color:inherit;padding:8px 14px;font-size:12px;font-weight:600;cursor:pointer}
    .btn:hover{border-color:currentColor}
    .btn:disabled{opacity:.4;cursor:default}
    .primary{background:#111;border-color:#111;color:#fff}
    @media(prefers-color-scheme:dark){.primary{background:#f5f5f5;border-color:#f5f5f5;color:#111}}
    @media(max-width:760px){.scrim{padding:8px}.panel{height:calc(100vh - 16px)}.sides{grid-template-columns:1fr}.body,header,footer{padding-left:12px;padding-right:12px}textarea{height:64px}}
  </style>
  <div class="scrim">
    <section class="panel" role="dialog" aria-modal="true" aria-labelledby="bl-reconcile-title">
      <header>
        <div><p class="kicker">Two records, one period</p><h2 id="bl-reconcile-title">Reconcile Two Lists</h2></div>
        <button class="close" type="button" aria-label="Close">×</button>
      </header>
      <div class="body">
        <div class="sides">
          <div class="side" data-side="a">
            <div class="side-head"><span class="tag">A</span><span class="picked" data-name="a">Statement · nothing loaded</span></div>
            <textarea data-input="a" spellcheck="false" aria-label="Statement" placeholder="Paste the statement, or drop its CSV export"></textarea>
            <div class="side-foot">
              <button class="chip" type="button" data-page="a">Use this page</button>
              <button class="chip" type="button" data-file="a">Choose a file…</button>
              <input type="file" data-picker="a" accept=".csv,.tsv,.txt,text/plain,text/csv" hidden>
            </div>
            <button class="drop" type="button" data-drop="a">Drop a CSV or text file here</button>
          </div>
          <div class="side" data-side="b">
            <div class="side-head"><span class="tag">B</span><span class="picked" data-name="b">Books · nothing loaded</span></div>
            <textarea data-input="b" spellcheck="false" aria-label="Ledger" placeholder="Paste the ledger or checklist to match against"></textarea>
            <div class="side-foot">
              <button class="chip" type="button" data-file="b">Choose a file…</button>
              <input type="file" data-picker="b" accept=".csv,.tsv,.txt,text/plain,text/csv" hidden>
            </div>
            <button class="drop" type="button" data-drop="b">Drop a CSV or text file here</button>
          </div>
        </div>
        <div class="options" role="group" aria-label="Matching rules">
          <label>Dates within <input type="number" min="0" max="60" step="1" value="5" data-window> days</label>
          <label>Amounts within <input type="number" min="0" max="100" step="0.01" value="0.01" data-tolerance></label>
          <label>Dates read as <select data-order><option value="auto">Auto</option><option value="dmy">day / month</option><option value="mdy">month / day</option></select></label>
          <label><input type="checkbox" data-invert> B is the opposite sign</label>
          <label><input type="checkbox" data-loose checked> Match on amount alone</label>
        </div>
        <p class="status" data-status role="status" aria-live="polite">Both lists stay in this tab. A CSV, a tab-separated export and pasted statement text all read in place.</p>
        <div class="result"><p class="hint">The matches and the leftovers appear here once both sides have rows. A PDF is read by 🔍 Compare Two Documents; paste its text here.</p></div>
      </div>
      <footer>
        <p class="meta">A row is used once, so two identical amounts find two partners. Amount, then date, then description.</p>
        <div class="actions">
          <button class="btn" type="button" data-copy disabled>Copy CSV</button>
          <button class="btn" type="button" data-save disabled>Download CSV</button>
          <button class="btn primary" type="button" data-run>Reconcile</button>
        </div>
      </footer>
    </section>
  </div>`;

  const inputA = root.querySelector('[data-input="a"]');
  const inputB = root.querySelector('[data-input="b"]');
  const pickers = { a: root.querySelector('[data-picker="a"]'), b: root.querySelector('[data-picker="b"]') };
  const names = { a: root.querySelector('[data-name="a"]'), b: root.querySelector('[data-name="b"]') };
  const status = root.querySelector("[data-status]");
  const resultBox = root.querySelector(".result");
  const copyButton = root.querySelector("[data-copy]");
  const saveButton = root.querySelector("[data-save]");
  let latest = null;
  let hasRun = false;

  const say = (message, kind) => {
    status.textContent = message;
    status.dataset.kind = kind ?? "";
  };
  const readOptions = () => ({
    window: Math.max(0, Math.min(60, Number(root.querySelector("[data-window]").value) || 0)),
    tolerance: Math.max(0, Math.min(100, Number(root.querySelector("[data-tolerance]").value) || 0)),
    order: root.querySelector("[data-order]").value,
    invertB: root.querySelector("[data-invert]").checked,
    loose: root.querySelector("[data-loose]").checked,
  });

  const cell = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const note = (pair) => {
    const bits = [VIA[pair.kind] ?? pair.kind];
    if (pair.dd) bits.push(`${pair.dd} day${pair.dd === 1 ? "" : "s"} apart`);
    if (pair.delta) bits.push(`${pair.delta > 0 ? "+" : ""}${money(pair.delta)}`);
    if (pair.split)
      bits.push(
        `${money(Math.abs(pair.split.total))} = ${money(Math.abs(pair.split.parts[0]))} + ${money(Math.abs(pair.split.parts[1]))}`,
      );
    return bits.join(" · ");
  };
  const heading = (title, count) => {
    const head = document.createElement("h3");
    head.textContent = title;
    head.appendChild(cell("span", "", String(count)));
    return head;
  };
  const describeRow = (row) => {
    const wrap = document.createElement("div");
    wrap.className = "line";
    wrap.append(cell("span", "date", shortDate(row.date)), cell("span", "desc", row.description || "(no description)"));
    return wrap;
  };
  const stack = (row) => {
    const wrap = describeRow(row);
    wrap.appendChild(cell("span", "num", money(row.amount)));
    return wrap;
  };

  const render = (payload) => {
    latest = payload;
    const strip = document.createElement("div");
    strip.className = "strip";
    for (const [label, value] of [
      ["matched", payload.matched.length],
      ["only in A", payload.onlyA.length],
      ["only in B", payload.onlyB.length],
      ["A total", money(payload.totalA)],
      ["B total", money(payload.totalB)],
      ["difference", money(payload.difference)],
    ]) {
      const item = document.createElement("span");
      item.append(`${label} `);
      item.appendChild(cell("b", "", String(value)));
      strip.appendChild(item);
    }

    const matchedBlock = document.createElement("div");
    matchedBlock.appendChild(heading("Matched", payload.matched.length));
    if (payload.matched.length) {
      const table = document.createElement("table");
      const head = table.createTHead().insertRow();
      for (const label of ["A · statement", "B · books", "Why it matched"]) head.appendChild(cell("th", "", label));
      const body = table.createTBody();
      for (const pair of payload.matched) {
        const tr = body.insertRow();
        tr.dataset.check = String(Boolean(pair.check));
        const left = cell("td", "");
        left.appendChild(stack(pair.a));
        const right = cell("td", "");
        right.appendChild(stack(pair.b));
        tr.append(left, right, cell("td", "note", note(pair)));
        body.appendChild(tr);
      }
      matchedBlock.appendChild(table);
    } else matchedBlock.appendChild(cell("p", "hint", "Nothing here."));

    const oneSided = (title, rows, label) => {
      const block = document.createElement("div");
      block.appendChild(heading(title, rows.length));
      if (!rows.length) {
        block.appendChild(cell("p", "hint", "Nothing here."));
        return block;
      }
      const table = document.createElement("table");
      const head = table.createTHead().insertRow();
      head.append(cell("th", "", label), cell("th", "", "Amount"), cell("th", "", ""));
      const body = table.createTBody();
      for (const row of rows) {
        const tr = body.insertRow();
        tr.className = "only";
        const first = cell("td", "");
        first.appendChild(describeRow(row));
        tr.append(first, cell("td", "num", money(row.amount)), cell("td", "note", "not on the other side"));
        body.appendChild(tr);
      }
      block.appendChild(table);
      return block;
    };

    resultBox.replaceChildren(
      strip,
      matchedBlock,
      oneSided("Only in A · statement", payload.onlyA, "A · statement"),
      oneSided("Only in B · books", payload.onlyB, "B · books"),
    );
    copyButton.disabled = false;
    saveButton.disabled = false;
  };

  const run = () => {
    const aText = inputA.value;
    const bText = inputB.value;
    if (!aText.trim() || !bText.trim()) {
      say(
        aText.trim() ? "Add the ledger or checklist to B." : bText.trim() ? "Add the statement to A." : "Add a list to each side first.",
        "error",
      );
      return;
    }
    const opts = readOptions();
    const payload = reconcile(aText, bText, opts);
    hasRun = true;
    if (!payload.counts.a || !payload.counts.b) {
      say(
        [payload.counts.a ? "B" : "A", "has no rows with an amount in it. A CSV with a header, or pasted statement lines, both work."].join(" "),
        "error",
      );
      return;
    }
    render(payload);
    const bits = [
      `${payload.matched.length} matched`,
      `${payload.onlyA.length} only in A`,
      `${payload.onlyB.length} only in B`,
      `difference ${money(payload.difference)}`,
    ];
    const notes = [];
    if (payload.matched.some((pair) => pair.check)) notes.push("amber rows need a look");
    if (payload.skipped) notes.push(`${payload.skipped} line${payload.skipped === 1 ? "" : "s"} had no amount and were skipped`);
    if (payload.looseDates) notes.push("no date settled the day/month order, so it was read day-first");
    if (payload.truncated) notes.push("only the first 2,000 rows of each side were used");
    say(`${bits.join(" · ")}${notes.length ? ` · ${notes.join(" · ")}` : ""}`);
  };

  const nameOf = (side) => {
    const value = (side === "a" ? inputA : inputB).value;
    const rows = value ? parseList(value, readOptions()).rows.length : 0;
    names[side].textContent = rows ? `${rows} row${rows === 1 ? "" : "s"}` : side === "a" ? "Statement · nothing loaded" : "Books · nothing loaded";
  };
  const fill = (side, text, name, note) => {
    (side === "a" ? inputA : inputB).value = text;
    names[side].textContent = name;
    say(note);
  };

  const load = async (file, side) => {
    if (!file) return;
    let bytes;
    try {
      bytes = new Uint8Array(await file.arrayBuffer());
    } catch {
      say(`Could not read ${file.name}.`, "error");
      return;
    }
    if (/\.pdf$/i.test(file.name) || String.fromCharCode(...bytes.subarray(0, 5)) === "%PDF-") {
      say(`${file.name} is a PDF. Open it with 🔍 Compare Two Documents, which reads PDF text, then paste that text here.`, "error");
      return;
    }
    if (bytes.subarray(0, 1024).some((byte) => byte === 0)) {
      say(`${file.name} is a binary file, not a CSV or text export.`, "error");
      return;
    }
    const text = new TextDecoder().decode(bytes).replace(/^\ufeff/, "");
    if (!text.trim()) {
      say(`${file.name} is empty.`, "error");
      return;
    }
    fill(side, text, file.name, `${file.name} loaded into ${side.toUpperCase()}.`);
  };

  const runDrop = (event, side) => {
    event.preventDefault();
    const transfer = event.dataTransfer;
    const file = transfer?.files?.[0] ?? [...(transfer?.items ?? [])].find((item) => item.kind === "file")?.getAsFile();
    if (file) load(file, side);
    else if (transfer && [...transfer.types].some((type) => /url|string/i.test(type)))
      say("That drop carried a link, not the file. Save the export, then drop the file itself.", "error");
  };

  for (const side of ["a", "b"]) {
    const input = side === "a" ? inputA : inputB;
    const zone = root.querySelector(`[data-side="${side}"]`);
    let depth = 0;
    input.addEventListener("input", () => nameOf(side));
    root.querySelector(`[data-file="${side}"]`).addEventListener("click", () => pickers[side].click());
    root.querySelector(`[data-drop="${side}"]`).addEventListener("click", () => pickers[side].click());
    pickers[side].addEventListener("change", () => {
      load(pickers[side].files?.[0], side);
      pickers[side].value = "";
    });
    zone.addEventListener("dragenter", (event) => {
      event.preventDefault();
      depth += 1;
      zone.classList.add("over");
    });
    zone.addEventListener("dragover", (event) => event.preventDefault());
    zone.addEventListener("dragleave", () => {
      depth -= 1;
      if (depth > 0) return;
      depth = 0;
      zone.classList.remove("over");
    });
    zone.addEventListener("drop", (event) => {
      depth = 0;
      zone.classList.remove("over");
      runDrop(event, side);
    });
  }

  root.querySelector('[data-page="a"]').addEventListener("click", () => {
    host.style.display = "none";
    const text = document.body.innerText;
    host.style.display = "";
    inputA.value = text;
    names.a.textContent = `This page · ${location.hostname || "page"}`;
    say("The page's visible text is in A. Add the ledger or checklist to B.");
    inputA.focus();
  });

  const csv = () => {
    const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const lines = [["status", "a_date", "a_description", "a_amount", "b_date", "b_description", "b_amount", "why"].join(",")];
    const date = (row) => (row?.date ? `${row.date.y}-${String(row.date.mo).padStart(2, "0")}-${String(row.date.d).padStart(2, "0")}` : "");
    for (const pair of latest?.matched ?? []) {
      const row = [pair.kind === "split" ? "split" : pair.check ? "check" : "matched", date(pair.a), pair.a.description, pair.a.amount, date(pair.b), pair.b.description, pair.b.amount, note(pair)];
      lines.push(row.map(quote).join(","));
    }
    for (const row of latest?.onlyA ?? []) lines.push(["only_a", date(row), row.description, row.amount, "", "", "", "not in B"].map(quote).join(","));
    for (const row of latest?.onlyB ?? []) lines.push(["only_b", "", "", "", date(row), row.description, row.amount, "not in A"].map(quote).join(","));
    return `${lines.join("\r\n")}\r\n`;
  };

  root.querySelector("[data-run]").addEventListener("click", run);
  root.querySelectorAll("[data-window],[data-tolerance],[data-order],[data-invert],[data-loose]").forEach((control) =>
    control.addEventListener("change", () => hasRun && run()),
  );
  copyButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(csv());
      copyButton.textContent = "Copied";
      setTimeout(() => (copyButton.textContent = "Copy CSV"), 1400);
    } catch {
      copyButton.textContent = "Copy failed";
    }
  });
  saveButton.addEventListener("click", () => {
    const blob = new Blob([csv()], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `reconciliation-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  });

  const close = () => {
    document.removeEventListener("keydown", onKey, true);
    host.remove();
    previousFocus?.focus?.();
  };
  const onKey = (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };
  root.querySelector(".close").addEventListener("click", close);
  root.querySelector(".scrim").addEventListener("click", (event) => {
    if (event.target === root.querySelector(".scrim")) close();
  });
  document.addEventListener("keydown", onKey, true);
  (document.body || document.documentElement).appendChild(host);
  inputA.focus();
})();
