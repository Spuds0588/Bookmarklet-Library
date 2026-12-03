/**
 * @name 📅 Event page → Outlook 365
 * @category files
 * @description Read the event on this page and open it in Outlook on the web, already filled in. For work and school accounts; use the Outlook.com card for personal ones.
 * @tags calendar, event, outlook, office 365, microsoft 365, work, school, add, schedule
 * @traits network, web-app, no-cors, private-safe
 * @added 2026-12-03
 * @featured false
 */
// @parts ui,event
void (async () => {
  if (globalThis.__BL_TEST__) return;
  // Microsoft runs two separate hosts: office.com for work and school mailboxes,
  // live.com for personal ones, and the wrong one only asks you to sign in. This
  // card is the work and school half; the Outlook.com card is the other.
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
  BL.openCalendar(window, BL.outlookCalendarUrl(event, "office"), "bl-event-outlook");
})();
