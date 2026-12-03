/**
 * @name 🗂️ Clip Shelf
 * @category text
 * @description Send what you selected or copied to a shelf page that keeps labelled snippets ready to copy again.
 * @tags clipboard, snippets, paste, history, notes, shelf, reuse
 * @traits network, web-app, no-cors
 * @added 2026-12-03
 * @featured false
 */
(() => {
  const DEFAULT_SHELF = "https://spuds0588.github.io/Bookmarklet-Library/shelf/";
  const WINDOW_NAME = "bl-shelf";
  let base;
  try {
    base = new URL(globalThis.__BL_SHELF_BASE__ || DEFAULT_SHELF);
  } catch {
    base = new URL(DEFAULT_SHELF);
  }

  const selection = (() => {
    try {
      return String(globalThis.getSelection?.() || "").trim();
    } catch {
      return "";
    }
  })();

  const item = {
    text: selection,
    label: document.title || location.hostname,
    url: location.href,
    at: Date.now(),
  };

  if (globalThis.__BL_TEST__) {
    globalThis.__BL_TEST__.shelf = { base: base.href, item, windowName: WINDOW_NAME };
    return;
  }

  // The window has to open on the click itself, before anything is awaited, or
  // the browser treats it as a popup the user did not ask for.
  const opened = window.open(base.href, WINDOW_NAME);
  if (!opened) {
    alert("This page blocked the shelf window. Allow popups for this site, then click the tool again.");
    return;
  }

  const send = () => {
    let tries = 0;
    const timer = setInterval(() => {
      tries++;
      if (opened.closed || tries > 40) {
        clearInterval(timer);
        return;
      }
      try {
        opened.postMessage({ type: "shelf:add", item }, base.origin);
      } catch {
        clearInterval(timer);
      }
    }, 250);
    window.addEventListener("message", (event) => {
      if (event.source !== opened || event.origin !== base.origin) return;
      if (event.data?.type === "shelf:ok") clearInterval(timer);
    });
  };

  if (item.text) {
    send();
    return;
  }

  // No selection: the clipboard is the next best guess. A denied permission or
  // an http page just leaves the shelf open for a manual paste.
  navigator.clipboard
    ?.readText()
    .then((text) => {
      const trimmed = String(text || "").trim();
      if (!trimmed) return;
      item.text = trimmed;
      send();
    })
    .catch(() => {});
})();
