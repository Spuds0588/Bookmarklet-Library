import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const load = async (file, key) => {
  globalThis.__BL_TEST__ = {};
  new Function(await readFile(path.join(root, "bookmarklets", "files", file), "utf8"))();
  const value = globalThis.__BL_TEST__[key];
  delete globalThis.__BL_TEST__;
  return value;
};

const BL = await load("event-to-google-calendar.js", "BL");
// The shipped ICS reader is the oracle for what this part writes.
const { eventsFromCalendar } = await load("ics-to-google-calendar.js", "ics");

const EVENT = {
  "@context": "https://schema.org",
  "@type": "Event",
  name: "Launch night",
  startDate: "2026-12-06T19:00:00-05:00",
  endDate: "2026-12-06T21:30:00-05:00",
  location: {
    "@type": "Place",
    name: "Northwind Hall",
    address: { "@type": "PostalAddress", streetAddress: "12 Harbour Road", addressLocality: "Portland", addressRegion: "OR" },
  },
  description: "Doors at 6:30.",
  url: "https://example.com/launch",
};

const jsonLd = (value) => JSON.stringify(value);
const event = () => BL.eventFromJsonLd([jsonLd(EVENT)])[0];

test("a schema.org event becomes an absolute instant plus its place", () => {
  const parsed = event();
  assert.equal(parsed.title, "Launch night");
  assert.equal(parsed.start.toISOString(), "2026-12-07T00:00:00.000Z");
  assert.equal(parsed.end.toISOString(), "2026-12-07T02:30:00.000Z");
  assert.equal(parsed.allDay, false);
  assert.match(parsed.location, /Northwind Hall/);
  assert.match(parsed.location, /Portland/);
  assert.equal(parsed.description, "Doors at 6:30.");
  assert.equal(parsed.url, "https://example.com/launch");
});

test("@graph, @type arrays and typed events are all found", () => {
  assert.equal(BL.eventFromJsonLd([jsonLd({ "@graph": [{ "@type": "Organization", name: "x" }, { "@type": "MusicEvent", name: "Gig", startDate: "2026-12-06T20:00" }] })]).length, 1);
  assert.equal(BL.eventFromJsonLd([jsonLd({ "@type": ["Festival", "Event"], name: "Fair", startDate: "2026-12-06" })]).length, 1);
  assert.equal(BL.eventFromJsonLd([jsonLd({ "@type": "Organization", name: "Nope" })]).length, 0);
});

test("broken JSON and events without a date are ignored", () => {
  assert.deepEqual(BL.eventFromJsonLd(["{oops"]), []);
  assert.deepEqual(BL.eventFromJsonLd([jsonLd({ "@type": "Event", name: "No date" })]), []);
  assert.deepEqual(BL.eventFromJsonLd([]), []);
});

test("an event with no end gets a sensible one", () => {
  const timed = BL.eventFromJsonLd([jsonLd({ "@type": "Event", name: "Standup", startDate: "2026-12-07T09:00:00Z" })])[0];
  assert.equal(timed.end.getTime() - timed.start.getTime(), 3600000);
  const allDay = BL.eventFromJsonLd([jsonLd({ "@type": "Event", name: "Holiday", startDate: "2026-12-25" })])[0];
  assert.equal(allDay.allDay, true);
  assert.equal(allDay.end.getTime() - allDay.start.getTime(), 86400000);
});

test("microdata is read property by property", () => {
  const element = (attrs = {}, text = "") => ({
    getAttribute: (name) => attrs[name] ?? null,
    textContent: text,
  });
  const root = {
    querySelector: (selector) => {
      const name = /\[itemprop="([^"]+)"\]/.exec(selector)?.[1];
      if (!name) return null;
      if (name === "name") return element({}, "Launch night");
      if (name === "startDate") return element({ datetime: "2026-12-06T19:00:00-05:00" });
      if (name === "endDate") return element({ datetime: "2026-12-06T21:30:00-05:00" });
      if (name === "description") return element({}, "Doors at 6:30.");
      if (name === "url") return element({ href: "https://example.com/launch" });
      if (name === "location") return element({}, "Northwind Hall, Portland");
      return null;
    },
  };
  const doc = { querySelectorAll: () => [root], location: { href: "https://example.com/launch" } };
  const [parsed] = BL.eventFromMicrodata(doc);
  assert.equal(parsed.title, "Launch night");
  assert.equal(parsed.start.toISOString(), "2026-12-07T00:00:00.000Z");
  assert.equal(parsed.location, "Northwind Hall, Portland");
  assert.equal(parsed.url, "https://example.com/launch");
});

