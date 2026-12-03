/**
 * @name 📋 Allow Paste Into This Form
 * @category view
 * @description Stop a page from cancelling paste, so account numbers and passwords can be pasted into its fields.
 * @tags paste, form, copy, bank, portal, password
 * @traits offline, self-contained, no-cors, private-safe
 * @added 2026-12-03
 * @featured false
 */
(() => {
  // Inline handlers first: they are what most bank and portal forms use.
  for (const element of document.querySelectorAll("*")) {
    if (element.onpaste) element.onpaste = null;
    if (element.oncopy) element.oncopy = null;
    if (element.oncut) element.oncut = null;
  }
  for (const target of [document, document.body, document.documentElement]) {
    if (!target) continue;
    target.onpaste = null;
    target.oncopy = null;
    target.oncut = null;
  }

  // Then the listeners. A capture listener on the document runs before anything
  // bound on the field itself, so stopping there leaves the browser's default
  // paste intact while the page never sees the event. The keydown guard covers
  // the sites that cancel Ctrl+V rather than the paste event, and is limited to
  // that one combination so typing is untouched.
  document.addEventListener("paste", (event) => event.stopImmediatePropagation(), true);
  document.addEventListener(
    "keydown",
    (event) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && String(event.key).toLowerCase() === "v") {
        event.stopImmediatePropagation();
      }
    },
    true,
  );
})();
