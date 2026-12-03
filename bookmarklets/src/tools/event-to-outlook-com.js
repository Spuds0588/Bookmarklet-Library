/**
 * @name 📅 Event page → Outlook.com
 * @category files
 * @description Read the event on this page and open it in Outlook.com, already filled in. For personal accounts; use the Outlook 365 card for work and school ones.
 * @tags calendar, event, outlook, live, personal, add, schedule
 * @traits network, web-app, no-cors, private-safe
 * @added 2026-12-03
 * @featured false
 */
// @parts ui,event
void (async () => {
  if (globalThis.__BL_TEST__) return;
  // Personal Microsoft accounts live on outlook.live.com; work and school
  // mailboxes live on outlook.office.com and need the other card.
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
  BL.openCalendar(window, BL.outlookCalendarUrl(event, "live"), "bl-event-outlook");
})();
