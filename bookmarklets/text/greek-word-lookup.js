/**
 * @name 🏛️ Ancient Greek lookup
 * @category text
 * @description Open the selected Ancient Greek word, or a whole sentence word by word, in the library's own Greek lexica page.
 * @tags greek, ancient greek, dictionary, lexicon, lsj, classics, define, sentence
 * @traits network, web-app
 * @added 2026-12-07
 * @featured false
 * @demo lexicon/test.html
 */
void (function () {
  const BASE = globalThis.__BL_LEXICON_BASE__ || "https://spuds0588.github.io/Bookmarklet-Library/lexicon/";
  const HOST_ID = "bl-greek-host";
  const FRAME_MS = 8000;
  const MAX_WORD = 60;
  const MAX_PHRASE = 400;

  /* The word as a person meant it: the first token of the selection, without
   * the punctuation a sentence wraps it in, in one Unicode form. */
  const cleanWord = (value) => {
    const first = String(value ?? "").trim().split(/\s+/).filter(Boolean)[0] ?? "";
    return first.replace(/^[^\p{L}\p{M}]+|[^\p{L}\p{M}]+$/gu, "").normalize("NFC").slice(0, MAX_WORD);
  };

  /* The whole selection, spacing and punctuation kept, so the page can read a
   * sentence word by word rather than answer with its first word alone. */
  const cleanPhrase = (value) =>
    String(value ?? "").trim().split(/\s+/).filter(Boolean).join(" ").normalize("NFC").slice(0, MAX_PHRASE);

  const isPhrase = (value) => cleanPhrase(value).split(" ").filter(Boolean).length > 1;

  /* The lexicon page renders the entry; this only chooses what to ask it for.
   * One word travels as `word`; a sentence travels as `phrase`, because the
   * page reads the two differently. `embed` strips the page's own masthead
   * because the panel already has one. */
  const lexiconUrl = (base, text) => {
    const url = new URL(base);
    const phrase = cleanPhrase(text);
    const word = cleanWord(phrase);
    if (isPhrase(phrase)) url.searchParams.set("phrase", phrase);
    else if (word) url.searchParams.set("word", word);
    url.searchParams.set("embed", "1");
    return url.href;
  };

  const originOf = (base) => {
    try {
      return new URL(base).origin;
    } catch {
      return "";
    }
  };

  /* A page that loads and a page that renders are different things: the
   * lexicon announces itself only after the entry (or the miss) is on screen,
   * so a blank frame is never reported as a lookup. */
  const fromFrame = (event, frame, origin) =>
    Boolean(frame) && event?.source === frame.contentWindow && event?.origin === origin;

  const isReady = (event, frame, origin) => fromFrame(event, frame, origin) && event?.data?.type === "bl-lexicon-ready";

  // Escape pressed while focus is inside the framed page.
  const isClose = (event, frame, origin) => fromFrame(event, frame, origin) && event?.data?.type === "bl-lexicon-close";

  if (globalThis.__BL_TEST__) {
    globalThis.__BL_TEST__.greek = { cleanWord, cleanPhrase, isPhrase, lexiconUrl, originOf, isReady, isClose };
    return;
  }

  document.getElementById(HOST_ID)?.remove();
  const previousFocus = document.activeElement;
  const phrase = cleanPhrase(window.getSelection?.()?.toString() ?? "");
  const word = cleanWord(phrase);
  const label = phrase || "Ancient Greek";
  const origin = originOf(BASE);

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };

  const host = document.createElement("div");
  host.id = HOST_ID;
  const root = host.attachShadow({ mode: "open" });
  const style = el("style");
  style.textContent = `
:host{all:initial;color-scheme:light dark}
*{box-sizing:border-box}
.backdrop{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.45)}
.card{display:flex;flex-direction:column;width:min(760px,100%);height:min(84vh,780px);background:#fbfaf8;color:#111;border:1px solid #111;box-shadow:0 24px 70px rgba(0,0,0,.45)}
.bar{display:flex;align-items:center;gap:10px;padding:8px 10px;border-bottom:1px solid #ccc}
.kicker{font:10px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;color:#666}
.word{font:16px/1.2 Georgia,"Times New Roman",serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tab,.x{margin-left:auto;padding:5px 8px;border:1px solid #111;background:transparent;color:#111;font:10px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.1em;text-transform:uppercase;text-decoration:none;cursor:pointer}
.tab:hover,.x:hover{background:#111;color:#fbfaf8}
.x{margin-left:0;width:26px;height:26px;padding:0;font-size:15px}
.frame{flex:1;display:block;width:100%;border:0;background:#fbfaf8}
.fail{padding:22px 20px;overflow:auto}
.fail h2{margin:0 0 8px;font:400 20px/1.3 Georgia,"Times New Roman",serif}
.fail p{margin:0 0 10px;color:#555}
.fail a{display:inline-block;margin:0 8px 8px 0;padding:7px 9px;border:1px solid #111;color:#111;font:10px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.1em;text-transform:uppercase;text-decoration:none}
.fail a:hover{background:#111;color:#fbfaf8}
@media (prefers-color-scheme:dark){
.card{background:#121212;color:#f5f5f5;border-color:#3a3a3a}
.bar{border-bottom-color:#3a3a3a}
.kicker,.fail p{color:#a8a8a8}
.x,.tab,.fail a{color:#f5f5f5;border-color:#3a3a3a}
.x:hover,.tab:hover,.fail a:hover{background:#f5f5f5;color:#121212}
.frame{background:#121212}
}`;

  const backdrop = el("div", "backdrop");
  const card = el("div", "card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-label", phrase ? `Ancient Greek: ${phrase}` : "Greek lexica");

  const bar = el("div", "bar");
  bar.append(el("span", "kicker", "Lexicon"), el("span", "word", label));
  const openTab = el("a", "tab", "Open in tab");
  openTab.href = lexiconUrl(BASE, phrase);
  openTab.target = "_blank";
  openTab.rel = "noopener noreferrer";
  const close = el("button", "x", "×");
  close.type = "button";
  close.setAttribute("aria-label", "Close");
  bar.append(openTab, close);

  const frame = document.createElement("iframe");
  frame.className = "frame";
  frame.title = phrase ? `Ancient Greek: ${phrase}` : "Greek lexica";
  frame.src = lexiconUrl(BASE, phrase);

  card.append(bar, frame);
  backdrop.append(card);
  root.append(style, backdrop);
  (document.body || document.documentElement).appendChild(host);
  close.focus();

  let timer = 0;
  let settled = false;
  const closePanel = () => {
    settled = true;
    clearTimeout(timer);
    window.removeEventListener("message", onMessage);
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

  const fail = (message) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    frame.remove();
    const panel = el("div", "fail");
    panel.append(el("h2", null, "The lexicon page did not load."));
    panel.append(el("p", null, message));
    const link = (label, href) => {
      const node = el("a", null, label);
      node.href = href;
      node.target = "_blank";
      node.rel = "noopener noreferrer";
      return node;
    };
    panel.append(
      link("Open the lexicon", lexiconUrl(BASE, phrase)),
      link("Logeion", `https://logeion.uchicago.edu/lookup/${encodeURIComponent(word || "")}`),
      link("Perseus LSJ", "https://www.perseus.tufts.edu/hopper/collection?collection=Perseus:collection:Greco-Roman"),
    );
    card.append(panel);
  };

  const onMessage = (event) => {
    if (isClose(event, frame, origin)) {
      closePanel();
      return;
    }
    if (!isReady(event, frame, origin)) return;
    settled = true;
    clearTimeout(timer);
  };

  window.addEventListener("message", onMessage);
  window.addEventListener("beforeunload", closePanel);
  document.addEventListener("keydown", onKey, true);
  close.addEventListener("click", closePanel);
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) closePanel();
  });

  timer = setTimeout(() => fail("It may be offline or blocked from being framed. These open in their own tab."), FRAME_MS);
})();
