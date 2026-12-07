/**
 * @name 🏛️ Ancient Greek lookup
 * @category text
 * @description Look up the selected Ancient Greek word in Wiktionary, then fall back to Logeion and the LSJ.
 * @tags greek, ancient greek, dictionary, lexicon, lsj, classics, define
 * @traits network, self-contained
 * @added 2026-12-07
 * @featured false
 */
void (function () {
  const HOST_ID = "bl-greek-host";
  const API = "https://en.wiktionary.org/w/api.php";
  const TIMEOUT_MS = 9000;
  const MAX_WORD = 60;
  const MAX_PARTS = 4;
  const MAX_DEFS = 8;
  const MAX_ETYMOLOGY = 340;
  const MAX_TITLES = 3;

  /* Sections that are tables or lists rather than meaning. They would push the
   * definitions off the panel, so they are read past. Etymology is kept, but
   * read on its own. */
  const SKIP = new Set([
    "pronunciation",
    "declension",
    "inflection",
    "conjugation",
    "alternative forms",
    "derived terms",
    "related terms",
    "descendants",
    "references",
    "further reading",
    "see also",
    "synonyms",
    "antonyms",
    "coordinate terms",
    "usage notes",
    "quotations",
    "anagrams",
    "compounds",
    "prefixes",
    "suffixes",
    "abbreviations",
    "statistics",
  ]);

  /* The word as a person meant it: the first token of the selection, without
   * the punctuation a sentence wraps it in, in one Unicode form. Selection can
   * be empty, which the caller handles by asking for a word instead. */
  const cleanWord = (value) => {
    const first = String(value ?? "").trim().split(/\s+/).filter(Boolean)[0] ?? "";
    return first.replace(/^[^\p{L}\p{M}]+|[^\p{L}\p{M}]+$/gu, "").normalize("NFC").slice(0, MAX_WORD);
  };

  /* A search key for a word typed without its accents, which is how a lot of
   * people copy Greek: Wiktionary finds the accented page from this. Final
   * sigma folds too, because a word can end the sentence it was copied from. */
  const bareWord = (word) =>
    word
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/ς/g, "σ")
      .normalize("NFC");

  const isHeading2 = (line) => /^==(?!=)/.test(line) && /==$/.test(line);

  const headingOf = (line) => {
    const match = line.match(/^(={3,})\s*(.+?)\s*\1$/);
    return match ? match[2] : "";
  };

  /* Only the Ancient Greek part of a page. λόγος also carries modern Greek,
   * and a form like λέγει carries it too; showing those beside the classical
   * entry would be a different word's meaning. */
  const greekSection = (extract) => {
    const lines = String(extract ?? "").split("\n");
    const start = lines.findIndex((line) => /^==\s*Ancient Greek\s*==$/.test(line.trim()));
    if (start < 0) return "";
    let end = lines.length;
    for (let index = start + 1; index < lines.length; index += 1) {
      if (isHeading2(lines[index].trim())) {
        end = index;
        break;
      }
    }
    return lines.slice(start + 1, end).join("\n").trim();
  };

  /* The section as titled blocks. A part of speech keeps its headword line
   * ("λόγος • (lógos) m (genitive λόγου); second declension") apart from the
   * definitions under it. */
  const blocks = (section) => {
    const out = [];
    let heading = "";
    let lines = [];
    const flush = () => {
      const kept = lines.map((line) => line.trim()).filter(Boolean);
      if (heading || kept.length) out.push({ heading, lines: kept });
      lines = [];
    };
    for (const raw of String(section ?? "").split("\n")) {
      const head = headingOf(raw.trim());
      if (head) {
        flush();
        heading = head;
        continue;
      }
      lines.push(raw);
    }
    flush();
    return out;
  };

  const trimTo = (text, limit) => {
    if (text.length <= limit) return text;
    const cut = text.slice(0, limit);
    return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), limit - 20)).trim()}…`;
  };

  /* What the panel shows: a few parts of speech with their definitions, and
   * the etymology if the entry has one. */
  const entryView = (section) => {
    const parts = [];
    const etymology = [];
    for (const block of blocks(section)) {
      const heading = block.heading.toLowerCase().replace(/\s+\d+$/, "").trim();
      if (heading.startsWith("etymology")) {
        const text = block.lines.join(" ").replace(/\s+/g, " ").trim();
        if (text) etymology.push(text);
        continue;
      }
      if (SKIP.has(heading) || !block.lines.length) continue;
      const first = block.lines[0];
      const head = /•/.test(first) ? first : "";
      const definitions = (head ? block.lines.slice(1) : block.lines)
        .map((line) => line.replace(/^[#*]\s*/, ""))
        .filter(Boolean)
        .slice(0, MAX_DEFS);
      if (!definitions.length) continue;
      parts.push({ heading: block.heading, head, definitions });
      if (parts.length >= MAX_PARTS) break;
    }
    return { parts, etymology: trimTo(etymology.join(" ").replace(/\s+/g, " ").trim(), MAX_ETYMOLOGY) };
  };

  const api = (params) => `${API}?${new URLSearchParams({ format: "json", formatversion: "2", origin: "*", ...params })}`;
  const entryUrl = (word) => api({ action: "query", prop: "extracts", explaintext: "1", redirects: "1", titles: word });
  const searchUrl = (word) => api({ action: "query", list: "search", srsearch: `intitle:${bareWord(word)}`, srlimit: "6", srnamespace: "0" });

  const pageUrl = (title) => `https://en.wiktionary.org/wiki/${encodeURIComponent(String(title).replace(/ /g, "_"))}`;
  const logeionUrl = (word) => `https://logeion.uchicago.edu/lookup/${encodeURIComponent(word)}`;
  const lsjUrl = (word) => `https://lsj.gr/wiki/${encodeURIComponent(String(word).replace(/ /g, "_"))}`;

  if (globalThis.__BL_TEST__) {
    globalThis.__BL_TEST__.greek = { cleanWord, bareWord, greekSection, blocks, entryView, entryUrl, searchUrl, pageUrl, logeionUrl, lsjUrl };
    return;
  }

  const firstPage = (json) => {
    const pages = json?.query?.pages;
    return Array.isArray(pages) ? pages[0] : Object.values(pages ?? {})[0];
  };
  const isMissing = (page) => Boolean(page?.missing) || page?.pageid === -1;

  const getJson = async (url) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(url, { signal: controller.signal, credentials: "omit" });
      if (!response.ok) throw new Error(`Wiktionary answered ${response.status}`);
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  };

  /* The chain: the word's own entry, then the same word searched without its
   * accents so an inflected or accentless selection still lands on a lemma's
   * page, then nothing — and the panel offers Logeion and LSJ by hand. */
  const lookup = async (word) => {
    const exact = firstPage(await getJson(entryUrl(word)));
    const exactTitle = exact && !isMissing(exact) ? exact.title : "";
    const exactSection = exact ? greekSection(exact.extract) : "";
    if (exactSection) return { word, title: exactTitle || word, via: "entry", view: entryView(exactSection) };

    const found = await getJson(searchUrl(word));
    const titles = (found?.query?.search ?? [])
      .map((item) => item.title)
      .filter((title) => title.toLowerCase() !== exactTitle.toLowerCase())
      .slice(0, MAX_TITLES);
    for (const title of titles) {
      const page = firstPage(await getJson(entryUrl(title)));
      const section = page ? greekSection(page.extract) : "";
      if (section) return { word, title: page.title, via: "search", view: entryView(section) };
    }
    return { word, title: exactTitle || word, via: "none", view: { parts: [], etymology: "" } };
  };

  /* Panel ------------------------------------------------------------------ */

  const CSS = `
:host{all:initial;color-scheme:light dark}
*{box-sizing:border-box}
.backdrop{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(0,0,0,.42);font:14px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
.card{display:flex;flex-direction:column;width:min(560px,100%);max-height:min(80vh,660px);background:#fbfaf8;color:#111;border:1px solid #111;box-shadow:0 20px 60px rgba(0,0,0,.4)}
.bar{display:flex;align-items:center;gap:10px;padding:9px 12px;border-bottom:1px solid #ccc}
.brand{margin:0;font:10px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase}
.src{margin-left:auto;font:10px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.1em;text-transform:uppercase;color:#666}
.x{width:24px;height:24px;padding:0;border:1px solid #111;background:transparent;color:#111;font:15px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;cursor:pointer}
.body{padding:14px 16px 10px;overflow:auto}
.word{font:400 26px/1.25 Georgia,"Times New Roman",serif}
.meta{margin-top:4px;font:10px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.08em;text-transform:uppercase;color:#666}
.part{margin-top:15px}
.pos{margin:0;padding-bottom:5px;border-bottom:1px solid #ddd;font:10px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;color:#666}
.head{margin:7px 0 0;font:15px/1.45 Georgia,"Times New Roman",serif;color:#333}
ul{margin:6px 0 0;padding-left:16px}
li{margin:3px 0}
.etym{margin:7px 0 0}
.empty p{margin:0 0 12px}
.find{display:flex;gap:8px;margin-top:12px}
.find input{flex:1;min-width:0;padding:8px;border:1px solid #111;background:#fff;color:#111;font:16px/1.2 Georgia,"Times New Roman",serif}
.find button{padding:8px 12px;border:1px solid #111;background:#111;color:#fbfaf8;font:10px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.1em;text-transform:uppercase;cursor:pointer}
.foot{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:10px 12px;border-top:1px solid #ccc}
.foot a,.foot button{padding:6px 8px;border:1px solid #111;background:transparent;color:#111;font:10px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.1em;text-transform:uppercase;text-decoration:none;cursor:pointer}
.foot a:hover,.foot button:hover{background:#111;color:#fbfaf8}
.note{margin-left:auto;font:10px/1.3 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#666}
@media (prefers-color-scheme:dark){
.card{background:#121212;color:#f5f5f5;border-color:#3a3a3a}
.bar,.foot{border-color:#3a3a3a}
.brand,.x,.foot a,.foot button{color:#f5f5f5;border-color:#3a3a3a}
.src,.meta,.pos,.note{color:#a8a8a8}
.pos{border-bottom-color:#3a3a3a}
.head{color:#c9c9c9}
.foot a:hover,.foot button:hover{background:#f5f5f5;color:#121212}
.find input{background:#1b1b1b;color:#f5f5f5;border-color:#3a3a3a}
.find button{background:#f5f5f5;color:#121212;border-color:#f5f5f5}
}`;

  document.getElementById(HOST_ID)?.remove();
  const previousFocus = document.activeElement;
  const host = document.createElement("div");
  host.id = HOST_ID;
  const root = host.attachShadow({ mode: "open" });

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };

  const style = el("style");
  style.textContent = CSS;
  const backdrop = el("div", "backdrop");
  const card = el("div", "card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-label", "Ancient Greek lookup");
  backdrop.append(card);
  root.append(style, backdrop);

  const bar = el("div", "bar");
  bar.append(el("p", "brand", "Ancient Greek"), el("span", "src", "Wiktionary"));
  const close = el("button", "x", "×");
  close.type = "button";
  close.setAttribute("aria-label", "Close");
  bar.append(close);
  const body = el("div", "body");
  const foot = el("div", "foot");
  card.append(bar, body, foot);

  let run = 0;
  const closePanel = () => {
    run += 1;
    document.removeEventListener("keydown", onKey, true);
    host.remove();
    if (previousFocus && typeof previousFocus.focus === "function") previousFocus.focus();
  };
  function onKey(event) {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    event.preventDefault();
    closePanel();
  }
  close.addEventListener("click", closePanel);
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) closePanel();
  });
  document.addEventListener("keydown", onKey, true);

  /* The other lexicons are on every panel, whatever the lookup did: Logeion
   * carries the LSJ and Middle Liddell, lsj.gr carries LSJ and Bailly, and
   * Wiktionary's own page is the source this text came from. */
  const fillFoot = (word) => {
    foot.replaceChildren();
    const link = (label, href) => {
      const node = el("a", null, label);
      node.href = href;
      node.target = "_blank";
      node.rel = "noopener noreferrer";
      return node;
    };
    foot.append(
      link("Logeion · LSJ", logeionUrl(word)),
      link("Wiktionary page", pageUrl(word)),
      link("lsj.gr", lsjUrl(word)),
      el("span", "note", "Text: Wiktionary, CC BY-SA"),
    );
  };

  const header = (word, title, via) => {
    const wrap = el("div");
    wrap.append(el("div", "word", title || word));
    const note =
      via === "search" && title && title !== word
        ? `Found a lemma for “${word}” · Wiktionary`
        : via === "entry"
          ? "Wiktionary entry · Ancient Greek"
          : via === "search"
            ? "Wiktionary · found by search"
            : "Wiktionary · no Ancient Greek entry";
    wrap.append(el("div", "meta", note));
    return wrap;
  };

  const showLoading = (word) => {
    body.replaceChildren();
    const wrap = el("div", "empty");
    wrap.append(el("div", "word", word || "…"), el("p", "meta", "Looking up…"));
    body.append(wrap);
    fillFoot(word);
  };

  const showEntry = (result) => {
    body.replaceChildren(header(result.word, result.title, result.via));
    for (const part of result.view.parts) {
      const block = el("section", "part");
      block.append(el("p", "pos", part.heading));
      if (part.head) block.append(el("p", "head", part.head));
      const list = el("ul");
      for (const definition of part.definitions) list.append(el("li", null, definition));
      block.append(list);
      body.append(block);
    }
    if (result.view.etymology) {
      const block = el("section", "part");
      block.append(el("p", "pos", "Etymology"), el("p", "etym", result.view.etymology));
      body.append(block);
    }
    body.scrollTop = 0;
    fillFoot(result.title || result.word);
  };

  const askForWord = (word, message) => {
    body.replaceChildren();
    const wrap = el("div", "empty");
    wrap.append(el("div", "word", word || "Look up a word"));
    if (message) wrap.append(el("p", "meta", message));
    const form = el("form", "find");
    const input = el("input");
    input.type = "text";
    input.value = word || "";
    input.placeholder = "λόγος";
    input.setAttribute("aria-label", "Ancient Greek word");
    input.spellcheck = false;
    const go = el("button", null, "Look up");
    go.type = "submit";
    form.append(input, go);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const next = cleanWord(input.value);
      if (next) start(next);
      else input.focus();
    });
    wrap.append(form);
    body.append(wrap);
    fillFoot(word || "");
    input.focus();
    input.select();
  };

  const showMiss = (result) => {
    askForWord(result.word, "No Ancient Greek entry found. Try the word without accents, or open one of the lexicons below.");
  };

  const showError = (word, error) => {
    body.replaceChildren(header(word, word, "none"));
    const wrap = el("div", "empty");
    wrap.append(el("p", null, `Could not reach Wiktionary (${error?.message || "network error"}). The page may block the request; the lexicons below open in their own tab.`));
    const retry = el("button", null, "Try again");
    retry.type = "button";
    wrap.append(retry);
    retry.addEventListener("click", () => start(word));
    body.append(wrap);
    fillFoot(word);
  };

  const start = async (word) => {
    const mine = ++run;
    showLoading(word);
    try {
      const result = await lookup(word);
      if (mine !== run || !document.getElementById(HOST_ID)) return;
      if (result.view.parts.length) showEntry(result);
      else showMiss(result);
    } catch (error) {
      if (mine !== run || !document.getElementById(HOST_ID)) return;
      showError(word, error);
    }
  };

  (document.body || document.documentElement).appendChild(host);
  close.focus();

  const selected = cleanWord(window.getSelection?.().toString() ?? "");
  if (selected) start(selected);
  else askForWord("", "Select a word and run this again, or type one here.");
})();
