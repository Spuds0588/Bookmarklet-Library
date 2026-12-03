/* Reading an event out of a page and writing it back out as a calendar link or an ICS file. */

const EVENT_JSONLD_TYPES = new Set([
  "Event",
  "BusinessEvent",
  "ChildrensEvent",
  "ComedyEvent",
  "CourseInstance",
  "DanceEvent",
  "DeliveryEvent",
  "EducationEvent",
  "EventSeries",
  "ExhibitionEvent",
  "Festival",
  "FoodEvent",
  "Hackathon",
  "LiteraryEvent",
  "MusicEvent",
  "PublicationEvent",
  "SaleEvent",
  "ScreeningEvent",
  "SocialEvent",
  "SportsEvent",
  "TheaterEvent",
  "VisualArtsEvent",
]);

const EVENT_TEXT = (value) => {
  if (value == null) return "";
  const text = typeof value === "string" ? value : String(value?.["@value"] ?? value?.name ?? "");
  return text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
};

/**
 * Accepts the shapes both schema.org and iCalendar use: a date, a local date
 * and time, or a time with an offset. A value without a zone is read as the
 * page's own local time, which is what the reader sees on screen anyway.
 */
BL.eventDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : { date: value, allDay: false };
  const text = String(value).trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (dateOnly) {
    const date = new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
    return { date, allDay: true };
  }
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(text)) {
    const normalized = text.replace(" ", "T");
    const withZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(normalized) ? normalized : normalized;
    const date = new Date(withZone);
    if (!Number.isNaN(date.getTime())) return { date, allDay: false };
    const parts = normalized.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
    if (parts) {
      return {
        date: new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]), Number(parts[4]), Number(parts[5]), Number(parts[6] || 0)),
        allDay: false,
      };
    }
  }
  const loose = new Date(text);
  if (!Number.isNaN(loose.getTime())) return { date: loose, allDay: /^\d{4}-\d{2}-\d{2}$/.test(text) };
  return null;
};

const eventOffset = (zone, date) => {
  try {
    const format = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" });
    const part = format.formatToParts(date).find((item) => item.type === "timeZoneName");
    const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(part?.value || "");
    if (!match) return 0;
    const minutes = Number(match[2]) * 60 + Number(match[3] || 0);
    return (match[1] === "-" ? -1 : 1) * minutes;
  } catch {
    return 0;
  }
};

/** Reads a wall-clock time in a named zone, e.g. iCalendar's TZID. */
const eventZonedDate = (text, zone) => {
  const parts = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?/.exec(text || "");
  if (!parts) return null;
  const allDay = parts[4] === undefined;
  // A calendar date is not an instant: it is the same day for everyone, so it is
  // built from local components rather than from midnight UTC.
  if (allDay) return { date: new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])), allDay };
  const guess = Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]), Number(parts[4]), Number(parts[5]), Number(parts[6] || 0));
  const offset = zone ? eventOffset(zone, new Date(guess)) : 0;
  return { date: new Date(guess - offset * 60000), allDay };
};

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

const monthIndex = (word) => {
  const value = String(word || "").toLowerCase().replace(/\.$/, "");
  const exact = MONTH_NAMES.indexOf(value);
  if (exact >= 0) return exact;
  const short = MONTHS.indexOf(value.slice(0, 3));
  return short;
};

const eventClock = (hours, minutes, meridiem) => {
  let hour = Number(hours);
  const minute = Number(minutes || 0);
  if (meridiem) {
    const pm = /^p/i.test(meridiem);
    if (pm && hour < 12) hour += 12;
    if (!pm && hour === 12) hour = 0;
  }
  return { hour, minute };
};

/**
 * Pulls a date, and a time range when the text has one, out of prose like
 * "Saturday, December 6, 2026 · 7:00 PM – 9:30 PM". Deliberately conservative:
 * an event without a date is worse than no event.
 */
