/**
 * @name 🎥 1-Click Zoom Meeting
 * @category view
 * @description Open a fresh Zoom room in a pop-up through zoom.new, the shortcut Zoom documents.
 * @tags zoom, meeting, video, call, room, instant
 * @traits network, web-app, no-cors, private-safe
 * @added 2026-12-03
 * @featured false
 */
(() => {
  // zoom.new is Zoom's own documented shortcut: it answers 301 to
  // zoom.us/start/videomeeting?from=zoomnew, and that page mints the meeting
  // under the account the browser already has. Nothing is asked for or stored
  // here. The web client's start route (app.zoom.us/wc/{id}/start?fromPWA=1)
  // would skip Zoom's "desktop app or browser" question, but it needs a meeting
  // id up front, and a fresh room's id only exists inside Zoom's own redirect,
  // which a cross-origin window can never read back.
  const NEW_MEETING = "https://zoom.new";
  const WINDOW_NAME = "bl-zoom-meeting";
  const FEATURES = "popup=yes,width=1000,height=760,menubar=no,toolbar=no";

  function start(win) {
    let popup = null;
    try {
      popup = win.open(NEW_MEETING, WINDOW_NAME, FEATURES);
    } catch {}
    if (popup) {
      popup.focus?.();
      return { opened: true, url: NEW_MEETING };
    }
    // Only Zoom's own page can create the room, so the address is the whole
    // fallback when the pop-up is blocked.
    win.prompt("Pop-up blocked. Open Zoom's instant meeting at:", NEW_MEETING);
    return { opened: false, url: NEW_MEETING };
  }

  if (globalThis.__BL_TEST__) {
    globalThis.__BL_TEST__.zoom = { NEW_MEETING, WINDOW_NAME, FEATURES, start };
  } else {
    start(globalThis);
  }
})();
