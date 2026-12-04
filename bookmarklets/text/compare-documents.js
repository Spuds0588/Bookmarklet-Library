/**
 * @name 🔍 Compare Two Documents
 * @category text
 * @description Put two versions of the same document side by side and list the values that differ, with the changed words marked.
 * @tags diff, compare, documents, contract, statement, reconcile, text
 * @traits offline, self-contained, no-cors, private-safe
 * @added 2026-12-04
 * @featured false
 */
(() => {
  const ID = "bl-compare-host";

  // Everything above the test export is pure: the comparison runs the same in
  // Node and in the page, and only the panel below touches the DOM.
  const clean = (value) => String(value ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  const DEFAULTS = { space: true, case: true, furniture: true, money: true };
  const options = (overrides) => ({ ...DEFAULTS, ...(overrides ?? {}) });

  // "$10,000.00", "10000 USD" and "€ 1,234.50" are one amount written three
  // ways. The mark keeps a currency token from colliding with plain digits.
  const CURRENCY =
    /(?:[$€£¥]|\b(?:USD|EUR|GBP|CAD|AUD|NZD|CHF|JPY|SEK|NOK|DKK|INR|ZAR|MXN|SGD|HKD)\b)\s*(\d[\d,]*(?:\.\d+)?)|(\d[\d,]*(?:\.\d+)?)\s*(?:[$€£¥]|\b(?:USD|EUR|GBP|CAD|AUD|NZD|CHF|JPY|SEK|NOK|DKK|INR|ZAR|MXN|SGD|HKD)\b)/gi;
  const amount = (digits) => {
    const value = Number(String(digits).replace(/,/g, ""));
    return Number.isFinite(value) ? String(value) : digits;
  };
  const money = (text) => String(text ?? "").replace(CURRENCY, (match, before, after) => `¤${amount(before ?? after)}`);

  const normalise = (value, overrides) => {
    const opts = options(overrides);
    let out = String(value ?? "").replace(/\u00a0/g, " ");
    if (opts.space) out = out.replace(/\s+/g, " ").trim();
    if (opts.money) out = money(out);
    if (opts.case) out = out.toLowerCase();
    return out.trim();
  };

  // Furniture is what changes between two copies of one document: the page
  // number, the print stamp, the date the export was run.
  const FURNITURE = [
    /^page\s+\d+(?:\s*(?:of|\/)\s*\d+)?$/i,
    /^(?:-{1,2}|—|–)\s*\d{1,3}\s*(?:-{1,2}|—|–)$/,
    /^\[\s*\d{1,3}\s*\]$/,
    /^\d{1,2}\s*\/\s*\d{1,2}\s*\/\s*\d{2,4}$/,
    /^\d{4}-\d{2}-\d{2}(?:[t ]\d{2}:\d{2}(?::\d{2})?)?$/,
    /^(?:printed|generated|exported|retrieved|downloaded|report date|statement date|as of)\b/i,
    /^(?:confidential|draft|internal use only|for internal use only)$/i,
  ];
  const isFurniture = (line, bareNumbers) =>
    FURNITURE.some((pattern) => pattern.test(line)) || Boolean(bareNumbers && /^\d{1,3}$/.test(line));

  const linesOf = (text, overrides) => {
    const opts = options(overrides);
    const raw = String(text ?? "").split(/\r?\n/);
    // A bare number is a page number only in a document long enough to be paginated.
    const bareNumbers = raw.length >= 12;
    return raw
      .map((line) => line.replace(/\u00a0/g, " ").replace(/[ \t]+$/, "").trim())
      .filter((line) => line && (!opts.furniture || !isFurniture(line, bareNumbers)));
  };

  // A document reads as fields when most of its lines are "label: value" or a
  // table row. Those are the lines where a change has a name, so they are the
  // ones worth comparing one label at a time.
  const CELL = /\t+|\s+\|\s+/;
  const parseKeyed = (text, overrides) => {
    const lines = linesOf(text, overrides);
    const pairs = [];
    for (const line of lines) {
      const cells = line.split(CELL).map(clean).filter(Boolean);
      if (cells.length >= 2) {
        pairs.push({ label: cells[0], value: cells.slice(1).join(" · ") });
        continue;
      }
      const colon = line.match(/^(.{2,40}?)\s*[:：=]\s*(\S.*)$/);
      // "https://…" is not a label, and a URL-only line has no field in it.
      if (colon && /\p{L}/u.test(colon[1]) && !/^\/\//.test(colon[2]) && !/^(?:https?|ftp)$/i.test(clean(colon[1]))) {
        pairs.push({ label: clean(colon[1]), value: clean(colon[2]) });
        continue;
      }
      const spaced = line.match(/^(.{2,40}?)\s{2,}(\S.*)$/);
      if (spaced && /\p{L}/u.test(spaced[1]) && !/[@:：=]/.test(spaced[1])) {
        pairs.push({ label: clean(spaced[1]), value: clean(spaced[2]) });
      }
    }
    return { pairs, keyed: pairs.length >= 2 && pairs.length / Math.max(1, lines.length) >= 0.6 };
  };

  // Labels are compared without their punctuation or spacing, so "Interest
  // rate", "interest-rate" and "Interest  Rate" are the same field. A repeated
  // label keeps its own row: a second "Fee" is a second fee, not a mismatch.
  const keyOf = (label) => clean(label).toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, "");
  const summarise = (rows) => {
    const summary = { same: 0, changed: 0, removed: 0, added: 0, total: rows.length };
    for (const row of rows) summary[row.status] += 1;
    return summary;
  };

  function lcsOps(a, b) {
    if (!a.length) return b.map((_, index) => ({ t: "+", bi: index }));
    if (!b.length) return a.map((_, index) => ({ t: "-", ai: index }));
    const width = b.length + 1;
    const table = new Uint32Array((a.length + 1) * width);
    for (let i = a.length - 1; i >= 0; i -= 1) {
      for (let j = b.length - 1; j >= 0; j -= 1) {
        table[i * width + j] =
          a[i] === b[j]
            ? table[(i + 1) * width + j + 1] + 1
            : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
      }
    }
    const ops = [];
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) {
        ops.push({ t: " ", ai: i, bi: j });
        i += 1;
        j += 1;
      } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
        ops.push({ t: "-", ai: i });
        i += 1;
      } else {
        ops.push({ t: "+", bi: j });
        j += 1;
      }
    }
    while (i < a.length) ops.push({ t: "-", ai: i++ });
    while (j < b.length) ops.push({ t: "+", bi: j++ });
    return ops;
  }

  // A table of (n+1)(m+1) cells is the honest cost of a precise alignment, so
  // it is capped. Past the cap the middle is reported as one block of change
  // rather than quietly becoming a slow tab.
  const CELL_LIMIT = 4000000;
  function diffOps(a, b) {
    let head = 0;
    while (head < a.length && head < b.length && a[head] === b[head]) head += 1;
    let endA = a.length;
    let endB = b.length;
    while (endA > head && endB > head && a[endA - 1] === b[endB - 1]) {
      endA -= 1;
      endB -= 1;
    }
    const ops = [];
    for (let index = 0; index < head; index += 1) ops.push({ t: " ", ai: index, bi: index });
    const midA = a.slice(head, endA);
    const midB = b.slice(head, endB);
    let coarse = false;
    if (midA.length && midB.length && (midA.length + 1) * (midB.length + 1) > CELL_LIMIT) {
      coarse = true;
      midA.forEach((_, index) => ops.push({ t: "-", ai: head + index }));
      midB.forEach((_, index) => ops.push({ t: "+", bi: head + index }));
    } else {
      for (const op of lcsOps(midA, midB)) {
        if (op.t === " ") ops.push({ t: " ", ai: op.ai + head, bi: op.bi + head });
        else if (op.t === "-") ops.push({ t: "-", ai: op.ai + head });
        else ops.push({ t: "+", bi: op.bi + head });
      }
    }
    for (let offset = 0; offset < a.length - endA; offset += 1) ops.push({ t: " ", ai: endA + offset, bi: endB + offset });
    return { ops, coarse };
  }

  const compareKeyed = (aText, bText, overrides) => {
    const opts = options(overrides);
    const left = parseKeyed(aText, opts);
    const right = parseKeyed(bText, opts);
    if (!left.keyed || !right.keyed) return { keyed: false, rows: [], summary: summarise([]) };
    const number = (pairs) => {
      const seen = new Map();
      return pairs.map((pair) => {
        const base = keyOf(pair.label);
        const count = seen.get(base) ?? 0;
        seen.set(base, count + 1);
        return { ...pair, key: `${base}#${count}` };
      });
    };
    const a = number(left.pairs);
    const b = number(right.pairs);
    const unmatched = new Map(b.map((pair) => [pair.key, pair]));
    const rows = a.map((pair) => {
      const other = unmatched.get(pair.key);
      if (!other) return { status: "removed", label: pair.label, a: pair.value, b: "" };
      unmatched.delete(pair.key);
      const same = normalise(pair.value, opts) === normalise(other.value, opts);
      return { status: same ? "same" : "changed", label: pair.label, a: pair.value, b: other.value };
    });
    for (const pair of b) if (unmatched.has(pair.key)) rows.push({ status: "added", label: pair.label, a: "", b: pair.value });
    return { keyed: true, rows, summary: summarise(rows) };
  };

  // Prose has no labels, so lines are aligned and the replacement inside one
  // hunk is shown as a changed row rather than a delete next to an insert.
  const diffLines = (aText, bText, overrides) => {
    const opts = options(overrides);
    const a = linesOf(aText, opts);
    const b = linesOf(bText, opts);
    const { ops, coarse } = diffOps(a.map((line) => normalise(line, opts)), b.map((line) => normalise(line, opts)));
    const rows = [];
    for (let index = 0; index < ops.length; index += 1) {
      const op = ops[index];
      if (op.t === " ") {
        rows.push({ status: "same", a: a[op.ai], b: b[op.bi], aLine: op.ai + 1, bLine: op.bi + 1 });
        continue;
      }
      const gone = [];
      const come = [];
      while (index < ops.length && ops[index].t !== " ") {
        if (ops[index].t === "-") gone.push(ops[index]);
        else come.push(ops[index]);
        index += 1;
      }
      index -= 1;
      for (let pair = 0; pair < Math.max(gone.length, come.length); pair += 1) {
        const removed = gone[pair];
        const added = come[pair];
        if (removed && added) {
          rows.push({ status: "changed", a: a[removed.ai], b: b[added.bi], aLine: removed.ai + 1, bLine: added.bi + 1 });
        } else if (removed) {
          rows.push({ status: "removed", a: a[removed.ai], b: "", aLine: removed.ai + 1, bLine: null });
        } else {
          rows.push({ status: "added", a: "", b: b[added.bi], aLine: null, bLine: added.bi + 1 });
        }
      }
    }
    return { rows, summary: summarise(rows), coarse };
  };

  const tokensOf = (text) => String(text ?? "").split(/(\s+)/).filter((token) => token !== "");
  const wordDiff = (aText, bText, overrides) => {
    const opts = options(overrides);
    const a = tokensOf(aText);
    const b = tokensOf(bText);
    const key = (token) => (/^\s+$/.test(token) ? " " : normalise(token, opts) || token);
    const { ops } = diffOps(a.map(key), b.map(key));
    const left = [];
    const right = [];
    for (const op of ops) {
      if (op.t === " " || op.t === "-") left.push({ text: a[op.ai], changed: op.t === "-" });
      if (op.t === " " || op.t === "+") right.push({ text: b[op.bi], changed: op.t === "+" });
    }
    return { a: left, b: right };
  };

  if (globalThis.__BL_TEST__) {
    globalThis.__BL_TEST__.compare = { money, normalise, linesOf, isFurniture, parseKeyed, compareKeyed, diffOps, diffLines, wordDiff, summarise };
    return;
  }

  const GLYPH = { same: "=", changed: "≠", removed: "A", added: "B" };
  const LIMIT_CHARS = 300000;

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
    .panel{width:min(1120px,100%);height:min(780px,calc(100vh - 32px));display:flex;flex-direction:column;background:#fff;color:#111;border:1px solid #111;box-shadow:0 24px 80px rgba(0,0,0,.35)}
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
    textarea{width:100%;height:124px;resize:vertical;border:1px solid #ccc;background:transparent;color:inherit;padding:8px;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
    textarea:focus{outline:1px solid currentColor;outline-offset:-2px}
    @media(prefers-color-scheme:dark){textarea{border-color:#3a3a3a}}
    textarea.dropping{border-style:dashed;border-color:currentColor}
    .side-foot{display:flex;gap:6px}
    .chip{border:1px solid #bbb;background:transparent;color:inherit;padding:4px 8px;font:11px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;cursor:pointer}
    .chip:hover{border-color:currentColor}
    @media(prefers-color-scheme:dark){.chip{border-color:#3a3a3a}}
    .options{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:12px}
    .options label{display:inline-flex;align-items:center;gap:6px;cursor:pointer}
    .options input{margin:0;accent-color:#111}
    @media(prefers-color-scheme:dark){.options input{accent-color:#f5f5f5}}
    .status{min-height:17px;margin:0;font-size:12px;opacity:.7}
    .status[data-kind=error]{color:#a11;opacity:1}
    @media(prefers-color-scheme:dark){.status[data-kind=error]{color:#ff8d8d}}
    .result{flex:1;min-height:0;overflow:auto;border-top:1px solid #bbb}
    @media(prefers-color-scheme:dark){.result{border-color:#3a3a3a}}
    table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px}
    th{position:sticky;top:0;z-index:1;text-align:left;background:#fff;font:10px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;opacity:.7;padding:8px 8px 6px 0;border-bottom:1px solid #bbb;white-space:nowrap}
    @media(prefers-color-scheme:dark){th{background:#111;border-color:#3a3a3a}}
    td{padding:7px 8px 7px 0;border-bottom:1px solid #eee;vertical-align:top;overflow-wrap:anywhere}
    @media(prefers-color-scheme:dark){td{border-color:#262626}}
    .keyed th:first-child,.keyed td:first-child{width:30px;padding-right:6px}
    .keyed th:nth-child(2),.keyed td.label{width:30%}
    .keyed td.label{font-weight:600}
    .lines th:nth-child(1),.lines td:nth-child(1),.lines th:nth-child(3),.lines td:nth-child(3){width:44px}
    .num{font:10px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.45;text-align:right;padding-right:8px}
    .mark{font:11px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.6}
    tr[data-status=changed]{background:#f7f5ef}
    @media(prefers-color-scheme:dark){tr[data-status=changed]{background:#1d1d1d}}
    tr[data-status=changed] .mark{opacity:1;font-weight:700}
    tr[data-status=same] td{opacity:.55}
    .empty{opacity:.4}
    .gone{background:#efece6;text-decoration:line-through;text-decoration-thickness:1px;padding:0 1px}
    @media(prefers-color-scheme:dark){.gone{background:#2a2a2a}}
    .new{background:#111;color:#fff;padding:0 1px}
    @media(prefers-color-scheme:dark){.new{background:#f5f5f5;color:#111}}
    .hint{padding:18px 2px;font-size:13px;opacity:.6}
    footer{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:10px 20px 14px;border-top:1px solid #bbb}
    @media(prefers-color-scheme:dark){footer{border-color:#3a3a3a}}
    .meta{margin:0;font:11px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.62}
    .btn{border:1px solid #bbb;background:transparent;color:inherit;padding:8px 14px;font-size:12px;font-weight:600;cursor:pointer}
    .btn:hover{border-color:currentColor}
    .primary{background:#111;border-color:#111;color:#fff}
    @media(prefers-color-scheme:dark){.primary{background:#f5f5f5;border-color:#f5f5f5;color:#111}}
    @media(max-width:760px){.scrim{padding:8px}.panel{height:calc(100vh - 16px)}.sides{grid-template-columns:1fr}.body,header,footer{padding-left:12px;padding-right:12px}textarea{height:64px}}
  </style>
  <div class="scrim">
    <section class="panel" role="dialog" aria-modal="true" aria-labelledby="bl-compare-title">
      <header>
        <div><p class="kicker">Same document, two versions</p><h2 id="bl-compare-title">Compare Two Documents</h2></div>
        <button class="close" type="button" aria-label="Close">×</button>
      </header>
      <div class="body">
        <div class="sides">
          <div class="side">
            <div class="side-head"><span class="tag">A</span><span class="picked" data-name="a">Nothing loaded</span></div>
            <textarea data-input="a" spellcheck="false" aria-label="Document A" placeholder="Paste version A, or drop a text file"></textarea>
            <div class="side-foot">
              <button class="chip" type="button" data-page="a">Use this page</button>
              <button class="chip" type="button" data-file="a">Choose a file…</button>
              <input type="file" data-picker="a" hidden>
            </div>
          </div>
          <div class="side">
            <div class="side-head"><span class="tag">B</span><span class="picked" data-name="b">Nothing loaded</span></div>
            <textarea data-input="b" spellcheck="false" aria-label="Document B" placeholder="Paste version B, or drop a text file"></textarea>
            <div class="side-foot">
              <button class="chip" type="button" data-file="b">Choose a file…</button>
              <input type="file" data-picker="b" hidden>
            </div>
          </div>
        </div>
        <div class="options" role="group" aria-label="Ignore when comparing">
          <label><input type="checkbox" data-ignore="space" checked> Whitespace</label>
          <label><input type="checkbox" data-ignore="case" checked> Case</label>
          <label><input type="checkbox" data-ignore="furniture" checked> Page furniture</label>
          <label><input type="checkbox" data-ignore="money" checked> Currency format</label>
        </div>
        <p class="status" data-status role="status" aria-live="polite">Both sides stay in this tab. A PDF cannot be read here: open it and paste the text.</p>
        <div class="result"><p class="hint">The differences appear here, field by field, once both sides have something in them.</p></div>
      </div>
      <footer>
        <p class="meta">Matched by label when both sides are fields or table rows; otherwise line by line.</p>
        <button class="btn primary" type="button" data-compare>Compare</button>
      </footer>
    </section>
  </div>`;

  const inputA = root.querySelector('[data-input="a"]');
  const inputB = root.querySelector('[data-input="b"]');
  const pickers = { a: root.querySelector('[data-picker="a"]'), b: root.querySelector('[data-picker="b"]') };
  const names = { a: root.querySelector('[data-name="a"]'), b: root.querySelector('[data-name="b"]') };
  const status = root.querySelector("[data-status]");
  const resultBox = root.querySelector(".result");
  let hasCompared = false;

  const say = (message, kind) => {
    status.textContent = message;
    status.dataset.kind = kind ?? "";
  };
  const readOptions = () =>
    Object.fromEntries([...root.querySelectorAll("[data-ignore]")].map((box) => [box.dataset.ignore, box.checked]));

  const cell = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const fragments = (parts, className) => {
    const wrap = document.createElement("span");
    for (const part of parts) {
      if (!part.changed) {
        wrap.appendChild(document.createTextNode(part.text));
        continue;
      }
      const mark = document.createElement("span");
      mark.className = className;
      mark.textContent = part.text;
      wrap.appendChild(mark);
    }
    return wrap;
  };
  const valueCell = (tag, className, value) => {
    if (value) return cell(tag, className, value);
    return cell(tag, `${className} empty`, "—");
  };

  const describe = (summary) => {
    const bits = [];
    if (summary.changed) bits.push(`${summary.changed} changed`);
    if (summary.removed) bits.push(`${summary.removed} only in A`);
    if (summary.added) bits.push(`${summary.added} only in B`);
    bits.push(`${summary.same} matching`);
    return bits.join(" · ");
  };

  const renderKeyed = (payload, opts) => {
    const table = document.createElement("table");
    table.className = "keyed";
    const head = table.createTHead().insertRow();
    for (const [label, title] of [["Δ", "= same, ≠ changed, A only in A, B only in B"], ["Field", ""], ["A", "Document A"], ["B", "Document B"]]) {
      const th = document.createElement("th");
      th.textContent = label;
      if (title) th.title = title;
      head.appendChild(th);
    }
    const body = table.createTBody();
    for (const row of payload.rows) {
      const tr = body.insertRow();
      tr.dataset.status = row.status;
      tr.appendChild(cell("td", "mark", GLYPH[row.status]));
      tr.appendChild(cell("td", "label", row.label));
      if (row.status === "changed") {
        const parts = wordDiff(row.a, row.b, opts);
        const left = document.createElement("td");
        left.appendChild(fragments(parts.a, "gone"));
        const right = document.createElement("td");
        right.appendChild(fragments(parts.b, "new"));
        tr.append(left, right);
      } else {
        tr.appendChild(valueCell("td", "", row.a));
        tr.appendChild(valueCell("td", "", row.b));
      }
    }
    resultBox.replaceChildren(table);
  };

  const renderLines = (payload, opts) => {
    const table = document.createElement("table");
    table.className = "lines";
    const head = table.createTHead().insertRow();
    for (const label of ["", "A", "", "B"]) head.appendChild(cell("th", "", label));
    const body = table.createTBody();
    for (const row of payload.rows) {
      const tr = body.insertRow();
      tr.dataset.status = row.status;
      tr.appendChild(cell("td", "num", row.aLine ?? ""));
      if (row.status === "changed") {
        const parts = wordDiff(row.a, row.b, opts);
        const left = document.createElement("td");
        left.appendChild(fragments(parts.a, "gone"));
        const right = document.createElement("td");
        right.appendChild(fragments(parts.b, "new"));
        tr.appendChild(left);
        tr.appendChild(cell("td", "num", row.bLine ?? ""));
        tr.appendChild(right);
      } else {
        tr.appendChild(valueCell("td", "", row.a));
        tr.appendChild(cell("td", "num", row.bLine ?? ""));
        tr.appendChild(valueCell("td", "", row.b));
      }
    }
    resultBox.replaceChildren(table);
  };

  const run = () => {
    let a = inputA.value;
    let b = inputB.value;
    if (!a.trim() || !b.trim()) {
      say(a.trim() ? "Add version B to compare against." : b.trim() ? "Add version A to compare against." : "Add a document to each side first.", "error");
      return;
    }
    let trimmed = false;
    if (a.length > LIMIT_CHARS || b.length > LIMIT_CHARS) {
      a = a.slice(0, LIMIT_CHARS);
      b = b.slice(0, LIMIT_CHARS);
      trimmed = true;
    }
    const opts = readOptions();
    const keyed = compareKeyed(a, b, opts);
    hasCompared = true;
    if (keyed.keyed) {
      renderKeyed(keyed, opts);
      say(`${describe(keyed.summary)} · matched by label${trimmed ? " · only the first 300,000 characters were compared" : ""}`);
      return;
    }
    const lines = diffLines(a, b, opts);
    renderLines(lines, opts);
    const note = lines.coarse ? " · too long to align, the middle is shown as one change" : "";
    say(`${describe(lines.summary)} · line by line, because these do not read as labelled fields${note}${trimmed ? " · only the first 300,000 characters were compared" : ""}`);
  };

  const noteName = (side) => {
    const value = (side === "a" ? inputA : inputB).value;
    const lines = value ? value.split(/\r?\n/).filter((line) => line.trim()).length : 0;
    names[side].textContent = lines ? `${lines} line${lines === 1 ? "" : "s"}` : "Nothing loaded";
  };

  const load = async (file, side) => {
    if (!file) return;
    if (/\.pdf$/i.test(file.name)) {
      say("A PDF's text cannot be read here. Open it and paste the text.", "error");
      return;
    }
    try {
      const text = await file.text();
      if (!text.trim()) {
        say(`${file.name} is empty.`, "error");
        return;
      }
      (side === "a" ? inputA : inputB).value = text;
      names[side].textContent = file.name;
      say(`${file.name} loaded into ${side.toUpperCase()}.`);
    } catch {
      say(`Could not read ${file.name}.`, "error");
    }
  };

  for (const side of ["a", "b"]) {
    const input = side === "a" ? inputA : inputB;
    input.addEventListener("input", () => noteName(side));
    root.querySelector(`[data-file="${side}"]`).addEventListener("click", () => pickers[side].click());
    pickers[side].addEventListener("change", () => {
      load(pickers[side].files?.[0], side);
      pickers[side].value = "";
    });
    input.addEventListener("dragover", (event) => {
      event.preventDefault();
      input.classList.add("dropping");
    });
    input.addEventListener("dragleave", () => input.classList.remove("dropping"));
    input.addEventListener("drop", (event) => {
      event.preventDefault();
      input.classList.remove("dropping");
      load(event.dataTransfer?.files?.[0], side);
    });
  }

  root.querySelector('[data-page="a"]').addEventListener("click", () => {
    // The panel is in the page, so it is hidden for the read rather than
    // pasted into the document being compared.
    host.style.display = "none";
    const text = document.body.innerText;
    host.style.display = "";
    inputA.value = text;
    names.a.textContent = `This page · ${location.hostname || "page"}`;
    say("The page's visible text is in A. Add the other version to B.");
    inputA.focus();
  });

  root.querySelector("[data-compare]").addEventListener("click", run);
  root.querySelectorAll("[data-ignore]").forEach((box) => box.addEventListener("change", () => hasCompared && run()));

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
