/**
 * @name 📅 Event page → Google Calendar
 * @category files
 * @description Read the event on this page and open it in Google Calendar, already filled in.
 * @tags calendar, event, google calendar, add, ics, schedule
 * @traits network, web-app, no-cors, private-safe
 * @added 2026-12-03
 * @featured false
 */
// @parts ui,event
void (async () => {
  if (globalThis.__BL_TEST__) return;
  const found = await BL.readEvent(document, { selection: String(window.getSelection() || "") });
  let event = found.event;
  const candidates = found.candidates || (event ? [event] : []);
  if (!event) {
    event = await BL.eventFromChromeAi(String(document.body?.innerText || ""));
    if (!event) return BL.eventFailure(window, "no event data, and no on-device model in this browser");
  }
  if (candidates.length > 1) {
    const picked = await BL.chooseEvent(candidates);
    if (!picked) return;
    event = picked;
  }
  BL.openCalendar(window, BL.googleCalendarUrl(event), "bl-event-google");
})();