BL.eventFromText = (input) => {
  const text = String(input || "").replace(/\s+/g, " ").trim();
  if (!text) return null;
  const datePatterns = [
    /(\d{4})-(\d{2})-(\d{2})/,
    new RegExp(`(${MONTH_NAMES.join("|")}|[a-z]{3,9})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})`, "i"),
    new RegExp(`(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_NAMES.join("|")}|[a-z]{3,9})\\.?\\s+(\\d{4})`, "i"),
  ];
  let year = 0;
  let month = -1;
  let day = 0;
  const iso = datePatterns[0].exec(text);
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]) - 1;
    day = Number(iso[3]);
  } else {
    const first = datePatterns[1].exec(text);
    if (first && monthIndex(first[1]) >= 0) {
      month = monthIndex(first[1]);
      day = Number(first[2]);
      year = Number(first[3]);
    } else {
      const second = datePatterns[2].exec(text);
      if (second && monthIndex(second[2]) >= 0) {
        day = Number(second[1]);
        month = monthIndex(second[2]);
        year = Number(second[3]);
      }
    }
  }
  if (!year || month < 0 || !day) return null;
  const times = [...text.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?/gi)]
    .filter((match) => {
      const before = text.slice(0, match.index);
      // A clock needs a colon or a meridiem, so "2026" and "12 people" are skipped.
      return Boolean(match[3]) || match[2] !== undefined;
    });
  const first = times[0];
  if (!first) {
    return { title: "", start: new Date(year, month, day), end: new Date(year, month, day + 1), allDay: true };
  }
  const startClock = eventClock(first[1], first[2], first[3]);
  const start = new Date(year, month, day, startClock.hour, startClock.minute);
  const second = times[1];
  let end = new Date(start.getTime() + 60 * 60000);
  if (second) {
    const endClock = eventClock(second[1], second[2], second[3] || first[3]);
    const candidate = new Date(year, month, day, endClock.hour, endClock.minute);
    if (candidate.getTime() > start.getTime()) end = candidate;
  }
  return { title: "", start, end, allDay: false };
};

const eventPlace = (location) => {
  if (!location) return "";
  if (typeof location === "string") return EVENT_TEXT(location);
  const name = EVENT_TEXT(location.name);
  const address = location.address;
  const parts = [];
  if (address && typeof address === "object") {
    for (const key of ["streetAddress", "addressLocality", "addressRegion", "postalCode", "addressCountry"]) {
      const value = EVENT_TEXT(address[key]);
      if (value) parts.push(value);
    }
  } else if (address) {
    parts.push(EVENT_TEXT(address));
  }
  return [name, parts.join(", ")].filter(Boolean).join(", ");
};

const eventFromObject = (raw) => {
  if (!raw || typeof raw !== "object") return null;
  const title = EVENT_TEXT(raw.name ?? raw.summary ?? raw.headline);
  const start = BL.eventDate(raw.startDate ?? raw.dtstart ?? raw.start);
  if (!start) return null;
  let end = BL.eventDate(raw.endDate ?? raw.dtend ?? raw.end);
  if (end && end.date.getTime() <= start.date.getTime()) end = null;
  const allDay = start.allDay || Boolean(raw.allDay) || /^\d{4}-\d{2}-\d{2}$/.test(String(raw.startDate ?? ""));
  const fallbackEnd = new Date(start.date.getTime() + (allDay ? 86400000 : 3600000));
  return {
    title,
    start: start.date,
    end: end ? end.date : fallbackEnd,
    allDay,
    location: eventPlace(raw.location ?? raw.locationName),
    description: EVENT_TEXT(raw.description ?? raw.articleBody),
    url: EVENT_TEXT(raw.url ?? raw["@id"]),
    source: "json+ld",
  };
};

const walkJsonLd = (node, found) => {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) walkJsonLd(item, found);
    return;
  }
  if (typeof node !== "object") return;
  if (node["@graph"]) walkJsonLd(node["@graph"], found);
  const types = [].concat(node["@type"] || []).map((type) => String(type).replace(/^.*\//, "").replace(/^schema:/, ""));
  if (types.some((type) => EVENT_JSONLD_TYPES.has(type))) found.push(node);
  for (const [key, value] of Object.entries(node)) {
    if (key === "@graph" || key === "location" || key === "organizer" || key === "offers") continue;
    if (value && typeof value === "object") walkJsonLd(value, found);
  }
};

/** JSON-LD blocks are plain text, so this half is testable without a page. */
BL.eventFromJsonLd = (blocks) => {
  const found = [];
  for (const block of blocks || []) {
    let data = null;
    try {
      data = JSON.parse(String(block));
    } catch {
      continue;
    }
    walkJsonLd(data, found);
  }
  return found.map(eventFromObject).filter(Boolean);
};

const icsUnfold = (text) => String(text || "").replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "").replace(/\r/g, "");
const icsUnescape = (text) =>
  String(text || "").replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");

const icsValue = (block, name) => {
  for (const line of block.split("\n")) {
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const head = line.slice(0, colon).toUpperCase();
    if (head === name || head.startsWith(`${name};`)) {
      return { head, tail: head.slice(name.length), value: line.slice(colon + 1) };
    }
  }
  return null;
};

