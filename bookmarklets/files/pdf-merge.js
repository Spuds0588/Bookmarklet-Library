/**
 * @name 🧷 Merge PDFs & Photos
 * @category files
 * @description Combine PDFs, scans and phone photos into one PDF sized to fit an upload limit, in a panel on the page or its own popup.
 * @tags pdf, merge, combine, images, photos, scan, compress, size, upload, private
 * @traits network, web-app, no-cors
 * @added 2026-12-03
 * @featured false
 */
(() => {
  // The merge itself runs on the hosted page: it carries the PDF engine, and a
  // page the tool owns can be framed where a third-party editor cannot.
  const DEFAULT_MERGE = "https://spuds0588.github.io/Bookmarklet-Library/pdf-merge/";
  const SURFACES = ["iframe", "popup"];
  // A page whose CSP forbids frame-src fails silently, so the panel attempt
  // gives up early enough to leave time for a surface the user can see.
  const FRAME_MS = 7000;
  const READY_MS = 20000;

  const baseFor = (value) => {
    try {
      return new URL(value || DEFAULT_MERGE);
    } catch {
      return new URL(DEFAULT_MERGE);
    }
  };

  const base = baseFor(globalThis.__BL_PDF_MERGE_BASE__);
  const ORIGIN = base.origin;
  const EMBED = base.href;
  const PANEL = (() => {
    const url = new URL(base.href);
    url.searchParams.set("embed", "1");
    return url.href;
  })();

  // The popup is the only other surface: it is the one window the user can keep
  // beside the page while they gather files.
  const fallbackOrder = (caps = {}) => (caps.open === false ? [] : ["popup"]);

  const el = (doc, tag, cls, text) => {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  };

  // The card follows the page's own light or dark choice, because the page
  // framed inside it does: a white card around a dark panel reads as broken.
  const MODAL_CSS = [
    ":host{all:initial;color-scheme:light dark}",
    ".scrim{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(17,17,17,.55)}",
    ".card{display:flex;flex-direction:column;width:min(880px,100%);height:min(86vh,860px);border:1px solid #111;background:#fbfaf8;color:#111;font:13px/1.4 system-ui,-apple-system,sans-serif;outline:none;box-shadow:0 24px 80px rgba(0,0,0,.35)}",
    ".bar{display:flex;gap:6px;align-items:center;padding:8px 8px 8px 14px;border-bottom:1px solid #111}",
    ".name{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".status{margin-left:auto;opacity:.72;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:34vw}",
    ".icon{flex:none;width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;border:1px solid #111;background:transparent;color:inherit;font:15px/1 system-ui,-apple-system,\"Segoe UI Symbol\",sans-serif;cursor:pointer;padding:0}",
    ".icon:hover{background:#111;color:#fbfaf8}",
    ".stage{flex:1;min-height:0;display:flex;background:#fff}",
    ".stage iframe{flex:1;width:100%;height:100%;border:0;background:transparent}",
    "@media(prefers-color-scheme:dark){.card{background:#121212;color:#f1efea;border-color:#333}.bar{border-color:#333}.icon{border-color:#333}.icon:hover{background:#f1efea;color:#121212}.stage{background:#121212}}",
  ].join("\n");

  function openPanel() {
    const host = document.createElement("div");
    host.setAttribute("data-pdf-merge", "");
    host.style.cssText = "position:fixed;inset:0;z-index:2147483647";
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = MODAL_CSS;

    const scrim = el(document, "div", "scrim");
    const card = el(document, "div", "card");
    card.tabIndex = -1;
    const bar = el(document, "div", "bar");
    const label = el(document, "span", "name", "Merge PDFs & Photos");
    const status = el(document, "span", "status", "Opening…");
    // Window glyphs rather than words: ↗ opens the popup, × closes the panel.
    const popupButton = el(document, "button", "icon", "↗");
    popupButton.title = "Open in a popup";
    popupButton.setAttribute("aria-label", "Open in a popup");
    const closeButton = el(document, "button", "icon", "×");
    closeButton.title = "Close";
    closeButton.setAttribute("aria-label", "Close");
    for (const button of [popupButton, closeButton]) button.type = "button";
    const stage = el(document, "div", "stage");
    bar.append(label, status, popupButton, closeButton);
    card.append(bar, stage);
    scrim.append(card);
    root.append(style, scrim);
    (document.body || document.documentElement).appendChild(host);
    card.focus();

    const frame = document.createElement("iframe");
    frame.src = PANEL;
    frame.title = "Merge PDFs & Photos";
    frame.style.cssText = "flex:1;width:100%;border:0;background:#fff";
    stage.append(frame);

    let popup = null; // the window we opened, so Escape inside it can close it
    let source = frame.contentWindow; // the window allowed to talk to the panel
    let closed = false;

    const closeAll = () => {
      if (closed) return;
      closed = true;
      window.removeEventListener("message", onMessage);
      window.removeEventListener("pagehide", closeAll);
      host.remove();
      if (popup) {
        try { popup.close(); } catch {}
        popup = null;
      }
    };

    // The page says when it is really up, and asks to be closed when Escape is
    // pressed inside it, because a key event never crosses a frame boundary.
    // Both the frame and the popup post to this window, so one listener serves
    // whichever surface is up.
    const onMessage = (event) => {
      if (event.origin !== ORIGIN) return;
      if (source && event.source && event.source !== source) return;
      const type = event.data?.type;
      if (type === "merge:ready") status.textContent = "Drop files in the panel.";
      if (type === "merge:close") closeAll();
    };
    window.addEventListener("message", onMessage);
    // Our own page going away takes the panel (and any popup) with it. This
    // listens to this window, not the frame: a frame fires pagehide when it
    // swaps its first about:blank document for the real page.
    window.addEventListener("pagehide", closeAll);

    const waitReady = (win, limit) =>
      new Promise((resolve) => {
        const timer = setTimeout(() => resolve(false), limit);
        const test = (event) => {
          if (event.origin !== ORIGIN || event.data?.type !== "merge:ready") return;
          if (win && event.source && event.source !== win) return;
          clearTimeout(timer);
          window.removeEventListener("message", test);
          resolve(true);
        };
        window.addEventListener("message", test);
      });

    const tryPopup = async () => {
      const win = window.open(PANEL, "bl-pdf-merge", "popup,width=800,height=760");
      if (!win) {
        status.textContent = "This page blocked the popup.";
        return false;
      }
      popup = win;
      source = win;
      // The popup takes over the work, so the panel goes: a card left behind
      // would be a second, dead copy of the same tool on the page.
      host.remove();
      status.textContent = "Loading in a popup…";
      return waitReady(win, READY_MS);
    };

    popupButton.addEventListener("click", () => {
      popupButton.disabled = true;
      tryPopup().finally(() => { popupButton.disabled = false; });
    });
    closeButton.addEventListener("click", closeAll);
    scrim.addEventListener("click", (event) => {
      if (event.target === scrim) closeAll();
    });
    card.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeAll();
    });

    (async () => {
      if (await waitReady(frame.contentWindow, FRAME_MS)) return;
      status.textContent = "This page blocks the panel — click ↗ for a popup.";
      const order = fallbackOrder({ open: typeof window.open === "function" });
      for (const surface of order) {
        if (surface === "popup" && (await tryPopup())) return;
      }
    })();

    return { host, closeAll, status, tryPopup };
  }

  if (globalThis.__BL_TEST__) {
    globalThis.__BL_TEST__.pdfMerge = { EMBED, PANEL, ORIGIN, SURFACES, fallbackOrder, FRAME_MS, READY_MS, openPanel };
  } else if (document?.body) {
    openPanel();
  }
})();
