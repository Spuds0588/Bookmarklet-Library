/**
 * @name 📧 Extract All Emails from Page
 * @category text
 * @description Collect every email address on the page, with the name, company and phone that repeat beside it, as a table you can copy or download.
 * @tags email, extract, contacts, csv, vcard, scrape, copy
 * @traits offline, self-contained, no-cors, private-safe
 * @added 2026-10-27
 * @featured false
 * @author Community snippet
 * @credit https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions
 */
(() => {
  const ID = "bl-emails-host";

  // Addresses are read from rendered text, mailto anchors, Cloudflare's two
  // obfuscation forms, microdata and JSON-LD, then grouped by the block that
  // repeats around them. Everything above the panel is pure so tests can load it.
  const EMAIL = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi;
  const EDGES = /^[\s.,;:<>()[\]"'`]+|[\s.,;:<>()[\]"'`]+$/g;
  // A file name reads like an address after an @: logo@2x.png, icon@3x.webp.
  const FILE_TLD = /\.(png|jpe?g|gif|svg|webp|avif|ico|bmp|css|js|mjs|json|map|woff2?|ttf|otf|eot|mp[34]|webm|mov|wav|pdf|zip|gz|rar|7z|docx?|xlsx?|pptx?|txt|csv|html?)$/i;
  // A newsletter form ships a placeholder in its email field; nobody reads it.
  const PLACEHOLDER = /@(?:example\.(?:com|org|net)|(?:company|domain|email|yourdomain|website|test|mysite|site)\.(?:com|org|net))$/i;
  const trimEdges = (value) => String(value ?? "").replace(EDGES, "");

  const normaliseEmail = (raw) => {
    let value = String(raw ?? "").trim().replace(/^mailto:/i, "");
    try {
      value = decodeURIComponent(value);
    } catch {}
    value = trimEdges(value.split("?")[0].split("#")[0].replace(/\s+/g, "")).toLowerCase();
    if (FILE_TLD.test(value) || PLACEHOLDER.test(value)) return "";
    // The TLD is letters or punycode; "pkg@1.2.3" and "@media" are not addresses.
    if (!/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,24}$/.test(value)) return "";
    return value;
  };

  // "dana [at] northwind [dot] example" is a real convention on small sites.
  const unmask = (text) =>
    String(text ?? "")
      .replace(/&#64;|&commat;/gi, "@")
      .replace(/\s*[[({]\s*(?:at|@)\s*[\])}]\s*/gi, "@")
      .replace(/\s*[[({]\s*(?:dot|\.)\s*[\])}]\s*/gi, ".");

  const emailsIn = (text) => {
    const source = unmask(text);
    return [...source.matchAll(EMAIL)].map((match) => normaliseEmail(match[0])).filter(Boolean);
  };

  // Cloudflare writes hex: the first byte is the key, each later pair is XORed
  // with it. The attribute form wraps a <span>, the href form wraps a link.
  const decodeCfEmail = (value) => {
    const hex = String(value ?? "").trim();
    if (hex.length < 4 || hex.length % 2 || /[^0-9a-f]/i.test(hex)) return "";
    const key = parseInt(hex.slice(0, 2), 16);
    let out = "";
    for (let index = 2; index < hex.length; index += 2) out += String.fromCharCode(parseInt(hex.slice(index, index + 2), 16) ^ key);
    return out;
  };

  // A phone is one run of digits with its separators, so a five-digit last group
  // ("+47 241 39402") stays whole. Groups are 2–4 digits, but real numbers use 5
  // and single digits too, and cutting one is worse than reading it whole.
  const PHONE = /(?:\+|\()?\d[\d \t().\u00a0-]{5,}\d/g;
  // A first-match copy keeps its .index; String.match with /g does not.
  const PHONE_ONE = new RegExp(PHONE.source);
  const PHONE_LABEL = /(?:telephone|phone|tel|call)[^\d+]{0,12}/gi;
  const trimPhone = (value) =>
    value.trim().replace(/^[^\d+(]+/, "").replace(/[\s.,;:-]+$/, "").replace(/\)$/, "").replace(/\s+/g, " ");
  // "503-823-4000 711": a 3-digit group past eleven digits is a relay, not the number.
  const relayStripped = (candidate) =>
    candidate.replace(/\D/g, "").length > 11 ? candidate.replace(/\s\d{3}$/, "").trim() : candidate;
  const usablePhone = (candidate) => {
    const digits = candidate.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) return false;
    if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(candidate)) return false;
    if (/^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}$/.test(candidate)) return false;
    // "2015-2026" is a copyright range, not a phone number. "91203-2336" is a
    // ZIP+4, and "2024 2025" a pair of years.
    if (/^\d{4}\s*[-–—]\s*\d{4}$/.test(candidate)) return false;
    if (/^\d{4}\s+\d{4}$/.test(candidate)) return false;
    if (/^\d{5}-\d{4}$/.test(candidate)) return false;
    return true;
  };
  const phoneIn = (text) => {
    const source = String(text ?? "").replace(EMAIL, " ");
    const extension = (candidate, rest) => {
      const ext = rest.match(/^\s*(?:x|ext\.?|extension)\s*\d{1,6}/i);
      return ext ? `${candidate} ${ext[0].trim()}` : candidate;
    };
    // A "Telephone:" line is this contact's number even when a fax is printed
    // above it, so a labelled run is preferred over the first one on the page.
    for (const label of source.matchAll(PHONE_LABEL)) {
      const start = label.index + label[0].length;
      const rest = source.slice(start, start + 40);
      const hit = rest.match(PHONE_ONE);
      if (!hit) continue;
      const candidate = extension(relayStripped(trimPhone(hit[0].split(",")[0])), rest.slice(hit.index + hit[0].length));
      if (usablePhone(candidate)) return candidate;
    }
    for (const match of source.matchAll(PHONE)) {
      // A comma starts a new fact — "503-823-4000, Relay Service: 711" — so the
      // relay number must not be glued onto the phone.
      // It is also written without the comma: "503-823-4000 711".
      const candidate = extension(relayStripped(trimPhone(match[0].split(",")[0])), source.slice(match.index + match[0].length));
      if (usablePhone(candidate)) return candidate;
    }
    return "";
  };

  const splitName = (value) => {
    const clean = String(value ?? "").replace(/\s+/g, " ").trim();
    if (!clean) return { first: "", last: "" };
    const at = clean.indexOf(" ");
    return at === -1 ? { first: clean, last: "" } : { first: clean.slice(0, at), last: clean.slice(at + 1) };
  };

  // Pages label blocks as well as people. "Press enquiries" belongs in the
  // company/role column; "Important." belongs nowhere.
  const ROLE = /\b(press|security|support|enquir(?:y|ies)|inquir(?:y|ies)|info|information|help|general|contact|media|legal|billing|events|jobs|careers|abuse|privacy|webmasters?|marketing|partnerships?|membership|fundraising|community|education|research|sales|team|office|departments?|divisions?|desk|service|services|admin|administrator|publicity|director|manager|coordinator|engineer|officer|lead|editor|designer|developer|analyst|assistant|specialist|consultant|founder|president|chair|treasurer|secretary|architect|scientist|professor|lecturer|intern|volunteer|owner|partner|counsel|attorney|paralegal|receptionist|dispatcher|relations|resources|communications|affairs|regions?|chapters?|bureaus?|centres?|centers?|programs?|programmes?|magazines?|care|search|universit(?:y|ies)|college|institute|school|academy|foundations?|laborator(?:y|ies)|labs?|inc|llc|ltd|gmbh|corp(?:oration)?|company|group|agency|association|society|council|commission|authority|ministry|federation|alliance|trust|charity|nonprofit|ngo|portals?|dashboards?|donor|newsletters?|donat(?:e|ions?)|shop|store)\b/i;
  const NOISE = /^(important|click|here|read|more|learn|send|us|our|all|this|that|please|note|email|address|mailing|back|next|submit|sign\s*up|subscribe|search|log\s*in|login|menu|home)\b/i;
  // "Contact Blood Donor Care via email" is a link's sentence, not a label.
  const SENTENCE = /\b(?:via|the|your|our|this|that|directly|click|here|email|e-?mail|please|call|visit|portal|dashboard|donor|newsletter)\b/i;
  // Regions, states and countries are printed where a person's name would be.
  const PLACE = /^(?:new|north|south|east|west|central|latin|middle|upper|lower)\s|(?:region|province|county|islands?|republic|states?|city|valley|coast|pacific|atlantic|asia|europe|americas?)$|^(?:puerto rico|hong kong)$/i;
  const clean = (value) => String(value ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();

  // Two or three capitalised words, no punctuation ending, no digits. A single
  // word is too often a button label, so a name needs at least two.
  const isName = (value) => {
    const text = clean(value);
    if (!text || text.length > 56 || /[@\d]/.test(text) || NOISE.test(text) || ROLE.test(text) || PLACE.test(text)) return false;
    if (/[.,:;!?]$/.test(text)) return false;
    // "BOSTON.GOV SEARCH" is a label set in caps; every real name has a lower-case letter.
    if (!/[a-z]/.test(text)) return false;
    return /^\p{Lu}[\p{L}'’.-]*(?:\s+(?:\p{Lu}[\p{L}'’.-]*|\p{Ll}{1,4})){1,2}$/u.test(text);
  };
  const isRole = (value) => {
    const text = clean(value);
    return (
      Boolean(text) &&
      text.length <= 48 &&
      text.split(/\s+/).length <= 5 &&
      !/[@\d]/.test(text) &&
      !/[.,:;!?]$/.test(text) &&
      !SENTENCE.test(text) &&
      ROLE.test(text)
    );
  };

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

  // A number or a name that lands on three or more rows is page furniture — a
  // switchboard, a section title, the first person in a list — not a detail of
  // any one contact. Repeating it would be worse than leaving the cell empty.
  const dropShared = (records, field) => {
    const counts = new Map();
    for (const record of records) if (record[field]) counts.set(record[field], (counts.get(record[field]) ?? 0) + 1);
    return records.map((record) => (record[field] && counts.get(record[field]) > 2 ? { ...record, [field]: "" } : record));
  };
  const dropSharedPhones = (records) => dropShared(records, "phone");
  const dropRepeatedNames = (records) => dropShared(records, "name");

  // A card's first link is often a banner or a "read more", so a link is only
  // trusted when it points back to the address's own organisation.
  const PUBLIC_SUFFIX = /^(?:co|com|org|net|ac|gov|edu|gob|or|ne|go)\.[a-z]{2}$/i;
  const siteOf = (host) => {
    const parts = String(host ?? "").toLowerCase().replace(/^www\./, "").split(".");
    if (parts.length <= 2) return parts.join(".");
    const lastTwo = parts.slice(-2).join(".");
    return PUBLIC_SUFFIX.test(lastTwo) ? parts.slice(-3).join(".") : lastTwo;
  };

  const csvCell = (value) => {
    const text = String(value ?? "");
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const toCsv = (rows) => rows.map((row) => row.map(csvCell).join(",")).join("\r\n");

  // vCard 3.0 is what Google Contacts, Outlook, Apple Contacts and most CRMs
  // import directly, so a list leaves this tool without a column mapping.
  const vcardEscape = (value) => String(value ?? "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  const vcardOf = (records) =>
    records
      .map((record) => {
        const { first, last } = splitName(record.name ?? "");
        return [
          "BEGIN:VCARD",
          "VERSION:3.0",
          `FN:${vcardEscape(record.name || record.email)}`,
          record.name ? `N:${vcardEscape(last)};${vcardEscape(first)};;;` : "",
          record.company ? `ORG:${vcardEscape(record.company)}` : "",
          record.phone ? `TEL;TYPE=WORK,VOICE:${vcardEscape(record.phone)}` : "",
          `EMAIL;TYPE=INTERNET:${record.email}`,
          record.link ? `URL:${vcardEscape(record.link)}` : "",
          "END:VCARD",
        ]
          .filter(Boolean)
          .join("\r\n");
      })
      .join("\r\n");

  if (globalThis.__BL_TEST__) {
    globalThis.__BL_TEST__.emails = { emailsIn, normaliseEmail, unmask, decodeCfEmail, phoneIn, splitName, isName, isRole, siteOf, dedupe, dropSharedPhones, dropRepeatedNames, toCsv, vcardOf };
    return;
  }

  const textOf = (element) => (element ? clean(element.innerText || element.textContent) : "");
  const skip = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "SVG", "CANVAS", "TEXTAREA", "SELECT", "OPTION"]);
  // h1 and h2 are page and section titles — "Staff and Board", "GNU's Who" — so
  // they are never a person. A name inside a card is h3 or lower, or bold text.
  const NAME_SELECTORS = ['[itemprop="name"]', "h3", "h4", "h5", "h6", "strong", "b"];
  const COMPANY_SELECTORS = ['[itemprop="worksFor"]', '[itemprop="jobTitle"]', '[itemprop="affiliation"]', '[class*="company" i]', '[class*="organisation" i]', '[class*="organization" i]', '[class*="employer" i]', '[class*="job-title" i]'];
  const COMPANY_LABEL = /^(company|organi[sz]ation|employer|role|title|job title|position)\b/i;
  const NAME_LABEL = /^(name|contact|person|full name|owner|author)\b/i;
  const RECORD_TAGS = "tr,li,article,address";
  const addressesIn = (element) =>
    new Set([...emailsIn(element.innerText || element.textContent || ""), ...[...element.querySelectorAll('a[href^="mailto:" i]')].map((a) => normaliseEmail(a.getAttribute("href"))).filter(Boolean)]).size;

  // The block one person occupies: a table row, a list item, an address block,
  // or the outermost repeating ancestor that has not swallowed its neighbours.
  function recordFor(node) {
    const tagged = node.closest?.(RECORD_TAGS);
    if (tagged) return tagged;
    const candidates = [];
    let element = node.parentElement;
    for (let depth = 0; element && depth < 6; depth += 1, element = element.parentElement) {
      const parent = element.parentElement;
      if (!parent || parent === document.body) break;
      const shape = `${element.tagName}.${element.className}`;
      const twins = [...parent.children].filter((child) => `${child.tagName}.${child.className}` === shape).length;
      if (twins > 1 && parent.children.length <= 40) candidates.push(element);
    }
    // Outermost wins, unless it holds several contacts; then the inner block is
    // the record and a page-wide switchboard phone stays out of every row.
    for (let index = candidates.length - 1; index >= 0; index -= 1) if (addressesIn(candidates[index]) <= 2) return candidates[index];
    if (candidates.length) return candidates[0];
    // Nothing repeats. Take the smallest ancestor that still reads as one
    // contact, so a wrapper holding the page heading is not the record.
    let small = node.nodeType === 1 ? node : node.parentElement;
    for (let walk = small?.parentElement; walk && walk !== document.body; walk = walk.parentElement) {
      if (clean(walk.innerText || walk.textContent || "").length > 180) break;
      small = walk;
    }
    return small ?? document.body;
  }

  // A header row turns a table into repeating attributes: the label says which
  // cell is the name, instead of guessing from its shape.
  function labelFor(cell) {
    const row = cell.closest("tr");
    const table = row?.closest("table");
    const header = table?.tHead?.rows?.[0] ?? table?.rows?.[0];
    if (!row || !header || header === row) return "";
    return clean(header.cells[cell.cellIndex]?.innerText).toLowerCase();
  }

  function fromLabel(record, pattern) {
    for (const cell of record.querySelectorAll("td,dd,span,div")) {
      const labelled = labelFor(cell);
      const label = labelled || clean(cell.previousElementSibling?.innerText).toLowerCase();
      if (!label || !pattern.test(label)) continue;
      // A dd holds its own value; a span or td after a label holds the next one.
      const value = labelled || cell.tagName === "DD" ? textOf(cell) : textOf(cell.nextElementSibling ?? cell);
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

  // A contact's name often sits in the sibling above the address — FSF writes
  // <h3>Name, Title</h3> followed by <p><b>address</b></p> — so it is looked for
  // there when the block itself holds nothing but the address.
  function nearbyPerson(record) {
    let node = record;
    for (let step = 0; step < 3; step += 1) {
      const prev = node.previousElementSibling;
      if (!prev || addressesIn(prev) > 0) break;
      const inner = prev.querySelector?.("h3,h4,h5,h6,strong,b");
      for (const text of [textOf(prev), inner ? textOf(inner) : ""]) {
        if (!text) continue;
        const parts = text.split(",");
        const head = parts[0].trim();
        const tail = parts.slice(1).join(",").trim();
        const name = isName(text) ? text : isName(head) ? head : "";
        if (name) return { name, role: isRole(tail) ? tail : "" };
      }
      node = prev;
    }
    return { name: "", role: "" };
  }

  function linkFor(record, email) {
    const site = siteOf(String(email ?? "").split("@")[1]);
    if (!site) return "";
    for (const anchor of record.querySelectorAll('a[href^="http"]')) {
      try {
        if (siteOf(new URL(anchor.href).hostname) === site) return anchor.href;
      } catch {}
    }
    return "";
  }

  function fieldsFor(record, hit) {
    const node = hit.node;
    const anchorText = node?.tagName === "A" ? textOf(node) : "";
    const labelled = clean(node?.getAttribute?.("aria-label") || node?.getAttribute?.("title") || "");
    const stripped = labelled.replace(/^(?:e-?mail|contact|send (?:an )?e-?mail to|write to)\s*:?\s*/i, "");
    // A block holding several addresses is a list, not one contact: nothing
    // inside it can be trusted to belong to this row, so only the address and
    // the phone stay. This is what stops a whole page borrowing one name.
    const single = addressesIn(record) <= 2;
    const candidates = single
      ? [anchorText, stripped, labelled, hit.name, firstText(record, NAME_SELECTORS), fromLabel(record, NAME_LABEL)].filter(Boolean)
      : [];
    const near = candidates.some(isName) ? { name: "", role: "" } : nearbyPerson(record);
    return {
      name: candidates.find(isName) ?? near.name,
      company: fromLabel(record, COMPANY_LABEL) || firstText(record, COMPANY_SELECTORS) || candidates.find(isRole) || near.role || "",
      phone: phoneIn(record.innerText || record.textContent || "") || clean(hit.phone ?? ""),
      link: linkFor(record, hit.email),
    };
  }

  function collect() {
    const hits = [];
    const push = (email, node, extra) => email && hits.push({ email, node, ...extra });
    for (const anchor of document.querySelectorAll('a[href^="mailto:" i]')) {
      const href = anchor.getAttribute("href") ?? "";
      for (const part of href.replace(/^mailto:/i, "").split(/[?]/)[0].split(/[,;]/)) push(normaliseEmail(part), anchor);
    }
    for (const holder of document.querySelectorAll("[data-cfemail]")) push(normaliseEmail(decodeCfEmail(holder.getAttribute("data-cfemail"))), holder);
    // Cloudflare's other form is a link to /cdn-cgi/l/email-protection#<hex>.
    for (const anchor of document.querySelectorAll('a[href*="cdn-cgi/l/email-protection#"]')) {
      const hash = (anchor.getAttribute("href") ?? "").split("#")[1] ?? "";
      push(normaliseEmail(decodeCfEmail(hash)), anchor);
    }
    for (const field of document.querySelectorAll('[itemprop="email"], input[type="email"]')) {
      push(normaliseEmail(field.getAttribute("content") || field.value || textOf(field)), field);
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) =>
        /@|[[(]\s*at\s*[\])]/i.test(node.nodeValue ?? "") && !skip.has(node.parentElement?.tagName ?? "") && !node.parentElement?.closest('a[href^="mailto:" i]')
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_SKIP,
    });
    for (let node; (node = walker.nextNode()); ) for (const email of emailsIn(node.nodeValue)) push(email, node.parentElement);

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

  const records = dropRepeatedNames(
    dropSharedPhones(
      dedupe(
        collect().map((hit) => {
          const fields = fieldsFor(recordFor(hit.node), hit);
          return { email: hit.email, name: hit.name || fields.name, company: hit.company || fields.company, phone: hit.phone || fields.phone, link: fields.link };
        }),
      ),
    ),
  );
  document.getElementById(ID)?.remove();
  if (!records.length) {
    alert("No email addresses found on this page.");
    return;
  }

  const host = document.createElement("div");
  host.id = ID;
  host.style.cssText = "position:fixed;inset:0;z-index:2147483647";
  const root = host.attachShadow({ mode: "open" });
  const rowsOf = () =>
    records.map((record, index) => {
      const row = root.querySelector(`[data-row="${index}"]`);
      const { first, last } = splitName(row.querySelector('[data-field="name"]').value);
      return {
        checked: row.querySelector("input[type=checkbox]").checked,
        cells: [record.email, first, last, row.querySelector('[data-field="company"]').value, record.phone, record.link],
      };
    });
  const picked = () => rowsOf().filter((row) => row.checked);
  const csvOf = () => toCsv([["Email", "First", "Last", "Company", "Phone", "Link"], ...picked().map((row) => row.cells)]);
  const vcfOf = () => vcardOf(picked().map((row) => ({ email: row.cells[0], name: [row.cells[1], row.cells[2]].filter(Boolean).join(" "), company: row.cells[3], phone: row.cells[4], link: row.cells[5] })));
  const addressesOf = () => picked().map((row) => row.cells[0]).join(", ");

  const named = records.filter((record) => record.name).length;
  root.innerHTML = `<style>
    :host{color-scheme:light dark;font:14px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
    *{box-sizing:border-box}
    .scrim{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:22px;background:rgba(0,0,0,.52)}
    .panel{width:min(880px,100%);max-height:min(780px,calc(100vh - 44px));display:flex;flex-direction:column;background:#fff;color:#111;border:1px solid #111;box-shadow:0 24px 80px rgba(0,0,0,.35)}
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
    td.email[data-seen]::after{content:attr(data-seen);margin-left:6px;font:10px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.45;font-weight:400}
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
        <p class="status" role="status" aria-live="polite">Edit a name or company before copying; only ticked rows are exported. CSV maps to platform import columns, vCard imports into any address book.</p>
      </div>
      <footer>
        <button class="toggle" type="button" data-toggle>Deselect all</button>
        <div class="actions">
          <button class="btn" type="button" data-copy="addresses">Copy addresses</button>
          <button class="btn" type="button" data-download="vcf">Download .vcf</button>
          <button class="btn" type="button" data-download="csv">Download .csv</button>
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
    // The count is decoration, not text: ::after keeps it out of a selection.
    if (record.seen > 1) email.dataset.seen = `×${record.seen}`;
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
  const save = (text, extension, type) => {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `contacts-${location.hostname || "page"}.${extension}`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  root.querySelector(".close").addEventListener("click", close);
  root.querySelector(".scrim").addEventListener("click", (event) => {
    if (event.target === root.querySelector(".scrim")) close();
  });
  root.querySelector("[data-download='csv']").addEventListener("click", () => save(csvOf(), "csv", "text/csv;charset=utf-8"));
  root.querySelector("[data-download='vcf']").addEventListener("click", () => save(vcfOf(), "vcf", "text/vcard;charset=utf-8"));
  root.querySelector("[data-copy='csv']").addEventListener("click", () => copy(csvOf(), "CSV", status));
  root.querySelector("[data-copy='addresses']").addEventListener("click", () => copy(addressesOf(), "Addresses", status));
  root.querySelector("[data-toggle]").addEventListener("click", (event) => {
    const boxes = [...root.querySelectorAll("tbody input[type=checkbox]")];
    const target = !boxes.every((input) => input.checked);
    boxes.forEach((input) => (input.checked = target));
    event.target.textContent = target ? "Deselect all" : "Select all";
  });
  root.querySelector("thead input[type=checkbox]").addEventListener("change", (event) => {
    root.querySelectorAll("tbody input[type=checkbox]").forEach((input) => (input.checked = event.target.checked));
  });
  document.addEventListener("keydown", onKey, true);
  (document.body || document.documentElement).appendChild(host);
  root.querySelector("[data-copy='csv']").focus();
})();