/** Reads the first VEVENT. Deliberately small: this is for a page's own link. */
BL.eventFromIcs = (text) => {
  const unfolded = icsUnfold(text);
  const match = /BEGIN:VEVENT([\s\S]*?)END:VEVENT/i.exec(unfolded);
  if (!match) return null;
  const block = match[1];
  const startField = icsValue(block, "DTSTART");
  if (!startField) return null;
  const zone = /TZID=([^;:]+)/i.exec(startField.head)?.[1];
  const readDate = (field) => {
    if (!field) return null;
    if (/VALUE=DATE([;:]|$)/i.test(field.head)) return eventZonedDate(field.value.trim().slice(0, 8));
    if (/Z$/i.test(field.value.trim())) {
      const parsed = eventZonedDate(field.value.trim().replace(/Z$/i, ""));
      return parsed ? { date: new Date(parsed.date.getTime()), allDay: false } : null;
    }
    return eventZonedDate(field.value.trim(), zone);
  };
  const start = readDate(startField);
  if (!start) return null;
  const end = readDate(icsValue(block, "DTEND"));
  const summary = icsValue(block, "SUMMARY");
  const location = icsValue(block, "LOCATION");
  const description = icsValue(block, "DESCRIPTION");
  const url = icsValue(block, "URL");
  return {
    title: icsUnescape(summary?.value).trim(),
    start: start.date,
    end: end ? end.date : new Date(start.date.getTime() + (start.allDay ? 86400000 : 3600000)),
    allDay: start.allDay,
    location: icsUnescape(location?.value).trim(),
    description: icsUnescape(description?.value).trim(),
    url: icsUnescape(url?.value).trim(),
    source: "ics",
  };
};

const eventMeta = (doc, selector) => {
  const element = doc?.querySelector?.(selector);
  return element ? element.getAttribute("content") || element.getAttribute("value") || "" : "";
};

/** Microdata is the same schema without JSON, so it is read element by element. */
BL.eventFromMicrodata = (doc) => {
  const roots = [...(doc?.querySelectorAll?.('[itemtype*="schema.org/Event"]') || [])];
  const events = [];
  for (const root of roots) {
    const prop = (name) => {
      const element = root.querySelector?.(`[itemprop="${name}"]`);
      if (!element) return "";
      return (
        element.getAttribute?.("content") ||
        element.getAttribute?.("datetime") ||
        element.getAttribute?.("href") ||
        element.textContent ||
        ""
      ).trim();
    };
    const place = root.querySelector?.('[itemprop="location"]');
    events.push({
      name: prop("name"),
      startDate: prop("startDate"),
      endDate: prop("endDate"),
      description: prop("description"),
      url: prop("url") || doc.location?.href || "",
      location: place ? place.textContent.trim() : "",
    });
  }
  return events.map(eventFromObject).filter(Boolean);
};

/** Last deterministic layer: a heading plus the page's own <time> elements. */
BL.eventFromTimeTags = (doc) => {
  const times = [...(doc?.querySelectorAll?.("time[datetime]") || [])];
  if (!times.length) return [];
  const heading = EVENT_TEXT(doc.querySelector?.("h1")?.textContent) || eventMeta(doc, 'meta[property="og:title"]');
  const start = BL.eventDate(times[0].getAttribute("datetime"));
  if (!start) return [];
  const end = times[1] ? BL.eventDate(times[1].getAttribute("datetime")) : null;
  return [
    {
      title: heading,
      start: start.date,
      end: end && end.date > start.date ? end.date : new Date(start.date.getTime() + (start.allDay ? 86400000 : 3600000)),
      allDay: start.allDay,
      location: EVENT_TEXT(doc.querySelector?.('[class*="location"],[data-testid*="location"]')?.textContent),
      description: eventMeta(doc, 'meta[name="description"]'),
      url: doc.location?.href || "",
      source: "time",
    },
  ];
};

BL.eventFromIcsLink = async (href, win) => {
  try {
    const response = await (win?.fetch || fetch)(href, { credentials: "same-origin" });
    if (!response.ok) return null;
    const type = response.headers.get("content-type") || "";
    if (!/text\/calendar|text\/plain|application\/ics/i.test(type) && !/\.ics($|\?)/i.test(href)) return null;
    return BL.eventFromIcs(await response.text());
  } catch {
    return null;
  }
};

BL.eventIcsLinks = (doc) => {
  const links = [];
  const alternate = doc?.querySelector?.('link[rel="alternate"][type="text/calendar"]');
  if (alternate?.href) links.push(alternate.href);
  for (const anchor of doc?.querySelectorAll?.('a[href$=".ics"],a[href*=".ics?"]') || []) {
    if (anchor.href) links.push(anchor.href);
  }
  return [...new Set(links)].slice(0, 3);
};

