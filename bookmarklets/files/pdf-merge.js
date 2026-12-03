/**
 * @name 🧷 Merge PDFs & Photos
 * @category files
 * @description Open a page that combines PDFs, scans and phone photos into one PDF, all on this device.
 * @tags pdf, merge, combine, images, photos, scan, private
 * @traits network, web-app, no-cors
 * @added 2026-12-03
 * @featured false
 */
(() => {
  const DEFAULT_MERGE = "https://spuds0588.github.io/Bookmarklet-Library/pdf-merge/";
  let target;
  try {
    target = new URL(globalThis.__BL_PDF_MERGE_BASE__ || DEFAULT_MERGE, location.href).href;
  } catch {
    target = DEFAULT_MERGE;
  }
  if (globalThis.__BL_TEST__) {
    globalThis.__BL_TEST__.pdfMerge = { target };
    return;
  }
  // Opened on the click itself: a merge page blocked as a popup would have to be
  // found by hand, and the bookmarklet is the shortcut.
  const opened = window.open(target, "bl-pdf-merge");
  if (!opened) {
    alert("This page blocked the merge window. Allow popups for this site, then click the tool again.");
    return;
  }
  try {
    opened.focus();
  } catch {}
})();
