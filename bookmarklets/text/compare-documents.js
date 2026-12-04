/**
 * @name 🔍 Compare Two Documents
 * @category text
 * @description Put two versions of the same document, or two PDFs, side by side and list the values that differ, with the changed words marked.
 * @tags diff, compare, documents, pdf, contract, statement, invoice, reconcile, text
 * @traits offline, self-contained, no-cors, private-safe
 * @added 2026-12-04
 * @featured false
 */
(() => {
  const ID = "bl-compare-host";

  // Everything above the test export is pure: the comparison runs the same in
  // Node and in the page, and only the panel below touches the DOM.
  // A PDF's own ligatures and soft hyphens are the same letters as the plain
  // ones, so they are folded before anything is compared.
  const LIGATURES = { "\ufb00": "ff", "\ufb01": "fi", "\ufb02": "fl", "\ufb03": "ffi", "\ufb04": "ffl", "\ufb05": "st", "\ufb06": "st" };
  const fold = (value) =>
    String(value ?? "")
      .replace(/\u00ad/g, "")
      .replace(/[\u2010\u2011]/g, "-")
      .replace(/[\ufb00-\ufb06]/g, (char) => LIGATURES[char]);
  const clean = (value) => fold(value).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  const DEFAULTS = { space: true, case: true, furniture: true, money: true };
  const options = (overrides) => ({ ...DEFAULTS, ...(overrides ?? {}) });

  // "$10,000.00", "10000 USD" and "€ 1,234.50" are one amount written three
  // ways. A statement also prints the same amount without any symbol at all,
  // in its own currency column, so a bare amount is one too. The mark keeps a
  // currency token from colliding with plain digits.
  const CURRENCY =
    /(?:[$€£¥]|\b(?:USD|EUR|GBP|CAD|AUD|NZD|CHF|JPY|SEK|NOK|DKK|INR|ZAR|MXN|SGD|HKD)\b)\s*(\d[\d,]*(?:\.\d+)?)|(\d[\d,]*(?:\.\d+)?)\s*(?:[$€£¥]|\b(?:USD|EUR|GBP|CAD|AUD|NZD|CHF|JPY|SEK|NOK|DKK|INR|ZAR|MXN|SGD|HKD)\b)/gi;
  // Two decimals or a thousands separator, and not a percentage.
  const BARE_AMOUNT = /(?<![\d.¤])(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+\.\d{2})(?![\d%])/g;
  const amount = (digits) => {
    const value = Number(String(digits).replace(/,/g, ""));
    return Number.isFinite(value) ? String(value) : digits;
  };
  const money = (text) =>
    String(text ?? "")
      .replace(CURRENCY, (match, before, after) => `¤${amount(before ?? after)}`)
      .replace(BARE_AMOUNT, (match) => `¤${amount(match)}`);

  const normalise = (value, overrides) => {
    const opts = options(overrides);
    let out = fold(value).replace(/\u00a0/g, " ");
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

  /* Reading a PDF -------------------------------------------------------
     A comparison is only as good as the text handed to it, so a PDF is read
     here: objects (including compressed object streams), Flate/ASCII streams,
     fonts with their ToUnicode and Encoding maps, and the text operators in
     each page's content stream. It is a reader, not a renderer: a scan has no
     text layer and is reported as such, never guessed at. */

  const latin1 = (bytes) => {
    let out = "";
    for (let index = 0; index < bytes.length; index += 0x8000) {
      out += String.fromCharCode.apply(null, bytes.subarray(index, index + 0x8000));
    }
    return out;
  };

  const WIN_ANSI = {};
  for (const [code, char] of Object.entries({
    0x80: "€", 0x82: "‚", 0x83: "ƒ", 0x84: "„", 0x85: "…", 0x86: "†", 0x87: "‡", 0x88: "ˆ", 0x89: "‰",
    0x8a: "Š", 0x8b: "‹", 0x8c: "Œ", 0x8e: "Ž", 0x91: "‘", 0x92: "’", 0x93: "“", 0x94: "”", 0x95: "•",
    0x96: "–", 0x97: "—", 0x98: "˜", 0x99: "™", 0x9a: "š", 0x9b: "›", 0x9c: "œ", 0x9e: "ž", 0x9f: "Ÿ",
  })) {
    WIN_ANSI[code] = char;
  }

  // Glyph names from an /Encoding /Differences list, which is how a TeX font
  // spells its ligatures and punctuation.
  const GLYPH_NAMES = {
    space: " ", exclam: "!", quotedbl: '"', numbersign: "#", dollar: "$", percent: "%", ampersand: "&",
    quotesingle: "'", parenleft: "(", parenright: ")", asterisk: "*", plus: "+", comma: ",", hyphen: "-",
    period: ".", slash: "/", zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6",
    seven: "7", eight: "8", nine: "9", colon: ":", semicolon: ";", less: "<", equal: "=", greater: ">",
    question: "?", at: "@", bracketleft: "[", backslash: "\\", bracketright: "]", asciicircum: "^",
    underscore: "_", grave: "`", braceleft: "{", bar: "|", braceright: "}", asciitilde: "~",
    quoteright: "’", quoteleft: "‘", quotedblleft: "“", quotedblright: "”", endash: "–", emdash: "—",
    bullet: "•", ellipsis: "…", trademark: "™", registered: "®", copyright: "©", degree: "°",
    section: "§", paragraph: "¶", dagger: "†", daggerdbl: "‡", fi: "fi", fl: "fl", ff: "ff", ffi: "ffi", ffl: "ffl",
    nbspace: " ", periodcentered: "·", multiply: "×", divide: "÷", minus: "−", plusminus: "±",
    Euro: "€", sterling: "£", yen: "¥", cent: "¢",
  };
  for (let index = 0; index < 26; index += 1) {
    GLYPH_NAMES[String.fromCharCode(65 + index)] = String.fromCharCode(65 + index);
    GLYPH_NAMES[String.fromCharCode(97 + index)] = String.fromCharCode(97 + index);
  }
  const glyphText = (name) => {
    if (GLYPH_NAMES[name] !== undefined) return GLYPH_NAMES[name];
    const numbered = /^uni([0-9A-Fa-f]{4})/.exec(name) ?? /^u([0-9A-Fa-f]{4,6})$/.exec(name);
    if (numbered) return String.fromCodePoint(parseInt(numbered[1], 16));
    return /^[A-Za-z]$/.test(name) ? name : "";
  };

  const inflateBytes = async (data) => {
    for (const format of ["deflate", "deflate-raw"]) {
      try {
        const stream = new Response(data).body.pipeThrough(new DecompressionStream(format));
        return new Uint8Array(await new Response(stream).arrayBuffer());
      } catch { /* try the next framing */ }
    }
    throw new Error("bad Flate stream");
  };

  const asciiHex = (data) => {
    const text = latin1(data).replace(/>.*$/s, "").replace(/\s+/g, "");
    const out = new Uint8Array(Math.floor(text.length / 2));
    for (let index = 0; index < out.length; index += 1) out[index] = parseInt(text.slice(index * 2, index * 2 + 2), 16) || 0;
    return out;
  };

  const ascii85 = (data) => {
    const text = latin1(data).replace(/^<~/, "").replace(/~>.*$/s, "");
    const out = [];
    let group = [];
    const flush = (digits, count) => {
      let value = 0;
      for (const digit of digits) value = value * 85 + digit;
      const bytes = [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];
      out.push(...bytes.slice(0, count));
    };
    for (const char of text) {
      if (/\s/.test(char)) continue;
      if (char === "z" && !group.length) {
        out.push(0, 0, 0, 0);
        continue;
      }
      group.push(char.charCodeAt(0) - 33);
      if (group.length === 5) {
        flush(group, 4);
        group = [];
      }
    }
    if (group.length) {
      const count = group.length - 1;
      while (group.length < 5) group.push(84);
      flush(group, count);
    }
    return Uint8Array.from(out);
  };

  // PNG row predictors, used by compressed object streams.
  const unpredict = (data, params) => {
    const colors = Number((/\/Colors\s+(\d+)/.exec(params) ?? [])[1] ?? 1);
    const bits = Number((/\/BitsPerComponent\s+(\d+)/.exec(params) ?? [])[1] ?? 8);
    const columns = Number((/\/Columns\s+(\d+)/.exec(params) ?? [])[1] ?? 1);
    const bpp = Math.max(1, Math.ceil((colors * bits) / 8));
    const row = Math.ceil((colors * bits * columns) / 8);
    if (!row) return data;
    const rows = Math.floor(data.length / (row + 1));
    const out = new Uint8Array(rows * row);
    for (let line = 0; line < rows; line += 1) {
      const src = line * (row + 1);
      const dest = line * row;
      const type = data[src];
      for (let column = 0; column < row; column += 1) {
        const raw = data[src + 1 + column];
        const left = column >= bpp ? out[dest + column - bpp] : 0;
        const up = line ? out[dest - row + column] : 0;
        let value = raw;
        if (type === 1) value += left;
        else if (type === 2) value += up;
        else if (type === 3) value += (left + up) >> 1;
        else if (type === 4) {
          const corner = line && column >= bpp ? out[dest - row + column - bpp] : 0;
          const estimate = left + up - corner;
          const distanceLeft = Math.abs(estimate - left);
          const distanceUp = Math.abs(estimate - up);
          const distanceCorner = Math.abs(estimate - corner);
          value += distanceLeft <= distanceUp && distanceLeft <= distanceCorner ? left : distanceUp <= distanceCorner ? up : corner;
        }
        out[dest + column] = value & 255;
      }
    }
    return out;
  };

  async function decodeStream(pdf, object) {
    const filters = String(object.dict).match(/\/Filter\s*(\[[^\]]*\]|\/\w+)/)?.[1] ?? "";
    let data = object.stream;
    for (const [, name] of filters.matchAll(/\/(\w+)/g)) {
      if (name === "ASCIIHexDecode" || name === "AHx") data = asciiHex(data);
      else if (name === "ASCII85Decode" || name === "A85") data = ascii85(data);
      else if (name === "FlateDecode" || name === "Fl") {
        data = await inflateBytes(data);
        const params = /\/DecodeParms\s*<<([^>]*)>>/.exec(object.dict)?.[1];
        if (Number((/\/Predictor\s+(\d+)/.exec(params ?? "") ?? [])[1] ?? 1) >= 10) data = unpredict(data, params);
      } else return null;
    }
    return data;
  }

  class Pdf {
    constructor(buffer) {
      this.buffer = buffer;
      this.text = latin1(buffer);
      this.objects = new Map();
      const finder = /(\d+)\s+(\d+)\s+obj\b/g;
      let match;
      while ((match = finder.exec(this.text))) {
        const number = Number(match[1]);
        const start = match.index + match[0].length;
        const endObj = this.text.indexOf("endobj", start);
        const stop = endObj === -1 ? this.text.length : endObj;
        const chunk = this.text.slice(start, stop);
        const streamAt = chunk.search(/\bstream\r?\n/);
        let dict = chunk;
        let stream = null;
        if (streamAt !== -1) {
          dict = chunk.slice(0, streamAt);
          const opener = chunk.slice(streamAt).match(/^stream(\r\n|\n|\r)/)[0].length;
          const dataStart = start + streamAt + opener;
          const length = Number((/\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(dict) ?? [])[1]);
          const endStream = this.text.lastIndexOf("endstream", stop);
          let dataEnd = Number.isFinite(length) && length > 0 ? dataStart + length : endStream;
          if (dataEnd > this.text.length || (endStream !== -1 && dataEnd > endStream)) dataEnd = endStream;
          if (dataEnd > dataStart) stream = this.buffer.subarray(dataStart, dataEnd);
        }
        this.objects.set(number, { dict, stream });
        finder.lastIndex = stop;
      }
    }

    async expand() {
      // PDF 1.5 packs the page tree and fonts into /Type /ObjStm streams.
      const packed = [...this.objects].filter(([, object]) => /\/Type\s*\/ObjStm/.test(object.dict) && object.stream);
      for (const [number, object] of packed) {
        let data = null;
        try {
          data = await decodeStream(this, object);
        } catch { continue; }
        if (!data) continue;
        const text = latin1(data);
        const count = Number((/\/N\s+(\d+)/.exec(object.dict) ?? [])[1] ?? 0);
        const first = Number((/\/First\s+(\d+)/.exec(object.dict) ?? [])[1] ?? 0);
        const header = text.slice(0, first).trim().split(/\s+/).map(Number);
        for (let index = 0; index < count; index += 1) {
          const inner = header[index * 2];
          const offset = header[index * 2 + 1];
          if (!Number.isFinite(inner) || !Number.isFinite(offset)) break;
          const next = header[(index + 1) * 2 + 1] ?? text.length - first;
          if (!this.objects.has(inner)) this.objects.set(inner, { dict: text.slice(first + offset, first + next), stream: null });
        }
      }
    }

    get(number) {
      return this.objects.get(number) ?? null;
    }
  }

  const parseCMap = (text) => {
    const map = new Map();
    const asText = (hex) => {
      let out = "";
      for (let index = 0; index + 4 <= hex.trim().length + 1; index += 4) {
        const code = parseInt(hex.trim().slice(index, index + 4), 16);
        if (Number.isFinite(code)) out += String.fromCharCode(code);
      }
      return out;
    };
    for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
      for (const pair of block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
        const code = parseInt(pair[1], 16);
        if (Number.isFinite(code)) map.set(code, asText(pair[2]));
      }
    }
    for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
      for (const row of block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]+)>|\[([^\]]*)\])/g)) {
        const low = parseInt(row[1], 16);
        const high = parseInt(row[2], 16);
        if (!Number.isFinite(low) || !Number.isFinite(high) || high < low || high - low > 65535) continue;
        if (row[3]) {
          const start = parseInt(row[3], 16);
          for (let code = low; code <= high; code += 1) map.set(code, String.fromCharCode(start + (code - low)));
        } else {
          [...(row[4] ?? "").matchAll(/<([0-9A-Fa-f]+)>/g)]
            .map((entry) => parseInt(entry[1], 16))
            .forEach((value, index) => {
              if (low + index <= high) map.set(low + index, String.fromCharCode(value));
            });
        }
      }
    }
    return map;
  };

  const fontFor = async (pdf, number) => {
    const object = pdf.get(number);
    if (!object) return null;
    const dict = object.dict;
    const font = { twoByte: /\/Subtype\s*\/Type0/.test(dict), map: null, widths: null, cid: null, first: 0 };
    const toUnicode = /\/ToUnicode\s+(\d+)\s+\d+\s+R/.exec(dict);
    if (toUnicode) {
      const cmap = pdf.get(Number(toUnicode[1]));
      if (cmap?.stream) {
        try {
          const data = await decodeStream(pdf, cmap);
          if (data) font.map = parseCMap(latin1(data));
        } catch { /* an unreadable map leaves the bytes to WinAnsi */ }
      }
    }
    if (!font.map) {
      // /Encoding is often an indirect object holding the Differences list.
      let encoding = dict;
      const reference = /\/Encoding\s+(\d+)\s+\d+\s+R/.exec(dict);
      const indirect = reference ? pdf.get(Number(reference[1])) : null;
      if (indirect) encoding = indirect.dict;
      const differences = /\/Differences\s*\[([^\]]*)\]/.exec(encoding)?.[1];
      if (differences) {
        const table = new Map();
        let code = 0;
        for (const token of differences.match(/\/\w+|\d+/g) ?? []) {
          if (/^\d+$/.test(token)) code = Number(token);
          else {
            table.set(code, glyphText(token.slice(1)));
            code += 1;
          }
        }
        font.map = table;
      }
    }
    const firstChar = /\/FirstChar\s+(\d+)/.exec(dict);
    if (firstChar) font.first = Number(firstChar[1]);
    const widths = /\/Widths\s*\[([^\]]*)\]/.exec(dict)?.[1];
    if (widths) font.widths = widths.trim().split(/\s+/).map(Number);
    const w = /\/W\s*\[([^\]]*)\]/.exec(dict)?.[1];
    if (w) {
      font.cid = new Map();
      let code = null;
      for (const token of w.match(/\[[^\]]*\]|\d+/g) ?? []) {
        if (token.startsWith("[")) {
          const list = token.slice(1, -1).trim().split(/\s+/).map(Number).filter(Number.isFinite);
          list.forEach((value, index) => font.cid.set((code ?? 0) + index, value));
          code = null;
        } else code = Number(token);
      }
    }
    return font;
  };

  const textOf = (font, bytes) => {
    let out = "";
    const step = font?.twoByte ? 2 : 1;
    for (let index = 0; index + step <= bytes.length; index += step) {
      const code = step === 2 ? (bytes[index] << 8) | bytes[index + 1] : bytes[index];
      if (font?.map?.has(code)) out += font.map.get(code);
      else if (step === 2 && font?.map) continue;
      else out += WIN_ANSI[code] ?? String.fromCharCode(code);
    }
    return out.replace(/[\u0000-\u001f\u007f]/g, "");
  };

  const widthOf = (font, code) => {
    if (font?.cid?.has(code)) return font.cid.get(code) / 1000;
    if (font?.widths) {
      const value = font.widths[code - font.first];
      if (Number.isFinite(value)) return value / 1000;
    }
    return 0.5;
  };

  // A content stream lexer: strings, hex strings, numbers, names and operators.
  function* streamTokens(text) {
    let index = 0;
    const space = (char) => char === " " || char === "\n" || char === "\r" || char === "\t" || char === "\f" || char === "\0";
    while (index < text.length) {
      const char = text[index];
      if (space(char)) {
        index += 1;
        continue;
      }
      if (char === "%") {
        while (index < text.length && text[index] !== "\n" && text[index] !== "\r") index += 1;
        continue;
      }
      if (char === "(") {
        index += 1;
        const out = [];
        let depth = 1;
        while (index < text.length && depth > 0) {
          const current = text[index];
          if (current === "\\") {
            const next = text[index + 1];
            index += 2;
            if (next === "n") out.push(10);
            else if (next === "r") out.push(13);
            else if (next === "t") out.push(9);
            else if (next === "b") out.push(8);
            else if (next === "f") out.push(12);
            else if (next === "\n") { /* line continuation */ }
            else if (next === "\r") {
              if (text[index] === "\n") index += 1;
            } else if (/[0-7]/.test(next)) {
              let digits = next;
              while (digits.length < 3 && /[0-7]/.test(text[index])) digits += text[index++];
              out.push(parseInt(digits, 8) & 255);
            } else out.push(next.charCodeAt(0) & 255);
            continue;
          }
          if (current === "(") depth += 1;
          if (current === ")" && --depth === 0) {
            index += 1;
            break;
          }
          out.push(current.charCodeAt(0) & 255);
          index += 1;
        }
        yield { t: "str", v: Uint8Array.from(out) };
        continue;
      }
      if (char === "<" && text[index + 1] === "<") {
        index += 2;
        let depth = 1;
        while (index < text.length && depth > 0) {
          if (text[index] === "<" && text[index + 1] === "<") {
            depth += 1;
            index += 2;
          } else if (text[index] === ">" && text[index + 1] === ">") {
            depth -= 1;
            index += 2;
          } else index += 1;
        }
        yield { t: "dict" };
        continue;
      }
      if (char === "<") {
        const end = text.indexOf(">", index);
        let hex = text.slice(index + 1, end === -1 ? text.length : end).replace(/\s+/g, "");
        if (hex.length % 2) hex += "0";
        const bytes = new Uint8Array(hex.length / 2);
        for (let at = 0; at < bytes.length; at += 1) bytes[at] = parseInt(hex.slice(at * 2, at * 2 + 2), 16) || 0;
        yield { t: "str", v: bytes };
        index = end === -1 ? text.length : end + 1;
        continue;
      }
      if (char === "[" || char === "]") {
        yield { t: char };
        index += 1;
        continue;
      }
      if (char === "/") {
        let name = "";
        index += 1;
        while (index < text.length && !space(text[index]) && !"[]/<>(){}%".includes(text[index])) name += text[index++];
        yield { t: "name", v: name };
        continue;
      }
      if (char === "'" || char === '"') {
        yield { t: "op", v: char };
        index += 1;
        continue;
      }
      let word = "";
      while (index < text.length && !space(text[index]) && !"[]/<>(){}%".includes(text[index])) word += text[index++];
      if (!word) {
        index += 1;
        continue;
      }
      if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) yield { t: "num", v: Number(word) };
      else yield { t: "op", v: word };
    }
  }

  const multiply = (first, second) => [
    first[0] * second[0] + first[1] * second[2],
    first[0] * second[1] + first[1] * second[3],
    first[2] * second[0] + first[3] * second[2],
    first[2] * second[1] + first[3] * second[3],
    first[4] * second[0] + first[5] * second[2] + second[4],
    first[4] * second[1] + first[5] * second[3] + second[5],
  ];

  const pageRuns = async (pdf, data, resources) => {
    const fonts = new Map();
    const fontDict = /\/Font\s*<<([\s\S]*?)>>/.exec(resources) ?? [];
    for (const entry of (fontDict[1] ?? "").matchAll(/\/(\w+)\s+(\d+)\s+\d+\s+R/g)) {
      const font = await fontFor(pdf, Number(entry[2]));
      if (font) fonts.set(entry[1], font);
    }
    const runs = [];
    let ctm = [1, 0, 0, 1, 0, 0];
    let tm = [1, 0, 0, 1, 0, 0];
    let tlm = [1, 0, 0, 1, 0, 0];
    let font = null;
    let size = 10;
    let leading = 0;
    const stack = [];
    let pending = [];
    let array = null;

    const show = (bytes) => {
      const shown = textOf(font, bytes);
      if (!shown) return;
      const matrix = multiply(tm, ctm);
      const step = font?.twoByte ? 2 : 1;
      let advance = 0;
      for (let index = 0; index + step <= bytes.length; index += step) {
        advance += widthOf(font, step === 2 ? (bytes[index] << 8) | bytes[index + 1] : bytes[index]);
      }
      const scale = Math.abs(size) || 10;
      runs.push({ x: matrix[4], y: matrix[5], size: Math.abs(scale * (matrix[3] || 1)) || scale, text: shown, width: advance * scale });
      tm = [tm[0], tm[1], tm[2], tm[3], matrix[4] + advance * scale, matrix[5]];
    };
    const moveLine = (x, y) => {
      tlm = multiply([1, 0, 0, 1, x, y], tlm);
      tm = tlm.slice();
    };

    for (const token of streamTokens(latin1(data))) {
      if (token.t === "[") {
        array = [];
        continue;
      }
      if (token.t !== "op") {
        if (token.t !== "dict") {
          if (array) array.push(token);
          else pending.push(token);
          if (pending.length > 8) pending.shift();
        }
        continue;
      }
      const numbers = pending.filter((item) => item.t === "num").map((item) => item.v);
      const strings = pending.filter((item) => item.t === "str");
      if (token.v === "q") stack.push({ ctm: ctm.slice(), font, size, leading });
      else if (token.v === "Q") {
        const saved = stack.pop();
        if (saved) ({ ctm, font, size, leading } = saved);
      } else if (token.v === "cm" && numbers.length >= 6) ctm = multiply(numbers.slice(-6), ctm);
      else if (token.v === "BT") {
        tm = [1, 0, 0, 1, 0, 0];
        tlm = tm.slice();
      } else if (token.v === "Tf") {
        const name = pending.find((item) => item.t === "name");
        if (name) font = fonts.get(name.v) ?? null;
        if (numbers.length) size = numbers[numbers.length - 1];
      } else if (token.v === "TL" && numbers.length) leading = numbers[numbers.length - 1];
      else if (token.v === "Td" || token.v === "TD") {
        if (numbers.length >= 2) {
          moveLine(numbers[numbers.length - 2], numbers[numbers.length - 1]);
          if (token.v === "TD") leading = -numbers[numbers.length - 1];
        }
      } else if (token.v === "Tm" && numbers.length >= 6) {
        tm = numbers.slice(-6);
        tlm = tm.slice();
      } else if (token.v === "T*") moveLine(0, -leading);
      else if (token.v === "Tj" || token.v === "'" || token.v === '"') {
        if (token.v !== "Tj") moveLine(0, -leading);
        if (strings.length) show(strings[strings.length - 1].v);
      } else if (token.v === "TJ") {
        for (const item of array ?? []) {
          if (item.t === "str") show(item.v);
          // A large negative kern is how a PDF writes a word space.
          else if (item.t === "num") tm = [tm[0], tm[1], tm[2], tm[3], tm[4] - (item.v / 1000) * Math.abs(size), tm[5]];
        }
      }
      pending = [];
      array = null;
    }
    return runs;
  };

  // Runs are placed by their text matrix, so a line is the runs sharing a
  // baseline. Wide gaps become a tab: that is what keeps a table row readable.
  const layoutRuns = (runs) => {
    const lines = [];
    const ordered = [...runs].sort((a, b) => (Math.abs(a.y - b.y) > 2 ? b.y - a.y : a.x - b.x));
    let current = null;
    for (const run of ordered) {
      if (!current || Math.abs(current.y - run.y) > Math.max(2, run.size * 0.45)) {
        current = { y: run.y, runs: [run] };
        lines.push(current);
      } else current.runs.push(run);
    }
    return lines
      .map((line) => {
        let text = "";
        let end = null;
        for (const run of line.runs.sort((a, b) => a.x - b.x)) {
          if (end !== null) {
            const gap = run.x - end;
            const em = Math.max(4, run.size) * 0.5;
            if (gap > em * 3.2) text += "\t";
            else if (gap > em * 0.45) text += " ";
          }
          text += run.text;
          end = run.x + (run.width || run.text.length * Math.max(4, run.size) * 0.5);
        }
        return text.replace(/[ \t]+$/, "");
      })
      .join("\n");
  };

  const pdfText = async (buffer) => {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    const pdf = new Pdf(bytes);
    await pdf.expand();
    const encrypted = /\/Encrypt\s*(?:\d+\s+\d+\s+R|<<)/.test(pdf.text);
    const pages = [...pdf.objects].filter(([, object]) => /\/Type\s*\/Page[^s]/.test(object.dict));
    const parts = [];
    for (const [, page] of pages) {
      const contents = /\/Contents\s*(\[[^\]]*\]|\d+\s+\d+\s+R)/.exec(page.dict)?.[1];
      if (!contents) continue;
      let resources = /\/Resources\s*<<([\s\S]*?)>>/.exec(page.dict)?.[1] ?? "";
      if (!resources) {
        const parentRef = /\/Parent\s+(\d+)\s+\d+\s+R/.exec(page.dict)?.[1];
        const parent = parentRef ? pdf.get(Number(parentRef)) : null;
        resources = parent ? /\/Resources\s*<<([\s\S]*?)>>/.exec(parent.dict)?.[1] ?? "" : "";
      }
      let data = null;
      for (const [, ref] of contents.matchAll(/(\d+)\s+\d+\s+R/g)) {
        const stream = pdf.get(Number(ref));
        if (!stream?.stream) continue;
        let chunk = null;
        try {
          chunk = await decodeStream(pdf, stream);
        } catch { continue; }
        if (!chunk) continue;
        if (data) {
          const merged = new Uint8Array(data.length + chunk.length + 1);
          merged.set(data);
          merged[data.length] = 10;
          merged.set(chunk, data.length + 1);
          data = merged;
        } else data = chunk;
      }
      if (!data) continue;
      const runs = await pageRuns(pdf, data, resources);
      if (runs.length) parts.push(layoutRuns(runs));
    }
    return { text: parts.join("\n"), pages: parts.length, encrypted };
  };

  const looksPdf = (name, bytes) =>
    /\.pdf$/i.test(String(name ?? "")) || (bytes && bytes.length > 4 && latin1(bytes.subarray(0, 5)) === "%PDF-");

  const pdfName = (href) => {
    try {
      return decodeURIComponent(new URL(href, globalThis.location?.href).pathname.split("/").pop() ?? "");
    } catch {
      return "";
    }
  };

  if (globalThis.__BL_TEST__) {
    globalThis.__BL_TEST__.compare = { money, normalise, linesOf, isFurniture, parseKeyed, compareKeyed, diffOps, diffLines, wordDiff, summarise, pdfText, looksPdf, pdfName };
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
    .drop{width:100%;border:1px dashed #bbb;background:transparent;color:inherit;padding:6px 8px;font:11px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.03em;text-align:left;cursor:pointer}
    .drop:hover{border-color:currentColor}
    .side.over textarea,.side.over .drop{border-color:currentColor;border-style:dashed}
    .side.over .drop{background:#f2efe9}
    @media(prefers-color-scheme:dark){.drop{border-color:#3a3a3a}.side.over .drop{background:#1b1b1b}}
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
          <div class="side" data-side="a">
            <div class="side-head"><span class="tag">A</span><span class="picked" data-name="a">Nothing loaded</span></div>
            <textarea data-input="a" spellcheck="false" aria-label="Document A" placeholder="Paste version A, or drop a text file or PDF"></textarea>
            <div class="side-foot">
              <button class="chip" type="button" data-page="a">Use this page</button>
              <button class="chip" type="button" data-file="a">Choose a file…</button>
              <input type="file" data-picker="a" hidden>
            </div>
            <button class="drop" type="button" data-drop="a">Drop a PDF or text file here</button>
          </div>
          <div class="side" data-side="b">
            <div class="side-head"><span class="tag">B</span><span class="picked" data-name="b">Nothing loaded</span></div>
            <textarea data-input="b" spellcheck="false" aria-label="Document B" placeholder="Paste version B, or drop a text file or PDF"></textarea>
            <div class="side-foot">
              <button class="chip" type="button" data-file="b">Choose a file…</button>
              <input type="file" data-picker="b" hidden>
            </div>
            <button class="drop" type="button" data-drop="b">Drop a PDF or text file here</button>
          </div>
        </div>
        <div class="options" role="group" aria-label="Ignore when comparing">
          <label><input type="checkbox" data-ignore="space" checked> Whitespace</label>
          <label><input type="checkbox" data-ignore="case" checked> Case</label>
          <label><input type="checkbox" data-ignore="furniture" checked> Page furniture</label>
          <label><input type="checkbox" data-ignore="money" checked> Currency format</label>
        </div>
        <p class="status" data-status role="status" aria-live="polite">Both sides stay in this tab. Text files and PDFs are read here; a scan without a text layer cannot be compared.</p>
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

  const fill = (side, text, name, note) => {
    (side === "a" ? inputA : inputB).value = text;
    names[side].textContent = name;
    say(note);
  };

  const readPdfBytes = async (bytes, name, side) => {
    say(`Reading ${name}…`);
    const parsed = await pdfText(bytes).catch(() => null);
    if (!parsed) {
      say(`${name} could not be read as a PDF.`, "error");
      return false;
    }
    if (!parsed.text.trim()) {
      say(
        parsed.encrypted
          ? `${name} is locked. Unlock it, save a copy, then compare that.`
          : `${name} has no text layer, so it reads as a scan. Compare a text PDF, or paste the text.`,
        "error",
      );
      return false;
    }
    const pages = `${parsed.pages} page${parsed.pages === 1 ? "" : "s"}`;
    fill(side, parsed.text, `${name} · ${pages}`, `${name}: ${pages} of text read. Now add the other version.`);
    // The next thing wanted is the other side, so it gets the caret.
    (side === "a" ? inputB : inputA).focus();
    return true;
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
    if (looksPdf(file.name, bytes)) {
      if (bytes.length > 60000000) say(`${file.name} is over 60 MB, too large to read in a tab.`, "error");
      else await readPdfBytes(bytes, file.name, side);
      return;
    }
    if (bytes.subarray(0, 1024).some((byte) => byte === 0)) {
      say(`${file.name} is a binary file, not text. Convert it to text or PDF first.`, "error");
      return;
    }
    const text = new TextDecoder().decode(bytes).replace(/^\ufeff/, "");
    if (!text.trim()) {
      say(`${file.name} is empty.`, "error");
      return;
    }
    fill(side, text, file.name, `${file.name} loaded into ${side.toUpperCase()}.`);
  };

  // A drop from a mail client's attachment is a File, so it needs no folder
  // grant — the whole side is the target, not just the textarea.
  const runDrop = (event, side) => {
    event.preventDefault();
    const transfer = event.dataTransfer;
    const file = transfer?.files?.[0] ?? [...(transfer?.items ?? [])].find((item) => item.kind === "file")?.getAsFile();
    if (file) {
      load(file, side);
      return;
    }
    if (transfer && [...transfer.types].some((type) => /url|string/i.test(type))) {
      say("That drop carried a link, not the file. Save the attachment, then drop the file itself.", "error");
    }
  };

  for (const side of ["a", "b"]) {
    const input = side === "a" ? inputA : inputB;
    const zone = root.querySelector(`[data-side="${side}"]`);
    let depth = 0;
    input.addEventListener("input", () => noteName(side));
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

  /* A PDF opened in Chrome is its own kind of page: the document is empty, so
     there is no page text to read. Chrome also keeps the file from the page,
     but a folder the user has granted stays granted, so the PDF is read by
     name from that folder — and only asked for once. */
  const isPdfTab = document.contentType === "application/pdf";

  const store = (value, key) =>
    new Promise((resolve) => {
      let request;
      try {
        const open = indexedDB.open("bl-compare", 1);
        open.onupgradeneeded = () => open.result.createObjectStore("handles");
        open.onerror = () => resolve(undefined);
        open.onsuccess = () => {
          try {
            const tx = open.result.transaction("handles", value === undefined ? "readonly" : "readwrite");
            const table = tx.objectStore("handles");
            request = value === undefined ? table.get(key) : table.put(value, key);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => resolve(undefined);
          } catch {
            resolve(undefined);
          }
        };
      } catch {
        resolve(undefined);
      }
    });

  const permitted = async (handle) => {
    const ask = { mode: "read" };
    try {
      if ((await handle.queryPermission(ask)) === "granted") return true;
      return (await handle.requestPermission(ask)) === "granted";
    } catch {
      return false;
    }
  };

  const folderFile = async (name, pick) => {
    const saved = await store(undefined, "folder");
    if (saved) {
      try {
        if (await permitted(saved)) return await (await saved.getFileHandle(name)).getFile();
      } catch { /* the folder moved, or no longer holds this file */ }
    }
    if (!pick || !window.showDirectoryPicker) return null;
    const picked = await window.showDirectoryPicker({ id: "bl-compare-pdf", mode: "read" });
    await store(picked, "folder");
    return await (await picked.getFileHandle(name)).getFile();
  };

  const readThisPdf = async () => {
    const name = pdfName(location.href);
    if (!name) {
      say("This tab is a PDF, but its name could not be read. Choose the file instead.", "error");
      pickers.a.click();
      return;
    }
    say(`This tab is ${name}. Choose the folder that holds it, then Allow; Chrome reads this PDF from that folder from now on.`);
    let file = null;
    try {
      file = await folderFile(name, true);
    } catch { /* the folder picker was dismissed */ }
    if (!file) {
      say(`A bookmarklet cannot read the PDF this tab is showing. Grant the folder that holds ${name} once — Chrome refuses some folders, so pick the one the PDF sits in — or choose the PDF itself.`, "error");
      return;
    }
    await load(file, "a");
  };

  root.querySelector('[data-page="a"]').addEventListener("click", () => {
    if (isPdfTab) {
      readThisPdf();
      return;
    }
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
  if (isPdfTab) {
    root.querySelector('[data-page="a"]').textContent = "Read this PDF";
    readThisPdf();
  } else inputA.focus();
})();
