/**
 * @name 📅 Event page → ICS
 * @category files
 * @description Read the event on this page and save it as an .ics file any calendar can open.
 * @tags calendar, event, ics, ical, download, schedule, outlook, apple
 * @traits network, self-contained, no-cors, private-safe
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

  const text = BL.icsText(event);
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${(event.title || "event").replace(/[\\/:*?"<>|]/g, "-").slice(0, 80).trim() || "event"}.ics`;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);

  // A download has no preview, so the confirmation is a short toast.
  const when = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: event.allDay ? undefined : "short" });
  const toast = document.createElement("div");
  toast.textContent = `Saved ${event.title || "the event"} · ${when.format(event.start)}`;
  toast.style.cssText =
    "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;padding:10px 16px;background:#111;color:#fff;font:600 13px/1.3 system-ui,sans-serif;border-radius:999px;box-shadow:0 8px 30px rgba(0,0,0,.45);pointer-events:none;opacity:1;transition:opacity .4s";
  document.body.append(toast);
  setTimeout(() => { toast.style.opacity = "0"; }, 3200);
  setTimeout(() => toast.remove(), 3800);
})();