/**
 * The Chrome-only layer. It is on-device, so nothing leaves the machine, and it
 * is only reached when every deterministic reader came back empty. A browser
 * without the model returns null, and the caller shows the failure message.
 */
BL.eventFromChromeAi = async (text) => {
  const model = globalThis.LanguageModel || globalThis.ai?.languageModel;
  if (!model || !text) return null;
  try {
    // "downloadable" means the model is not on this machine yet. Pulling a
    // multi-gigabyte model would be a worse trade than the message, so the tool
    // only uses a model that is already there.
    const availability = typeof model.availability === "function" ? await model.availability() : "available";
    if (!["available", "readily"].includes(availability)) return null;
    const session = await model.create();
    const reply = await session.prompt(
      `Extract the single event described below as JSON: {"name":string,"startDate":ISO8601,"endDate":ISO8601,"location":string}. Use the year given in the text; if no year is given, use ${new Date().getFullYear()}. Reply with JSON only.\n\n${text.slice(0, 4000)}`,
      {
        responseConstraint: {
          type: "object",
          properties: { name: { type: "string" }, startDate: { type: "string" }, endDate: { type: "string" }, location: { type: "string" } },
          required: ["name", "startDate"],
        },
      },
    );
    session.destroy?.();
    const json = JSON.parse(String(reply).replace(/^[^{]*/, "").replace(/[^}]*$/, ""));
    const event = eventFromObject({ ...json, url: location.href });
    return event ? { ...event, source: "ai" } : null;
  } catch {
    return null;
  }
};

BL.readEvent = async (doc, options = {}) => {
  const win = options.win || globalThis;
  for (const href of BL.eventIcsLinks(doc)) {
    const event = await BL.eventFromIcsLink(href, win);
    if (event) return { event, source: "ics" };
  }
  const jsonLd = BL.eventFromJsonLd([...(doc?.querySelectorAll?.('script[type="application/ld+json"]') || [])].map((script) => script.textContent));
  if (jsonLd.length) return { event: jsonLd[0], candidates: jsonLd, source: "json+ld" };
  const microdata = BL.eventFromMicrodata(doc);
  if (microdata.length) return { event: microdata[0], candidates: microdata, source: "microdata" };
  const timeTags = BL.eventFromTimeTags(doc);
  if (timeTags.length) return { event: timeTags[0], candidates: timeTags, source: "time" };
  const selection = String(options.selection || "").trim();
  if (selection) {
    const fromSelection = BL.eventFromText(selection);
    if (fromSelection) return { event: { ...fromSelection, title: selection.split("\n")[0].slice(0, 120), url: doc?.location?.href || "" }, source: "selection" };
  }
  const bodyText = String(doc?.body?.innerText || "").slice(0, 6000);
  const fromBody = BL.eventFromText(bodyText);
  if (fromBody) return { event: { ...fromBody, title: EVENT_TEXT(doc?.querySelector?.("h1")?.textContent) || doc?.title || "", url: doc?.location?.href || "" }, source: "text" };
  return { event: null, source: "none" };
};

/* ---------- writers ---------- */

const pad = (value) => String(value).padStart(2, "0");
const stamp = (date) => `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
const localDay = (date) => `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
const localIsoDay = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const isoStamp = (date) => `${date.toISOString().slice(0, 19)}Z`;
const localStamp = (date, allDay) =>
  allDay
    ? `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
    : `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;

BL.localZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
};

BL.googleCalendarUrl = (event) => {
  const params = new URLSearchParams();
  params.set("action", "TEMPLATE");
  // An all-day value is a calendar date, not an instant, so it is formatted from
  // the local calendar or a zone ahead of UTC would shift it a day earlier.
  const dates = event.allDay
    ? `${localDay(event.start)}/${localDay(event.end)}`
    : `${stamp(event.start)}/${stamp(event.end)}`;
  params.set("dates", dates);
  params.set("ctz", BL.localZone());
  params.set("text", event.title || "Event");
  if (event.location) params.set("location", event.location);
  const details = [event.description, event.url].filter(Boolean).join("\n\n");
  if (details) params.set("details", details);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
};

