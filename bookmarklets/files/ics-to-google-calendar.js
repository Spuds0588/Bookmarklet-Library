/**
 * @name 📅 ICS to Google Calendar
 * @category files
 * @description Read .ics files and open a prefilled Google Calendar link for each event, guests, reminder and availability included, so an invite lands in a calendar without connecting an account.
 * @tags ics, icalendar, calendar, google calendar, event, invite, import, schedule
 * @traits network, self-contained, no-cors
 * @added 2026-12-03
 * @featured false
 */
(() => {
  const HOST_ID = "bl-ics-host";
  const CALENDAR = "https://calendar.google.com/calendar/render?action=TEMPLATE";
  const DETAILS_MAX = 1500;
  const HOUR = 3600000;
  const DAY = 86400000;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /* iCalendar text ------------------------------------------------------ */

  // A long line is folded onto the next one with a leading space or tab.
  function unfold(text) {
    return String(text).replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "");
  }

  // RFC 5545 escapes only these five, and \n is the only one that is not itself.
  function unescapeText(value) {
    return String(value).replace(/\\([\\;,nN])/g, (_, character) =>
      character === "n" || character === "N" ? "\n" : character,
    );
  }

  function firstOutside(text, separator) {
    let quoted = false;
    for (let index = 0; index < text.length; index++) {
      const character = text[index];
      if (character === '"') quoted = !quoted;
      else if (character === separator && !quoted) return index;
    }
    return -1;
  }

  function splitOutside(text, separator) {
    const parts = [];
    let quoted = false;
    let start = 0;
    for (let index = 0; index < text.length; index++) {
      const character = text[index];
      if (character === '"') quoted = !quoted;
      else if (character === separator && !quoted) {
        parts.push(text.slice(start, index));
        start = index + 1;
      }
    }
    parts.push(text.slice(start));
    return parts;
  }

  // NAME;PARAM=value;PARAM="quoted:value":value
  function parseProperty(line) {
    const cut = firstOutside(line, ":");
    if (cut < 0) return null;
    const head = line.slice(0, cut);
    const value = line.slice(cut + 1);
    const [rawName, ...rawParams] = splitOutside(head, ";");
    const params = {};
    for (const raw of rawParams) {
      const equals = raw.indexOf("=");
      if (equals < 0) continue;
      params[raw.slice(0, equals).trim().toUpperCase()] = raw
        .slice(equals + 1)
        .replace(/^"|"$/g, "")
        .trim();
    }
    return { name: rawName.trim().toUpperCase(), params, value };
  }

  const pad = (value, length = 2) => String(value).padStart(length, "0");

  // Wall clock, written the way iCalendar writes it. All-day values have no time.
  function stamp(ms, { dateOnly = false, utc = false } = {}) {
    const date = new Date(ms);
    const day = `${pad(date.getUTCFullYear(), 4)}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`;
    if (dateOnly) return day;
    return `${day}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}${utc ? "Z" : ""}`;
  }

  const DATE = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/i;

  function parseDate(property) {
    if (!property) return null;
    const match = DATE.exec(property.value.trim());
    if (!match) return null;
    const [, year, month, day, hour, minute, second, utc] = match;
    const allDay = hour === undefined;
    return {
      allDay,
      // The same numbers whether or not the value is really UTC; the zone tells
      // us which and the formatter decides whether it has to move.
      wall: Date.UTC(+year, +month - 1, +day, +(hour ?? 0), +(minute ?? 0), +(second ?? 0)),
      utc: Boolean(utc),
      zone: allDay ? null : property.params.TZID || null,
    };
  }

  function durationMs(value) {
    const match = /^([+-]?)P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i.exec(
      String(value).trim(),
    );
    if (!match) return null;
    const [, sign, weeks, days, hours, minutes, seconds] = match;
    const total =
      ((Number(weeks ?? 0) * 7 + Number(days ?? 0)) * 24 + Number(hours ?? 0)) * 60 * 60000 +
      Number(minutes ?? 0) * 60000 +
      Number(seconds ?? 0) * 1000;
    return sign === "-" ? -total : total;
  }

  // Some producers write a Mozilla path in TZID instead of a zone name.
  const zoneName = (zone) => String(zone ?? "").replace(/^\/mozilla\.org\/[^/]+\//, "").trim();

  const zoneFormatters = new Map();

  function zoneOffset(wall, zone) {
    let formatter = zoneFormatters.get(zone);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        hour12: false,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      zoneFormatters.set(zone, formatter);
    }
    const parts = {};
    for (const part of formatter.formatToParts(new Date(wall))) parts[part.type] = part.value;
    const asUtc = Date.UTC(
      +parts.year,
      +parts.month - 1,
      +parts.day,
      +parts.hour % 24,
      +parts.minute,
      +parts.second,
    );
    return asUtc - wall;
  }

  // Converts a wall clock in `zone` to the instant it names, or null when the
  // browser does not know that zone. Two passes settle a DST boundary.
  function toUtcInstant(wall, zone) {
    if (!zone) return null;
    try {
      const first = zoneOffset(wall, zone);
      return wall - zoneOffset(wall - first, zone);
    } catch {
      return null;
    }
  }

  function dayLabel(ms) {
    const date = new Date(ms);
    return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  }

  function timeLabel(ms) {
    const date = new Date(ms);
    return `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
  }

  const sameDay = (a, b) => stamp(a, { dateOnly: true }) === stamp(b, { dateOnly: true });

  function describeWhen(start, end, allDay, zone, utc) {
    if (allDay) {
      const last = end - DAY;
      return sameDay(start, last)
        ? `${dayLabel(start)} (all day)`
        : `${dayLabel(start)} – ${dayLabel(last)} (all day)`;
    }
    const span = sameDay(start, end)
      ? `${dayLabel(start)}, ${timeLabel(start)}–${timeLabel(end)}`
      : `${dayLabel(start)} ${timeLabel(start)} – ${dayLabel(end)} ${timeLabel(end)}`;
    const label = zone || (utc ? "UTC" : "");
    return label ? `${span} (${label})` : span;
  }

  /* Events -------------------------------------------------------------- */

  function toEvent(entry) {
    const properties = entry.properties;
    if ((properties.STATUS?.value ?? "").trim().toUpperCase() === "CANCELLED") return null;
    const start = parseDate(properties.DTSTART);
    if (!start) return null;

    const end = parseDate(properties.DTEND);
    const duration = properties.DURATION ? durationMs(properties.DURATION.value) : null;
    const fallback = start.allDay ? DAY : HOUR;
    let endWall;
    if (end && end.allDay === start.allDay) endWall = end.wall;
    else if (duration) endWall = start.wall + duration;
    else endWall = start.wall + fallback;
    if (endWall <= start.wall) endWall = start.wall + fallback;

    const notes = [];
    let dates;
    let zone = null;

    if (start.allDay) {
      // Google wants date-only values, and its end date is exclusive like the ICS one.
      dates = `${stamp(start.wall, { dateOnly: true })}/${stamp(endWall, { dateOnly: true })}`;
    } else if (start.utc) {
      dates = `${stamp(start.wall, { utc: true })}/${stamp(endWall, { utc: true })}`;
    } else if (start.zone) {
      const name = zoneName(start.zone);
      const startUtc = toUtcInstant(start.wall, name);
      const endUtc = toUtcInstant(endWall, name);
      if (startUtc !== null && endUtc !== null) {
        dates = `${stamp(startUtc, { utc: true })}/${stamp(endUtc, { utc: true })}`;
      } else {
        // The browser cannot place this zone, so the clock time is sent as
        // written and Google is asked to read it in that zone by name.
        dates = `${stamp(start.wall)}/${stamp(endWall)}`;
        zone = name;
        notes.push(`${name} is not a zone this browser knows; times are sent as written`);
      }
    } else {
      dates = `${stamp(start.wall)}/${stamp(endWall)}`;
      notes.push("no time zone in the file");
    }

    const rule = (properties.RRULE?.value ?? "").trim();
    const recur = rule ? (/^RRULE:/i.test(rule) ? rule : `RRULE:${rule}`) : null;
    if (recur) notes.push("repeats");

    const description = unescapeText(properties.DESCRIPTION?.value ?? "").trim();
    const link = unescapeText(properties.URL?.value ?? "").trim();
    const details = description || link;

    const guests = guestsFor(entry);
    const reminders = remindersFor(entry, start.wall, endWall);
    const transp = (properties.TRANSP?.value ?? "").trim().toUpperCase();
    const classification = (properties.CLASS?.value ?? "").trim().toUpperCase();
    if (guests.length) notes.push(`${guests.length} guest${guests.length === 1 ? "" : "s"}`);
    if (reminders.length) {
      notes.push(
        (reminders.length === 1 ? `reminder ${reminders[0]} min before` : `${reminders.length} reminders`) +
          " (not carried)",
      );
    }

    return {
      title: (unescapeText(properties.SUMMARY?.value ?? "").trim() || "Untitled event").slice(0, 300),
      dates,
      zone,
      recur,
      allDay: start.allDay,
      location: unescapeText(properties.LOCATION?.value ?? "").trim().slice(0, 300),
      details: details.length > DETAILS_MAX ? `${details.slice(0, DETAILS_MAX)}…` : details,
      start: start.wall,
      end: endWall,
      utc: start.utc,
      when: describeWhen(start.wall, endWall, start.allDay, start.utc ? null : start.zone ? zoneName(start.zone) : null, start.utc),
      guests,
      reminders,
      availability: transp === "OPAQUE" ? "BUSY" : transp === "TRANSPARENT" ? "AVAILABLE" : null,
      visibility: ["PUBLIC", "PRIVATE", "CONFIDENTIAL"].includes(classification) ? classification : null,
      notes,
    };
  }

  // A person on the invite: a mailto with an address in it, not a room, not a
  // resource, and not somebody who has already said no.
  function guestOf(property) {
    const value = property.value.trim();
    const address = (/^mailto:(.+)$/i.exec(value)?.[1] ?? value).trim();
    if (!/^[^\s@,;:"]+@[^\s@,;:]+\.[^\s@,;:"]+$/.test(address)) return null;
    const type = (property.params.CUTYPE ?? "INDIVIDUAL").trim().toUpperCase();
    if (type === "ROOM" || type === "RESOURCE") return null;
    if ((property.params.PARTSTAT ?? "").trim().toUpperCase() === "DECLINED") return null;
    return {
      address,
      optional: (property.params.ROLE ?? "").trim().toUpperCase() === "OPT-PARTICIPANT",
    };
  }

  function guestsFor(entry) {
    const guests = [];
    const seen = new Set();
    for (const property of [entry.properties.ORGANIZER, ...entry.attendees]) {
      if (!property) continue;
      const guest = guestOf(property);
      const key = guest?.address.toLowerCase();
      if (!guest || seen.has(key)) continue;
      seen.add(key);
      guests.push(guest);
    }
    return guests;
  }

  // Google takes a reminder as minutes before the start, capped at four weeks
  // and five rows. A VALARM trigger is either a duration or an absolute time.
  const REMINDERS_MAX = 5;
  const REMINDER_MINUTES_MAX = 28 * 1440;

  function minutesBefore(alarm, start, end) {
    const trigger = alarm.TRIGGER;
    if (!trigger) return null;
    const value = trigger.value.trim();
    const related = (trigger.params.RELATED ?? "").trim().toUpperCase() === "END";
    let firesAt;
    if ((trigger.params.VALUE ?? "").trim().toUpperCase() === "DATE-TIME") {
      const match = DATE.exec(value);
      if (!match) return null;
      firesAt = Date.UTC(+match[1], +match[2] - 1, +match[3], +(match[4] ?? 0), +(match[5] ?? 0), +(match[6] ?? 0));
    } else {
      if (!/^-?P/i.test(value)) return null;
      const span = durationMs(value);
      if (span === null) return null;
      firesAt = (related ? end : start) + span;
    }
    // Google only says how long before the start, so a reminder that fires at
    // or after the start has no way to travel and is left out.
    return Math.round((start - firesAt) / 60000);
  }

  // The reminder is read so the panel can say what the invite asked for. It is
  // not sent: Google's erem parameter adds a reminder row and then ignores the
  // numbers in it, which replaces the calendar's default with a zero-minute
  // email, so a wrong reminder is worse than none.
  function remindersFor(entry, start, end) {
    const reminders = [];
    for (const alarm of entry.alarms) {
      const action = (alarm.ACTION?.value ?? "DISPLAY").trim().toUpperCase();
      if (action !== "DISPLAY" && action !== "EMAIL") continue;
      const minutes = minutesBefore(alarm, start, end);
      if (minutes === null || minutes < 0 || minutes > REMINDER_MINUTES_MAX) continue;
      reminders.push(minutes);
    }
    return reminders.slice(0, REMINDERS_MAX);
  }

  function eventsFromCalendar(text) {
    let entry = null;
    let alarm = null;
    const found = [];
    for (const raw of unfold(text).split("\n")) {
      const line = raw.trim();
      if (!line) continue;
      const property = parseProperty(line);
      if (!property) continue;
      const value = property.value.trim().toUpperCase();
      if (property.name === "BEGIN" && value === "VEVENT") {
        entry = { properties: {}, attendees: [], alarms: [] };
        alarm = null;
        continue;
      }
      if (property.name === "BEGIN" && value === "VALARM" && entry) {
        alarm = {};
        continue;
      }
      if (property.name === "END" && value === "VALARM") {
        if (entry && alarm) entry.alarms.push(alarm);
        alarm = null;
        continue;
      }
      if (property.name === "END" && value === "VEVENT") {
        if (entry) found.push(entry);
        entry = null;
        alarm = null;
        continue;
      }
      if (!entry) continue;
      if (alarm) {
        if (!alarm[property.name]) alarm[property.name] = property;
        continue;
      }
      // Attendees repeat, so they are collected; every other property keeps its
      // first occurrence, which is the one the link carries.
      if (property.name === "ATTENDEE") {
        entry.attendees.push(property);
        continue;
      }
      if (!entry.properties[property.name]) entry.properties[property.name] = property;
    }
    return found.map(toEvent).filter(Boolean);
  }

  function googleUrl(event) {
    const params = [
      ["text", event.title],
      ["dates", event.dates],
    ];
    if (event.zone) params.push(["ctz", event.zone]);
    if (event.location) params.push(["location", event.location]);
    if (event.details) params.push(["details", event.details]);
    if (event.recur) params.push(["recur", event.recur]);
    if (event.availability) params.push(["crm", event.availability]);
    if (event.visibility) params.push(["icc", event.visibility]);
    // One add per guest, so a comma inside an address cannot split the list.
    for (const guest of event.guests) params.push(["add", guest.optional ? `${guest.address}_o` : guest.address]);
    return CALENDAR + params.map(([key, value]) => `&${key}=${encodeURIComponent(value)}`).join("");
  }

  /* Panel --------------------------------------------------------------- */

  const CSS = `
    :root, body { color-scheme: light dark; }
    .wrap { position: fixed; inset: 0; z-index: 2147483647; display: flex; align-items: center; justify-content: center;
      background: rgba(0,0,0,.72); font: 14px/1.5 system-ui, -apple-system, sans-serif; color: #111; }
    .panel { display: flex; flex-direction: column; width: min(720px, 94vw); max-height: min(680px, 88vh);
      background: #fbfaf8; border: 1px solid #111; box-shadow: 0 24px 60px rgba(0,0,0,.45); }
    .head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 12px 14px;
      border-bottom: 1px solid #111; }
    .title { margin: 0; font-size: 15px; font-weight: 600; }
    .meta { margin: 3px 0 0; font: 600 9.5px/1.4 ui-monospace, monospace; letter-spacing: .08em;
      text-transform: uppercase; color: #666; }
    .close { flex: none; padding: 4px 8px; border: 1px solid #111; background: transparent; color: #111;
      font: 600 10px/1 ui-monospace, monospace; letter-spacing: .08em; text-transform: uppercase; cursor: pointer; }
    .drop { margin: 14px; padding: 18px 16px; border: 1px dashed #111; text-align: center; }
    .drop.over { background: #111; color: #fbfaf8; }
    .drop-title { margin: 0; font-size: 16px; font-weight: 600; }
    .drop-hint { margin: 6px auto 12px; max-width: 46ch; color: #555; font-size: 12.5px; }
    .drop.over .drop-hint { color: #d8d5d0; }
    .pick { padding: 7px 12px; border: 1px solid currentColor; background: transparent; color: #111;
      font: 600 10px/1 ui-monospace, monospace; letter-spacing: .08em; text-transform: uppercase; cursor: pointer; }
    .drop.over .pick { color: #fbfaf8; }
    .list { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 0 14px 4px; }
    .empty { margin: 0 0 12px; color: #666; font-size: 12.5px; }
    .file { margin-bottom: 12px; border: 1px solid #111; }
    .fname { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; margin: 0;
      padding: 7px 10px; border-bottom: 1px solid #111; background: #f1efec;
      font: 600 11px/1.4 ui-monospace, monospace; overflow-wrap: anywhere; }
    .fmeta { flex: none; color: #666; font: 600 9.5px/1.4 ui-monospace, monospace; letter-spacing: .06em;
      text-transform: uppercase; }
    .events { margin: 0; padding: 0; list-style: none; }
    .events li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 9px 10px;
      border-top: 1px solid #ddd; }
    .events li:first-child { border-top: 0; }
    .etext { min-width: 0; }
    .etitle { margin: 0; font-size: 13.5px; font-weight: 600; overflow-wrap: anywhere; }
    .emeta { margin: 2px 0 0; font: 11px/1.4 ui-monospace, monospace; color: #555; overflow-wrap: anywhere; }
    .add { flex: none; padding: 6px 10px; border: 1px solid #111; background: #111; color: #fbfaf8;
      font: 600 10px/1 ui-monospace, monospace; letter-spacing: .08em; text-transform: uppercase;
      text-decoration: none; cursor: pointer; }
    .foot { padding: 10px 14px; border-top: 1px solid #111; color: #555; font-size: 11.5px; }
    @media (prefers-color-scheme:dark) {
      body { background: #121212 !important; }
      .wrap { color: #f5f5f5; }
      .panel { background: #121212; border-color: #f5f5f5; box-shadow: 0 24px 60px rgba(0,0,0,.7); }
      .head, .foot { border-color: #3a3a3a; }
      .meta, .drop-hint, .empty, .fmeta, .emeta, .foot { color: #a8a8a8; }
      .close, .pick { border-color: #3a3a3a; color: #f5f5f5; }
      .drop { border-color: #5a5a5a; }
      .drop.over { background: #f5f5f5; color: #111; }
      .drop.over .drop-hint, .drop.over .pick { color: #555; }
      .file { border-color: #3a3a3a; }
      .fname { border-color: #3a3a3a; background: #1b1b1b; }
      .events li { border-top-color: #2e2e2e; }
      .add { background: #f5f5f5; border-color: #f5f5f5; color: #111; }
    }
  `;

  let active = null;

  function stylesApply(host) {
    host.style.cssText = "position:fixed;inset:0;z-index:2147483647";
    return getComputedStyle(host).position === "fixed";
  }

  // A panel in the page first; then a floating window; then a pop-up. The same
  // DOC renders all three, so the UI code below never asks where it is.
  function mountOverlay() {
    document.getElementById(HOST_ID)?.remove();
    const host = document.createElement("div");
    host.id = HOST_ID;
    document.body.append(host);
    const root = host.attachShadow ? host.attachShadow({ mode: "open" }) : null;
    if (!root || !stylesApply(host)) {
      host.remove();
      return null;
    }
    return {
      kind: "overlay",
      doc: document,
      styleTarget: root,
      add(node) {
        root.append(node);
      },
      onKey(handler) {
        window.addEventListener("keydown", handler, true);
      },
      offKey(handler) {
        window.removeEventListener("keydown", handler, true);
      },
      close() {
        host.remove();
      },
    };
  }

  function windowFrame(kind, doc, close) {
    doc.body.style.cssText = "margin:0;background:#fbfaf8";
    return {
      kind,
      doc,
      styleTarget: doc,
      add(node) {
        (node.tagName === "STYLE" ? doc.head : doc.body).append(node);
      },
      onKey(handler) {
        doc.addEventListener("keydown", handler, true);
      },
      offKey(handler) {
        doc.removeEventListener("keydown", handler, true);
      },
      close,
    };
  }

  async function mountPip() {
    if (!("documentPictureInPicture" in window)) return null;
    const pip = await documentPictureInPicture.requestWindow({ width: 720, height: 640 });
    return windowFrame("pip", pip.document, () => pip.close());
  }

  function mountPopup() {
    const popup = window.open("", "BL_ICS", "popup=yes,width=720,height=640");
    if (!popup) return null;
    popup.document.title = "ICS to Google Calendar";
    return windowFrame("popup", popup.document, () => popup.close());
  }

  // A page's style-src can drop a <style> in a borrowed document; a
  // constructable stylesheet is not covered by that rule.
  function applyStyles(frame) {
    try {
      if ("adoptedStyleSheets" in frame.styleTarget && globalThis.CSSStyleSheet?.prototype?.replaceSync) {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(CSS);
        frame.styleTarget.adoptedStyleSheets = [...frame.styleTarget.adoptedStyleSheets, sheet];
        return;
      }
    } catch {}
    const style = frame.doc.createElement("style");
    style.textContent = CSS;
    frame.add(style);
  }

  function readText(file) {
    if (typeof file.text === "function") return file.text();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });
  }

  async function openPanel() {
    if (active) return;
    const frame = mountOverlay() ?? (await mountPip().catch(() => null)) ?? mountPopup();
    if (!frame) {
      alert("[ICS] Allow pop-ups for this site, then click the bookmark again.");
      return;
    }
    active = frame;
    applyStyles(frame);

    const doc = frame.doc;
    const state = { files: [] };

    const wrap = doc.createElement("div");
    wrap.className = "wrap";
    const panel = doc.createElement("section");
    panel.className = "panel";
    wrap.append(panel);
    frame.add(wrap);
    wrap.addEventListener("click", (event) => {
      if (event.target === wrap) close();
    });

    function close() {
      frame.offKey(onKey);
      active = null;
      frame.close();
    }
    function onKey(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    }
    frame.onKey(onKey);

    const drop = doc.createElement("div");
    drop.className = "drop";
    const dropTitle = doc.createElement("p");
    dropTitle.className = "drop-title";
    dropTitle.textContent = "Drop .ics files here";
    const dropHint = doc.createElement("p");
    dropHint.className = "drop-hint";
    dropHint.textContent =
      "Each event gets its own prefilled Google Calendar link, with its guests, reminder and availability. Nothing is uploaded and no account is connected.";
    const pick = doc.createElement("button");
    pick.type = "button";
    pick.className = "pick";
    pick.textContent = "Choose files";
    const input = doc.createElement("input");
    input.type = "file";
    input.accept = ".ics,text/calendar";
    input.multiple = true;
    input.hidden = true;
    pick.addEventListener("click", () => input.click());
    input.addEventListener("change", () => {
      const files = [...(input.files ?? [])];
      input.value = "";
      void addFiles(files);
    });
    for (const type of ["dragenter", "dragover"]) {
      drop.addEventListener(type, (event) => {
        event.preventDefault();
        drop.classList.add("over");
      });
    }
    for (const type of ["dragleave", "dragend"]) {
      drop.addEventListener(type, () => drop.classList.remove("over"));
    }
    drop.addEventListener("drop", (event) => {
      event.preventDefault();
      drop.classList.remove("over");
      const files = [...(event.dataTransfer?.files ?? [])];
      if (files.length) void addFiles(files);
    });
    drop.append(dropTitle, dropHint, pick, input);

    async function addFiles(files) {
      for (const file of files) {
        if (!file) continue;
        const entry = { name: file.name || "calendar.ics", events: [], note: "" };
        try {
          const text = await readText(file);
          entry.events = eventsFromCalendar(text);
          if (!entry.events.length) {
            entry.note = /BEGIN:VCALENDAR/i.test(text) ? "no events" : "not an iCalendar file";
          }
        } catch {
          entry.note = "could not be read";
        }
        state.files.push(entry);
      }
      draw();
    }

    function fileBlock(file) {
      const block = doc.createElement("div");
      block.className = "file";
      const name = doc.createElement("p");
      name.className = "fname";
      name.append(doc.createTextNode(file.name));
      const count = doc.createElement("span");
      count.className = "fmeta";
      const many = file.events.length !== 1;
      count.textContent = file.note || `${file.events.length} event${many ? "s" : ""}`;
      name.append(count);
      block.append(name);
      if (!file.events.length) return block;
      const rows = doc.createElement("ul");
      rows.className = "events";
      for (const event of file.events) {
        const row = doc.createElement("li");
        const text = doc.createElement("div");
        text.className = "etext";
        const title = doc.createElement("p");
        title.className = "etitle";
        title.textContent = event.title;
        const meta = doc.createElement("p");
        meta.className = "emeta";
        meta.textContent = [event.when, ...event.notes].filter(Boolean).join(" · ");
        text.append(title, meta);
        const add = doc.createElement("a");
        add.className = "add";
        add.href = googleUrl(event);
        add.target = "_blank";
        add.rel = "noreferrer noopener";
        add.textContent = "Add";
        row.append(text, add);
        rows.append(row);
      }
      block.append(rows);
      return block;
    }

    function draw() {
      panel.replaceChildren();

      const head = doc.createElement("header");
      head.className = "head";
      const titles = doc.createElement("div");
      const title = doc.createElement("h2");
      title.className = "title";
      title.textContent = "📅 ICS → Google Calendar";
      const meta = doc.createElement("p");
      meta.className = "meta";
      const total = state.files.reduce((sum, file) => sum + file.events.length, 0);
      meta.textContent = state.files.length
        ? `${state.files.length} file${state.files.length === 1 ? "" : "s"} · ${total} event${total === 1 ? "" : "s"}`
        : "no files yet";
      titles.append(title, meta);
      const closeButton = doc.createElement("button");
      closeButton.type = "button";
      closeButton.className = "close";
      closeButton.textContent = "Close";
      closeButton.addEventListener("click", close);
      head.append(titles, closeButton);

      const list = doc.createElement("div");
      list.className = "list";
      if (!state.files.length) {
        const empty = doc.createElement("p");
        empty.className = "empty";
        empty.textContent = "Events appear here once you pick a file.";
        list.append(empty);
      }
      for (const file of state.files) list.append(fileBlock(file));

      const foot = doc.createElement("footer");
      foot.className = "foot";
      foot.textContent =
        "Each Add opens Google Calendar with the event filled in, guests included. Nothing is saved, and nobody is invited, until you save it there.";

      panel.append(head, drop, list, foot);
    }

    draw();
  }

  if (globalThis.__BL_TEST__) {
    globalThis.__BL_TEST__.ics = {
      unfold,
      unescapeText,
      parseProperty,
      parseDate,
      durationMs,
      zoneName,
      eventsFromCalendar,
      googleUrl,
    };
  } else if (document?.body) {
    void openPanel();
  }
})();
