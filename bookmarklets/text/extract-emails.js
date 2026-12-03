/**
 * @name 📧 Extract All Emails from Page
 * @category text
 * @description Collect every email address on the page, with the name, company and phone that repeat beside it, as a table you can copy or download.
 * @tags email, extract, contacts, csv, scrape, copy
 * @traits offline, self-contained, no-cors, private-safe
 * @added 2026-10-27
 * @featured false
 * @author Community snippet
 * @credit https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions
 */
(() => {
  const ID = "bl-emails-host";

  // Addresses are read from rendered text, mailto anchors, Cloudflare-protected
  // spans, microdata and JSON-LD, then grouped by the block that repeats around
  // them. Everything below the DOM section is pure so the tests can load it.
  const EMAIL = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi;
  const EDGES = /^[\s.,;:<>()[\]"'`]+|[\s.,;:<>()[\]"'`]+$/g;
  const trimEdges = (value) => String(value ?? "").replace(EDGES, "");

  // A mailto may carry ?subject=, a percent-encoded address, or surrounding
  // punctuation from the sentence it was written in.
  const normaliseEmail = (raw) => {
    let value = String(raw ?? "").trim().replace(/^mailto:/i, "");
    try {
      value = decodeURIComponent(value);
    } catch {}
    value = trimEdges(value.split("?")[0].split("#")[0].replace(/\s+/g, "")).toLowerCase();
    return /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(value) && /\.[a-z]{2,}$/.test(value) ? value : "";
  };

  const emailsIn = (text) => {
    const source = String(text ?? "").replace(/&#64;|&commat;/gi, "@");
    return [...source.matchAll(EMAIL)].map((match) => normaliseEmail(match[0])).filter(Boolean);
  };

  // Cloudflare's Email Protection writes hex into a data-cfemail attribute: the
  // first byte is the key and every following pair is XORed with it.
  const decodeCfEmail = (value) => {
    const hex = String(value ?? "").trim();
    if (hex.length < 4 || hex.length % 2 || /[^0-9a-f]/i.test(hex)) return "";
    const key = parseInt(hex.slice(0, 2), 16);
    let out = "";
    for (let index = 2; index < hex.length; index += 2) out += String.fromCharCode(parseInt(hex.slice(index, index + 2), 16) ^ key);
    return out;
  };

  const PHONE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?)?\d{3,4}[\s.-]?\d{3,4}(?:[\s.-]?\d{2,4})?(?:\s*(?:x|ext\.?|extension)\s*\d{1,6})?/gi;
  const phoneIn = (text) => {
    const source = String(text ?? "").replace(EMAIL, " ").replace(/\b[a-z]+\.(?:com|org|net|io|co|dev|example)\b/gi, " ");
    for (const match of source.matchAll(PHONE)) {
      const candidate = match[0].trim().replace(/\s+/g, " ");
      const digits = candidate.replace(/\D/g, "");
      if (digits.length < 7 || digits.length > 15) continue;
      if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(candidate)) continue;
      return candidate;
    }
    return "";
  };

  const splitName = (value) => {
    const clean = String(value ?? "").replace(/\s+/g, " ").trim();
    if (!clean) return { first: "", last: "" };
    const at = clean.indexOf(" ");
    return at === -1 ? { first: clean, last: "" } : { first: clean.slice(0, at), last: clean.slice(at + 1) };
  };

  // One row per address. A second sighting fills the blanks it can and is
  // counted, so a name found in a footer can complete a row from a byline.
  const dedupe = (records) => {
    const byEmail = new Map();
    for (const record of records) {
      if (!record?.email) continue;
      const seen = byEmail.get(record.email);
      if (!seen) {
        byEmail.set(record.email, { ...record, seen: 1 });
        continue;
      }
      seen.seen += 1;
      for (const field of ["name", "company", "phone", "link"]) if (!seen[field] && record[field]) seen[field] = record[field];
    }
    return [...byEmail.values()];
  };

  const csvCell = (value) => {
    const text = String(value ?? "");
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const toCsv = (rows) => rows.map((row) => row.map(csvCell).join(",")).join("\r\n");

  if (globalThis.__BL_TEST__) {
    globalThis.__BL_TEST__.emails = { emailsIn, normaliseEmail, decodeCfEmail, phoneIn, splitName, dedupe, toCsv };
    return;
  }

  const clean = (value) => String(value ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  const textOf = (element) => (element ? clean(element.innerText || element.textContent) : "");
  const isName = (text) => Boolean(text) && text.length <= 56 && !/[@\d]/.test(text) && /^[\p{L}][\p{L}'’.-]*(?:\s+[\p{L}][\p{L}'’.-]*){0,3}$/u.test(text);
  const skip = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "SVG", "CANVAS", "TEXTAREA", "SELECT", "OPTION"]);
  const NAME_SELECTORS = ['[itemprop="name"]', 'h1', 'h2', 'h3', 'h4', 'h5', 'strong', 'b'];
  const COMPANY_SELECTORS = ['[itemprop="worksFor"]', '[itemprop="jobTitle"]', '[itemprop="affiliation"]', '[class*="company" i]', '[class*="organisation" i]', '[class*="organization" i]', '[class*="employer" i]', '[class*="job-title" i]'];
  const COMPANY_LABEL = /^(company|organi[sz]ation|employer|role|title|job title|position)\b/i;
  const NAME_LABEL = /^(name|contact|person|full name|owner|author)\b/i;
  const PHONE_LABEL = /^(phone|tel|telephone|mobile|cell|call)\b/i;
  const RECORD_TAGS = "tr,li,article,address,dd,figure";

  // The block a tool should treat as one person: a table row, a list item, an
  // address block, or the nearest ancestor whose siblings look the same.
  function recordFor(node) {
    const tagged = node.closest(RECORD_TAGS);
    if (tagged && tagged.tagName !== "DD") return tagged;
    let element = node.parentElement;
    let best = null;
    for (let depth = 0; element && depth < 6; depth += 1, element = element.parentElement) {
      const parent = element.parentElement;
      if (!parent || parent === document.body) break;
      const shape = `${element.tagName}.${element.className}`;
      const twins = [...parent.children].filter((child) => `${child.tagName}.${child.className}` === shape).length;
      // Keep climbing: the card that repeats is a better record than the
      // paragraph inside it, which repeats only because the card has two.
      if (twins > 1 && parent.children.length <= 40) best = element;
    }
    return best ?? node.closest("p,div,section") ?? node.parentElement ?? document.body;
  }

  // Column labels turn a repeating row into repeating attributes: the header
  // says which cell is the name, rather than guessing from its shape.
  function labelFor(cell) {
    const row = cell.closest("tr");
    const table = row?.closest("table");
    if (!row || !table) return "";
    const header = table.tHead?.rows?.[0] ?? table.rows[0];
    if (!header || header === row) return "";
    return clean(header.cells[cell.cellIndex]?.innerText).toLowerCase();
  }

  function fromLabel(record, pattern) {
    for (const cell of record.querySelectorAll("td,dd,span,div")) {
      const label = labelFor(cell) || clean(cell.previousElementSibling?.innerText).toLowerCase();
      if (!label || !pattern.test(label)) continue;
      const value = labelFor(cell) ? textOf(cell) : textOf(cell.nextElementSibling ?? cell);
      if (value && !emailsIn(value).length) return value;
    }
    return "";
  }

  function firstText(record, selectors) {
    for (const selector of selectors) {
      for (const element of record.querySelectorAll(selector)) {
        const text = textOf(element);
        if (text) return text;
      }
    }
    return "";
  }

  function linkFor(record) {
    for (const anchor of record.querySelectorAll('a[href^="http"]')) {
      const href = anchor.getAttribute("href") ?? "";
      if (/^https?:/i.test(href)) return href;
    }
    return "";
  }

  function fieldsFor(record, hit) {
    const anchorName = hit.node?.tagName === "A" ? textOf(hit.node) : "";
    const guess = [anchorName, hit.name, firstText(record, NAME_SELECTORS), fromLabel(record, NAME_LABEL)].find(isName) ?? "";
    const company = fromLabel(record, COMPANY_LABEL) || firstText(record, COMPANY_SELECTORS);
    const phone = phoneIn(record.innerText || record.textContent || "");
    return { name: guess, company, phone, link: linkFor(record) };
  }

  function collect() {
    const hits = [];
    const seen = new Set();
    const push = (email, node, name) => {
      if (!email || seen.has(`${email}:${hits.length}`)) return;
      hits.push({ email, node, name: name ?? "" });
    };
    for (const anchor of document.querySelectorAll('a[href^="mailto:" i]')) {
      const email = normaliseEmail(anchor.getAttribute("href"));
      if (email) push(email, anchor, "");
    }
    for (const holder of document.querySelectorAll("[data-cfemail]")) {
      const email = normaliseEmail(decodeCfEmail(holder.getAttribute("data-cfemail")));
      if (email) push(email, holder, "");
    }
    for (const field of document.querySelectorAll('[itemprop="email"], input[type="email"]')) {
      const email = normaliseEmail(field.getAttribute("content") || field.value || textOf(field));
      if (email) push(email, field, "");
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) =>
        node.nodeValue?.includes("@") && !skip.has(node.parentElement?.tagName ?? "") && !node.parentElement?.closest("a[href^='mailto:' i]")
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_SKIP,
    });
    for (let node; (node = walker.nextNode()); ) for (const email of emailsIn(node.nodeValue)) push(email, node.parentElement, "");

    for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
      let data;
      try {
        data = JSON.parse(script.textContent);
      } catch {
        continue;
      }
      const walk = (value) => {
        if (!value || typeof value !== "object") return;
        if (Array.isArray(value)) return value.forEach(walk);
        const email = normaliseEmail(value.email ?? "");
        if (email && !hits.some((hit) => hit.email === email)) {
          const name = clean([value.givenName, value.familyName].filter(Boolean).join(" ") || value.name || "");
          hits.push({ email, node: script, name: isName(name) ? name : "", phone: clean(value.telephone ?? ""), company: clean(value.worksFor?.name ?? value.jobTitle ?? "") });
        }
        Object.values(value).forEach(walk);
      };
      walk(data);
    }
    return hits;
  }

  const copy = async (text, label, status) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.cssText = "position:fixed;left:-9999px;top:0";
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {}
      area.remove();
      if (!ok) {
        status.textContent = `Could not copy ${label}. Select the rows and copy them by hand.`;
        status.dataset.kind = "error";
        return;
      }
    }
    status.textContent = `${label} copied to the clipboard.`;
    status.dataset.kind = "ok";
  };

  const records = dedupe(
    collect().map((hit) => {
      const fields = fieldsFor(recordFor(hit.node), hit);
      return {
        email: hit.email,
        name: hit.name || fields.name,
        company: hit.company || fields.company,
        phone: hit.phone || fields.phone,
        link: fields.link,
      };
    }),
  );
  document.getElementById(ID)?.remove();
  if (!records.length) {
    alert("No email addresses found on this page.");
    return;
  }

  const rowsOf = () =>
    records.map((record, index) => {
      const row = host.shadowRoot.querySelector(`[data-row="${index}"]`);
      const name = row.querySelector('[data-field="name"]').value;
      const company = row.querySelector('[data-field="company"]').value;
      const { first, last } = splitName(name);
      return { checked: row.querySelector("input[type=checkbox]").checked, cells: [record.email, first, last, company, record.phone, record.link] };
    });
  const csvOf = () => toCsv([["Email", "First", "Last", "Company", "Phone", "Link"], ...rowsOf().filter((row) => row.checked).map((row) => row.cells)]);
  const addressesOf = () => rowsOf().filter((row) => row.checked).map((row) => row.cells[0]).join(", ");

  const host = document.createElement("div");
  host.id = ID;
  host.style.cssText = "position:fixed;inset:0;z-index:2147483647";
  const root = host.attachShadow({ mode: "open" });
  const named = records.filter((record) => record.name).length;
  root.innerHTML = `<style>
    :host{color-scheme:light dark;font:14px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
    *{box-sizing:border-box}
    .scrim{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:22px;background:rgba(0,0,0,.52)}
    .panel{width:min(860px,100%);max-height:min(780px,calc(100vh - 44px));display:flex;flex-direction:column;background:#fff;color:#111;border:1px solid #111;box-shadow:0 24px 80px rgba(0,0,0,.35)}
    @media(prefers-color-scheme:dark){.panel{background:#111;color:#f5f5f5;border-color:#f5f5f5}.scrim{background:rgba(0,0,0,.72)}}
    header{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:18px 20px 14px;border-bottom:1px solid #bbb}
    @media(prefers-color-scheme:dark){header{border-color:#3a3a3a}}
    .kicker{margin:0 0 4px;font:10px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;opacity:.62}
    h2{margin:0;font-size:20px;line-height:1.2;font-weight:600}
    button{font:inherit}
    .close{width:32px;height:32px;flex:none;border:1px solid #bbb;background:transparent;color:inherit;font-size:20px;line-height:1;cursor:pointer}
    .body{padding:14px 20px 8px;overflow:auto;display:flex;flex-direction:column;gap:10px}
    .meta{font:11px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.62}
    table{width:100%;border-collapse:collapse;font-size:12px}
    th{text-align:left;font:10px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;opacity:.62;padding:0 8px 6px 0;border-bottom:1px solid #bbb;white-space:nowrap}
    @media(prefers-color-scheme:dark){th{border-color:#3a3a3a}}
    td{padding:6px 8px 6px 0;border-bottom:1px solid #eee;vertical-align:top}
    @media(prefers-color-scheme:dark){td{border-color:#262626}}
    td.email{font-weight:600;white-space:nowrap}
    .seen{margin-left:6px;font:10px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.5}
    input[type=text]{width:100%;min-width:80px;padding:4px 6px;border:1px solid #d5d5d5;background:transparent;color:inherit;font:inherit}
    input[type=text]:hover{border-color:#bbb}
    @media(prefers-color-scheme:dark){input[type=text]{border-color:#3a3a3a}input[type=text]:hover{border-color:#777}}
    .quiet{white-space:nowrap;font:11px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.7;max-width:190px;overflow:hidden;text-overflow:ellipsis}
    .status{min-height:17px;font-size:12px;opacity:.68}.status[data-kind=ok]{color:#086b3a;opacity:1}.status[data-kind=error]{color:#a11;opacity:1}
    @media(prefers-color-scheme:dark){.status[data-kind=ok]{color:#7ee2a8}.status[data-kind=error]{color:#ff8d8d}}
    footer{padding:12px 20px 18px;border-top:1px solid #bbb;display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center}
    @media(prefers-color-scheme:dark){footer{border-color:#3a3a3a}}
    .actions{display:flex;flex-wrap:wrap;gap:8px}
    .btn{border:1px solid #bbb;background:transparent;color:inherit;padding:8px 12px;font-size:12px;font-weight:600;cursor:pointer}
    .btn:hover{border-color:currentColor}
    .primary{background:#111;border-color:#111;color:#fff}
    @media(prefers-color-scheme:dark){.primary{background:#f5f5f5;border-color:#f5f5f5;color:#111}}
    .toggle{font:11px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.7;cursor:pointer;background:none;border:0;color:inherit;text-decoration:underline}
    @media(max-width:640px){.scrim{padding:10px}.panel{max-height:calc(100vh - 20px)}header,.body,footer{padding-left:12px;padding-right:12px}.hide-small{display:none}}
  </style>
  <div class="scrim">
    <section class="panel" role="dialog" aria-modal="true" aria-labelledby="bl-emails-title">
      <header>
        <div><p class="kicker">Contacts on this page</p><h2 id="bl-emails-title">Extract All Emails from Page</h2></div>
        <button class="close" type="button" aria-label="Close">×</button>
      </header>
      <div class="body">
        <p class="meta">${records.length} address${records.length === 1 ? "" : "es"} · ${named} with a name · names split at the first space for CSV</p>
        <table>
          <thead><tr><th><input type="checkbox" checked aria-label="Select all" /></th><th>Email</th><th>Name</th><th class="hide-small">Company / role</th><th class="hide-small">Phone</th><th class="hide-small">Link</th></tr></thead>
          <tbody></tbody>
        </table>
        <p class="status" role="status" aria-live="polite">Edit a name or company before copying; only ticked rows are exported.</p>
      </div>
      <footer>
        <button class="toggle" type="button" data-toggle>Deselect all</button>
        <div class="actions">
          <button class="btn" type="button" data-copy="addresses">Copy addresses</button>
          <button class="btn" type="button" data-download>Download .csv</button>
          <button class="btn primary" type="button" data-copy="csv">Copy CSV</button>
        </div>
      </footer>
    </section>
  </div>`;

  const body = root.querySelector("tbody");
  const status = root.querySelector(".status");
  for (const [index, record] of records.entries()) {
    const row = document.createElement("tr");
    row.dataset.row = String(index);
    const tick = document.createElement("td");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = true;
    box.setAttribute("aria-label", `Include ${record.email}`);
    tick.appendChild(box);
    row.appendChild(tick);
    const email = document.createElement("td");
    email.className = "email";
    email.textContent = record.email;
    if (record.seen > 1) {
      const badge = document.createElement("span");
      badge.className = "seen";
      badge.textContent = `×${record.seen}`;
      email.appendChild(badge);
    }
    row.appendChild(email);
    for (const [field, value] of [["name", record.name], ["company", record.company]]) {
      const cell = document.createElement("td");
      const input = document.createElement("input");
      input.type = "text";
      input.value = value ?? "";
      input.dataset.field = field;
      input.placeholder = field === "name" ? "add a name" : "add a company";
      input.setAttribute("aria-label", `${field} for ${record.email}`);
      cell.appendChild(input);
      if (field === "company") cell.className = "hide-small";
      row.appendChild(cell);
    }
    const phone = document.createElement("td");
    phone.className = "quiet hide-small";
    phone.textContent = record.phone || "—";
    row.appendChild(phone);
    const link = document.createElement("td");
    link.className = "quiet hide-small";
    if (record.link) {
      const anchor = document.createElement("a");
      anchor.href = record.link;
      anchor.target = "_blank";
      anchor.rel = "noreferrer";
      anchor.textContent = record.link;
      anchor.style.color = "inherit";
      link.appendChild(anchor);
    } else link.textContent = "—";
    row.appendChild(link);
    body.appendChild(row);
  }

  const close = () => {
    document.removeEventListener("keydown", onKey, true);
    host.remove();
  };
  const onKey = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  };
  const download = () => {
    const blob = new Blob([csvOf()], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `contacts-${location.hostname || "page"}.csv`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  root.querySelector(".close").addEventListener("click", close);
  root.querySelector(".scrim").addEventListener("click", (event) => {
    if (event.target === root.querySelector(".scrim")) close();
  });
  root.querySelector("[data-download]").addEventListener("click", download);
  root.querySelector("[data-copy='csv']").addEventListener("click", () => copy(csvOf(), "CSV", status));
  root.querySelector("[data-copy='addresses']").addEventListener("click", () => copy(addressesOf(), "Addresses", status));
  root.querySelector("[data-toggle]").addEventListener("click", (event) => {
    const boxes = [...root.querySelectorAll("tbody input[type=checkbox]")];
    const target = !boxes.every((box) => box.checked);
    boxes.forEach((box) => (box.checked = target));
    event.target.textContent = target ? "Deselect all" : "Select all";
  });
  root.querySelector("thead input[type=checkbox]").addEventListener("change", (event) => {
    root.querySelectorAll("tbody input[type=checkbox]").forEach((box) => (box.checked = event.target.checked));
  });
  document.addEventListener("keydown", onKey, true);
  (document.body || document.documentElement).appendChild(host);
  root.querySelector("[data-copy='csv']").focus();
})();
