/**
 * @name 🎥 1-Click Google Meet
 * @category view
 * @description Open a fresh Google Meet room in a pop-up, created by the Google session the browser already has.
 * @tags google meet, meet, meeting, video, call, hangout, room, instant
 * @traits network, web-app, no-cors, private-safe
 * @added 2026-12-03
 * @featured false
 */
(() => {
  // Meet mints the room on its own server and answers /new with a redirect to
  // the code, so the link cannot be read back from here: a cross-origin window's
  // URL is unreadable and that redirect is not a CORS response. The window is
  // Google's own page rather than a frame or a document we draw, because
  // meet.google.com sends x-frame-options: DENY and an about:blank window would
  // be third-party to Google's session.
  const NEW_MEETING = "https://meet.google.com/new";
  const WINDOW_NAME = "bl-google-meet";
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
    // A blocked pop-up cannot be recovered from here, and only Meet's own page
    // can create the room, so the address is the whole fallback.
    win.prompt("Pop-up blocked. Open Google Meet and press New meeting:", NEW_MEETING);
    return { opened: false, url: NEW_MEETING };
  }

  if (globalThis.__BL_TEST__) {
    globalThis.__BL_TEST__.meet = { NEW_MEETING, WINDOW_NAME, FEATURES, start };
  } else {
    start(globalThis);
  }
})();