test("an iCalendar VEVENT on the page is read with its zone", () => {
  const ics = [
    "BEGIN:VCALENDAR",
    "BEGIN:VEVENT",
    "DTSTART;TZID=America/New_York:20261206T190000",
    "DTEND;TZID=America/New_York:20261206T213000",
    "SUMMARY:Launch night\\, with food",
    "LOCATION:Northwind Hall\\; Portland",
    "DESCRIPTION:Line one\\nLine two",
    "URL:https://example.com/launch",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const parsed = BL.eventFromIcs(ics);
  assert.equal(parsed.title, "Launch night, with food");
  assert.equal(parsed.location, "Northwind Hall; Portland");
  assert.equal(parsed.description, "Line one\nLine two");
  assert.equal(parsed.start.toISOString(), "2026-12-07T00:00:00.000Z");
  assert.equal(parsed.allDay, false);
});

test("a date-only VEVENT stays an all-day event", () => {
  const ics = "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20261206\r\nDTEND;VALUE=DATE:20261207\r\nSUMMARY:Holiday\r\nEND:VEVENT\r\nEND:VCALENDAR";
  const parsed = BL.eventFromIcs(ics);
  assert.equal(parsed.allDay, true);
  assert.equal(parsed.start.getDate(), 6);
  assert.equal(parsed.start.getMonth(), 11);
  assert.equal(parsed.end.getDate(), 7);
});

test("prose with a date and a time range is read", () => {
  const parsed = BL.eventFromText("Saturday, December 6, 2026 · 7:00 PM – 9:30 PM");
  assert.equal(parsed.allDay, false);
  assert.equal(parsed.start.getFullYear(), 2026);
  assert.equal(parsed.start.getMonth(), 11);
  assert.equal(parsed.start.getDate(), 6);
  assert.equal(parsed.start.getHours(), 19);
  assert.equal(parsed.end.getHours(), 21);
  assert.equal(parsed.end.getMinutes(), 30);
});

test("other date shapes and 24 hour times are read", () => {
  const iso = BL.eventFromText("2026-12-03 doors 19:00");
  assert.equal(iso.start.getDate(), 3);
  assert.equal(iso.start.getHours(), 19);
  const dayFirst = BL.eventFromText("3 December 2026 at 19:00");
  assert.equal(dayFirst.start.getDate(), 3);
  assert.equal(dayFirst.start.getHours(), 19);
  const noTime = BL.eventFromText("Holiday on 2026-12-25");
  assert.equal(noTime.allDay, true);
  assert.equal(noTime.end.getTime() - noTime.start.getTime(), 86400000);
});

test("prose without a date produces nothing rather than a guess", () => {
  assert.equal(BL.eventFromText("Join us for a great evening"), null);
  assert.equal(BL.eventFromText(""), null);
});

test("the Google link carries the instant, the title, the place and the source", () => {
  const url = new URL(BL.googleCalendarUrl(event()));
  assert.equal(url.searchParams.get("action"), "TEMPLATE");
  assert.equal(url.searchParams.get("dates"), "20261207T000000Z/20261207T023000Z");
  assert.equal(url.searchParams.get("text"), "Launch night");
  assert.match(url.searchParams.get("location"), /Northwind Hall/);
  assert.match(url.searchParams.get("details"), /Doors at 6:30/);
  assert.match(url.searchParams.get("details"), /https:\/\/example.com\/launch/);
});

test("an all-day event keeps its calendar date in both links", () => {
  const allDay = BL.eventFromJsonLd([jsonLd({ "@type": "Event", name: "Holiday", startDate: "2026-12-25" })])[0];
  const google = new URL(BL.googleCalendarUrl(allDay));
  assert.equal(google.searchParams.get("dates"), "20261225/20261226");
  const outlook = new URL(BL.outlookCalendarUrl(allDay, "office"));
  assert.equal(outlook.searchParams.get("startdt"), "2026-12-25");
  assert.equal(outlook.searchParams.get("enddt"), "2026-12-26");
  assert.equal(outlook.searchParams.get("allday"), "true");
});

test("the two Outlook hosts are different URLs with the same parameters", () => {
  const work = new URL(BL.outlookCalendarUrl(event(), "office"));
  const personal = new URL(BL.outlookCalendarUrl(event(), "live"));
  assert.equal(work.host, "outlook.office.com");
  assert.equal(personal.host, "outlook.live.com");
  for (const url of [work, personal]) {
    assert.equal(url.pathname, "/calendar/0/deeplink/compose");
    assert.equal(url.searchParams.get("path"), "/calendar/action/compose");
    assert.equal(url.searchParams.get("rru"), "addevent");
    assert.equal(url.searchParams.get("subject"), "Launch night");
    assert.equal(url.searchParams.get("startdt"), "2026-12-07T00:00:00Z");
    assert.equal(url.searchParams.get("enddt"), "2026-12-07T02:30:00Z");
    assert.equal(url.searchParams.get("allday"), "false");
    assert.match(url.searchParams.get("body"), /Doors at 6:30/);
  }
});

test("the ICS file is a valid VEVENT the shipped reader can read back", () => {
  const text = BL.icsText(event());
  assert.match(text, /^BEGIN:VCALENDAR\r\n/);
  assert.match(text, /\r\nEND:VCALENDAR\r\n$/);
  assert.match(text, /DTSTART:20261207T000000Z/);
  assert.match(text, /DTEND:20261207T023000Z/);
  assert.match(text, /SUMMARY:Launch night/);
  assert.match(text, /LOCATION:Northwind Hall\\, 12 Harbour Road\\, Portland\\, OR/);
  assert.match(text, /DESCRIPTION:Doors at 6:30\./);
  assert.match(text, /UID:/);
  assert.match(text, /DTSTAMP:\d{8}T\d{6}Z/);

  const [readBack] = eventsFromCalendar(text);
  assert.equal(readBack.title, "Launch night");
  assert.equal(readBack.dates, "20261207T000000Z/20261207T023000Z");
  assert.equal(readBack.allDay, false);
  assert.match(readBack.location, /Northwind Hall/);
  assert.equal(readBack.details, "Doors at 6:30.");
});

test("the ICS writer escapes text and folds long lines at 75 octets", () => {
  const long = "A description with commas, semicolons; and a line break\nand a very long tail that keeps going so the line has to fold somewhere.";
  const text = BL.icsText({
    title: "Lunch, then a walk",
    start: new Date("2026-12-06T12:00:00Z"),
    end: new Date("2026-12-06T13:00:00Z"),
    allDay: false,
    location: "",
    description: long,
    url: "",
  });
  assert.match(text, /SUMMARY:Lunch\\, then a walk/);
  assert.match(text, /DESCRIPTION:A description with commas\\, semicolons\\; and a line break\\n/);
  for (const line of text.split("\r\n")) {
    assert.ok(new TextEncoder().encode(line).length <= 75, `line too long: ${line}`);
  }
  const [readBack] = eventsFromCalendar(text);
  assert.equal(readBack.title, "Lunch, then a walk");
  assert.match(readBack.details, /line break/);
});

test("the ICS writer keeps an all-day event as a date, not an instant", () => {
  const allDay = BL.eventFromJsonLd([jsonLd({ "@type": "Event", name: "Holiday", startDate: "2026-12-25" })])[0];
  const text = BL.icsText(allDay);
  assert.match(text, /DTSTART;VALUE=DATE:20261225/);
  assert.match(text, /DTEND;VALUE=DATE:20261226/);
});
