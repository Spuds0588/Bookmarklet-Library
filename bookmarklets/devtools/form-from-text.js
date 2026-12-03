/**
 * @name ⌨️ Fill Form from a List
 * @category devtools
 * @description Paste a block of Label: value lines and fill the matching fields on this page, without retyping them one at a time.
 * @tags form, fill, paste, data entry, portal, crm, insurance, mortgage
 * @traits offline, self-contained, no-cors, private-safe
 * @added 2026-12-03
 * @featured false
 */
(() => {
  const ID = "bl-form-list-host";
  const STORE = "bl:filllist";

  // One entry per line. A colon, tab, pipe or equals sign ends the label; the
  // rest is the value, taken as written because that is what the other system
  // wants to receive.
  const parseBlock = (text) => {
    const entries = [];
    for (const raw of String(text ?? "").replace(/\r\n?/g, "\n").split("\n")) {
      const line = raw.replace(/\s+$/, "");
      if (!line.trim() || /^\s*#/.test(line)) continue;
      const match = /^\s*([^:=\t|]{1,80}?)\s*(?::|\t|\||=)\s*(.*)$/.exec(line);
      if (!match) continue;
      const label = match[1].trim();
      const value = match[2].trim().replace(/^"(.*)"$/s, "$1").replace(/^'(.*)'$/s, "$1");
      if (!label || !value) continue;
      entries.push({ label, value });
    }
    return entries;
  };

  // Field labels differ in punctuation, case and required marks between two
  // systems; compare them on letters, digits and single spaces only.
  const labelKey = (value) =>
    String(value ?? "")
      .toLowerCase()
      .replace(/\(.*?\)|\[.*?\]/g, " ")
      .replace(/[*:•]/g, " ")
      .replace(/\b(required|optional)\b/g, " ")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();

  const planFill = (entries, fields) => {
    const byKey = new Map();
    for (const field of fields) {
      for (const key of field.keys) {
        if (!key) continue;
        if (!byKey.has(key)) byKey.set(key, field);
      }
    }
    const used = new Set();
    const matched = [];
    const missed = [];
    for (const entry of entries) {
      const key = labelKey(entry.label);
      let field = key ? byKey.get(key) : null;
      if (!field && key.length >= 3) {
        // Fall back to the closest containing label ("Borrower Email Address"
        // against "Email"), shortest field label first so it is deterministic.
        const candidates = fields
          .filter((item) => !used.has(item.index) && item.keys.some((itemKey) => itemKey && (itemKey.includes(key) || key.includes(itemKey))))
          .sort((a, b) => a.weight - b.weight);
        field = candidates[0] || null;
      }
      if (field && !used.has(field.index)) {
        used.add(field.index);
        matched.push({ index: field.index, label: entry.label, value: entry.value });
      } else {
        missed.push(entry);
      }
    }
    return { matched, missed };
  };

  // A <select> inside its label contributes every option to that label's text
  // ("Dropdown\nOpen this select menu\nOne\nTwo\nThree"), which stops the label
  // matching the field it names and lets a neighbouring input win instead. Only
  // the label's own words count.
  const labelText = (label) => {
    if (!label) return "";
    const copy = label.cloneNode(true);
    for (const nested of copy.querySelectorAll("select, option, input, textarea, button")) nested.remove();
    return copy.textContent;
  };

  const fieldKeys = (element) => {
    const label = element.labels?.[0] || element.closest("label");
    const pieces = [
      labelText(label),
      element.getAttribute("aria-label"),
      element.getAttribute("placeholder"),
      element.getAttribute("name"),
      element.id,
    ];
    const wrapper = element.closest("[class*=field],[class*=form-group],[class*=input]");
    if (wrapper) pieces.push(wrapper.querySelector("label,.label,[class*=label]")?.textContent);
    return [...new Set(pieces.map(labelKey).filter(Boolean))];
  };

  const targetFields = () =>
    [...document.querySelectorAll("input,textarea,select")].filter((element) => {
      if (element.disabled || element.readOnly) return false;
      const type = (element.type || "").toLowerCase();
      return !["file", "submit", "button", "reset", "image", "password", "hidden"].includes(type);
    });

  const describe = () =>
    targetFields().map((element, index) => {
      const keys = fieldKeys(element);
      return { index, keys, weight: Math.min(...keys.map((key) => key.length), 99), element };
    });

  const setValue = (field, value) => {
    if (field.tagName === "SELECT") {
      const option = [...field.options].find((item) => item.value === value || labelKey(item.textContent) === labelKey(value) || labelKey(item.value) === labelKey(value));
      if (!option) return false;
      field.value = option.value;
    } else if (field.type === "checkbox" || field.type === "radio") {
      const checked = /^(true|1|yes|y|on|checked|x)$/i.test(value);
      if (!checked && labelKey(field.value) !== labelKey(value)) return false;
      field.checked = true;
    } else {
      const prototype = field.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
      if (setter) setter.call(field, value);
      else field.value = value;
    }
    // React and Vue listen for the native event, not for a property write.
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
    field.dispatchEvent(new Event("blur", { bubbles: true }));
    return true;
  };

  if (!globalThis.__BL_TEST__) {
    document.getElementById(ID)?.remove();

    const saved = (() => {
      try { return localStorage.getItem(STORE) || ""; } catch { return ""; }
    })();

    const host = document.createElement("div");
    host.id = ID;
    host.style.cssText = "position:fixed;inset:0;z-index:2147483647";
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>
      :host{color-scheme:light dark;font:14px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
      *{box-sizing:border-box}
      .scrim{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:22px;background:rgba(0,0,0,.52)}
      .panel{width:min(660px,100%);max-height:min(800px,calc(100vh - 44px));display:flex;flex-direction:column;background:#fff;color:#111;border:1px solid #111;box-shadow:0 24px 80px rgba(0,0,0,.35)}
      @media(prefers-color-scheme:dark){.panel{background:#111;color:#f5f5f5;border-color:#f5f5f5}.scrim{background:rgba(0,0,0,.72)}}
      header{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:18px 20px 14px;border-bottom:1px solid #bbb}
      @media(prefers-color-scheme:dark){header{border-color:#3a3a3a}}
      .kicker{margin:0 0 4px;font:10px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;opacity:.62}
      h2{margin:0;font-size:20px;line-height:1.2;font-weight:600}
      button{font:inherit}
      .close{width:32px;height:32px;flex:none;border:1px solid #bbb;background:transparent;color:inherit;font-size:20px;line-height:1;cursor:pointer}
      .body{padding:16px 20px 8px;overflow:auto;display:flex;flex-direction:column;gap:12px}
      label.caption{display:flex;flex-direction:column;gap:6px;font:10px/1.3 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.06em;text-transform:uppercase;opacity:.78}
      textarea{min-height:132px;resize:vertical;border:1px solid #bbb;background:transparent;color:inherit;padding:8px 9px;font:11px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;text-transform:none;letter-spacing:0}
      @media(prefers-color-scheme:dark){textarea{border-color:#3a3a3a}}
      .list{list-style:none;margin:0;padding:0;border:1px solid #bbb;max-height:250px;overflow:auto;font:11px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
      @media(prefers-color-scheme:dark){.list{border-color:#3a3a3a}}
      .list li{display:grid;grid-template-columns:minmax(90px,.8fr) minmax(0,1.4fr);gap:8px;padding:7px 10px;border-bottom:1px solid #ddd}
      .list li:last-child{border-bottom:0}
      @media(prefers-color-scheme:dark){.list li{border-color:#333}}
      .list b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.72}
      .list span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .list li.miss b,.list li.miss span{opacity:.45;text-decoration:line-through}
      .meta{font:11px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.62}
      .note{margin:0;font-size:11px;line-height:1.5;opacity:.62}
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
      <section class="panel" role="dialog" aria-modal="true" aria-labelledby="fill-title">
        <header><div><p class="kicker">One block, many fields</p><h2 id="fill-title">Fill Form from a List</h2></div><button class="close" type="button" aria-label="Close">×</button></header>
        <div class="body">
          <label class="caption" for="fill-text">Paste one field per line, as Label: value<textarea id="fill-text" spellcheck="false" placeholder="Borrower name: Dana Whitfield&#10;Property address: 12 Harbour Road&#10;Loan number: 00123456"></textarea></label>
          <p class="meta" id="fill-meta">No block yet.</p>
          <ul class="list" id="fill-list" hidden></ul>
          <p class="note">The panel matches each label to a field on this page and fills it with real input events, so React and Vue forms see the value. Password and file fields are skipped. The block is kept on this site only.</p>
          <p class="status" id="fill-status" role="status" aria-live="polite"></p>
        </div>
        <footer>
          <button class="btn" type="button" id="fill-read">Read clipboard</button>
          <button class="btn" type="button" id="fill-close">Close</button>
          <button class="btn primary" type="button" id="fill-apply" disabled>Fill fields</button>
        </footer>
      </section>
    </div>`;

    const area = root.querySelector("#fill-text");
    const list = root.querySelector("#fill-list");
    const meta = root.querySelector("#fill-meta");
    const status = root.querySelector("#fill-status");
    const apply = root.querySelector("#fill-apply");
    let plan = { matched: [], missed: [] };

    const setStatus = (text, kind = "") => {
      status.textContent = text;
      status.dataset.kind = kind;
    };
    const close = () => {
      root.removeEventListener("keydown", onKey);
      document.removeEventListener("keydown", onKey, true);
      host.remove();
    };
    const onKey = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };

    const review = () => {
      const text = area.value;
      try { localStorage.setItem(STORE, text); } catch {}
      const entries = parseBlock(text);
      plan = planFill(entries, describe());
      list.textContent = "";
      if (!entries.length) {
        list.hidden = true;
        meta.textContent = document.querySelector("form, [role=form]") ? "No block yet." : "This page has no form fields.";
        apply.disabled = true;
        setStatus("");
        return;
      }
      list.hidden = false;
      const fields = targetFields();
      meta.textContent = `${plan.matched.length} of ${entries.length} line${entries.length === 1 ? "" : "s"} matched · ${fields.length} field${fields.length === 1 ? "" : "s"} on this page`;
      for (const item of plan.matched) {
        const row = document.createElement("li");
        const label = document.createElement("b");
        label.textContent = item.label;
        const value = document.createElement("span");
        value.textContent = item.value;
        row.append(label, value);
        list.append(row);
      }
      for (const item of plan.missed) {
        const row = document.createElement("li");
        row.className = "miss";
        const label = document.createElement("b");
        label.textContent = item.label;
        const value = document.createElement("span");
        value.textContent = "no matching field";
        row.append(label, value);
        list.append(row);
      }
      apply.disabled = !plan.matched.length;
      setStatus(plan.missed.length ? "Lines struck through have no field here; check the spelling of the label." : "");
    };

    area.value = saved;
    review();

    area.addEventListener("input", review);
    root.querySelector(".close").addEventListener("click", close);
    root.querySelector("#fill-close").addEventListener("click", close);
    root.querySelector(".scrim").addEventListener("click", (event) => {
      if (event.target === root.querySelector(".scrim")) close();
    });
    root.querySelector("#fill-read").addEventListener("click", async () => {
      try {
        area.value = await navigator.clipboard.readText();
        review();
        setStatus("Read the clipboard. Review the lines, then fill.", "ok");
      } catch {
        setStatus("The clipboard read was blocked. Paste into the box instead.", "error");
      }
    });
    apply.addEventListener("click", () => {
      const fields = describe();
      let filled = 0;
      let failed = 0;
      for (const item of plan.matched) {
        const field = fields[item.index]?.element;
        if (!field) continue;
        if (setValue(field, item.value)) filled++;
        else failed++;
      }
      setStatus(
        filled
          ? `Filled ${filled} field${filled === 1 ? "" : "s"}${failed ? `; ${failed} could not take the value` : ""}.`
          : "Nothing was filled.",
        filled ? "ok" : "error",
      );
      if (filled) apply.disabled = true;
    });
    root.addEventListener("keydown", onKey);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("pagehide", close, { once: true });
    (document.body || document.documentElement).appendChild(host);
    area.focus();
  }

  if (globalThis.__BL_TEST__) globalThis.__BL_TEST__.formFill = { parseBlock, labelKey, planFill, fieldKeys };
})();