BL.outlookCalendarUrl = (event, host = "office") => {
  const base = host === "live" ? "https://outlook.live.com" : "https://outlook.office.com";
  const params = new URLSearchParams();
  params.set("path", "/calendar/action/compose");
  params.set("rru", "addevent");
  params.set("subject", event.title || "Event");
  if (event.allDay) {
    params.set("startdt", localIsoDay(event.start));
    params.set("enddt", localIsoDay(event.end));
    params.set("allday", "true");
  } else {
    params.set("startdt", isoStamp(event.start));
    params.set("enddt", isoStamp(event.end));
    params.set("allday", "false");
  }
  if (event.location) params.set("location", event.location);
  const body = [event.description, event.url].filter(Boolean).join("\n\n");
  if (body) params.set("body", body);
  return `${base}/calendar/0/deeplink/compose?${params.toString()}`;
};

const icsEscape = (value) =>
  String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");

/** RFC 5545 wants lines folded at 75 octets; long descriptions are the usual case. */
const icsFold = (line) => {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out = [];
  let current = "";
  let size = 0;
  for (const character of line) {
    const width = new TextEncoder().encode(character).length;
    if (size + width > 75) {
      out.push(current);
      current = ` ${character}`;
      size = 1 + width;
    } else {
      current += character;
      size += width;
    }
  }
  out.push(current);
  return out.join("\r\n");
};

BL.icsText = (event) => {
  const now = stamp(new Date());
  const uid = `${now}-${Math.random().toString(36).slice(2, 10)}@bookmarklet-library`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Bookmarklet Library//Event page to ICS//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${now}`,
  ];
  if (event.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${localStamp(event.start, true)}`);
    lines.push(`DTEND;VALUE=DATE:${localStamp(event.end, true)}`);
  } else {
    lines.push(`DTSTART:${stamp(event.start)}`);
    lines.push(`DTEND:${stamp(event.end)}`);
  }
  lines.push(`SUMMARY:${icsEscape(event.title || "Event")}`);
  if (event.location) lines.push(`LOCATION:${icsEscape(event.location)}`);
  if (event.description) lines.push(`DESCRIPTION:${icsEscape(event.description)}`);
  if (event.url) lines.push(`URL:${icsEscape(event.url)}`);
  lines.push("END:VEVENT", "END:VCALENDAR");
  return `${lines.map(icsFold).join("\r\n")}\r\n`;
};

/** Opens a prefilled calendar in a pop-up, with the address as the fallback. */
BL.openCalendar = (win, url, name) => {
  let popup = null;
  try {
    popup = win.open(url, name, "popup=yes,width=1000,height=780,menubar=no,toolbar=no");
  } catch {}
  if (popup) {
    popup.focus?.();
    return true;
  }
  win.prompt("Pop-up blocked. Open the event here:", url);
  return false;
};

BL.eventFailure = (win, what) => {
  win.alert(
    `No event could be read from this page${what ? ` (${what})` : ""}.\nTry opening the event's own page, selecting the event text first, or use a page with structured event data.`,
  );
};

/** Several events on one page (a listing) means one question, as a list. */
BL.chooseEvent = (candidates) =>
  new Promise((resolve) => {
    const host = document.createElement("div");
    host.id = "bl-choose-event-host";
    host.style.cssText = "position:fixed;inset:0;z-index:2147483647";
    (document.body || document.documentElement).append(host);
    const root = host.attachShadow({ mode: "open" });
    const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
    root.innerHTML = `<style>${CONVERTER_CSS}</style>
      <div class="bl-backdrop"><section class="bl-panel" role="dialog" aria-modal="true" aria-label="Choose an event">
        <header class="bl-head"><div><p class="bl-kicker">Bookmarklet</p><h2>Which event?</h2></div>
          <button class="bl-close" type="button" data-close aria-label="Close">×</button></header>
        <div class="bl-body"><ul class="bl-list" data-list></ul></div>
      </section></div>`;
    const close = (value) => {
      host.remove();
      resolve(value);
    };
    const list = root.querySelector("[data-list]");
    candidates.slice(0, 20).forEach((event, index) => {
      const row = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "bl-btn";
      button.style.cssText = "width:100%;text-align:left;display:flex;gap:10px;align-items:baseline";
      const title = document.createElement("span");
      title.className = "bl-name";
      title.textContent = event.title || `Event ${index + 1}`;
      const when = document.createElement("span");
      when.className = "bl-meta";
      when.textContent = dateFormat.format(event.start);
      button.append(title, when);
      button.addEventListener("click", () => close(event));
      row.append(button);
      list.append(row);
    });
    root.querySelector("[data-close]").addEventListener("click", () => close(null));
    document.addEventListener("keydown", function onKey(event) {
      if (event.key !== "Escape") return;
      document.removeEventListener("keydown", onKey);
      close(null);
    });
  });
