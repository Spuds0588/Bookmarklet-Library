/**
 * @name 🎥 1-Click Zoom Meeting
 * @category view
 * @description Start a Zoom room in the browser straight away, without the launcher that asks to open the desktop app.
 * @tags zoom, meeting, video, call, room, instant, web client
 * @traits network, web-app, no-cors, private-safe
 * @added 2026-12-03
 * @featured false
 */
(() => {
  // Zoom's own shortcut, zoom.new, lands on the page that mints a fresh meeting,
  // but that page is a launcher: it stops to ask whether to open the desktop app
  // or the browser, so starting a call costs a second click every time. The web
  // client has its own start route, app.zoom.us/wc/{id}/start, and fromPWA=1
  // makes it run in the browser instead of offering the launcher — it just needs
  // a meeting id up front, and the one id Zoom gives every account is the
  // Personal Meeting ID. That id is the only thing stored, in this origin's
  // localStorage, because a new room's id is minted in a cross-origin redirect
  // the page can never read back.
  const NEW_MEETING = "https://zoom.new";
  const STORE_KEY = "bl-zoom-pmi";
  const WINDOW_NAME = "bl-zoom-meeting";
  const FEATURES = "popup=yes,width=1000,height=760,menubar=no,toolbar=no";
  const PMI = /^\d{9,11}$/;

  const windowFor = (pmi) => `https://app.zoom.us/wc/${pmi}/start?fromPWA=1`;

  function read(win) {
    try {
      return win.localStorage.getItem(STORE_KEY);
    } catch {
      return null;
    }
  }

  function write(win, value) {
    try {
      win.localStorage.setItem(STORE_KEY, value);
    } catch {}
  }

  /**
   * Returns the address to open. The first run on an origin asks for the
   * Personal Meeting ID; a blank answer is remembered as "use the launcher page
   * from now on" so the prompt does not come back, while a dismissed or
   * malformed answer is not stored and will be asked again.
   */
  function resolve(win) {
    const saved = read(win);
    if (saved !== null) {
      return { url: PMI.test(saved) ? windowFor(saved) : NEW_MEETING, asked: false };
    }
    const answer = win.prompt(
      "Your Zoom Personal Meeting ID starts the room straight in the browser (10 or 11 digits).\nLeave it blank to use Zoom's instant-meeting page instead.",
      "",
    );
    if (answer === null) return { url: NEW_MEETING, asked: true };
    const value = String(answer).trim();
    if (PMI.test(value)) {
      write(win, value);
      return { url: windowFor(value), asked: true };
    }
    if (!value) {
      write(win, "");
      return { url: NEW_MEETING, asked: true };
    }
    return { url: NEW_MEETING, asked: true };
  }

  function start(win) {
    const { url } = resolve(win);
    let popup = null;
    try {
      popup = win.open(url, WINDOW_NAME, FEATURES);
    } catch {}
    if (popup) {
      popup.focus?.();
      return { opened: true, url };
    }
    win.prompt("Pop-up blocked. Open Zoom's web client at:", url);
    return { opened: false, url };
  }

  if (globalThis.__BL_TEST__) {
    globalThis.__BL_TEST__.zoom = {
      NEW_MEETING,
      STORE_KEY,
      WINDOW_NAME,
      FEATURES,
      windowFor,
      resolve,
      start,
    };
  } else {
    start(globalThis);
  }
})();
