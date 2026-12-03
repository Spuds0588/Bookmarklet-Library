import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// The tool exposes its pure helpers and opens no panel when __BL_TEST__ is set,
// so the parser and the link builder can be checked without a DOM.
globalThis.__BL_TEST__ = {};
new Function(await readFile(path.join(root, "bookmarklets", "files", "ics-to-google-calendar.js"), "utf8"))();
const { unfold, unescapeText, parseProperty, durationMs, zoneName, eventsFromCalendar, googleUrl } =
  globalThis.__BL_TEST__.ics;
delete globalThis.__BL_TEST__;

// A real calendar file, CRLF line endings and all.
const calendar = (...eventLines) =>
  ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//test//EN", "BEGIN:VEVENT", ...eventLines, "END:VEVENT", "END:VCALENDAR"].join(
    "\r\n",
  );

const one = (...eventLines) => {
  const events = eventsFromCalendar(calendar(...eventLines));
  assert.equal(events.length, 1);
  return events[0];
};

test("lines unfold and escapes come back as text", () => {
  assert.equal(unfold("SUMMARY:Hello\r\n World"), "SUMMARY:HelloWorld");
  assert.equal(unfold("SUMMARY:One\n\ttwo"), "SUMMARY:Onetwo");
  assert.equal(unescapeText("Lunch\\, then a walk\\; home"), "Lunch, then a walk; home");
  assert.equal(unescapeText("Line one\\nLine two"), "Line one\nLine two");
  assert.equal(unescapeText("C:\\\\temp"), "C:\\temp");
});

test("a property keeps its quoted parameters and its colon", () => {
  const property = parseProperty('DTSTART;TZID="America/New_York";VALUE=DATE-TIME:20260703T090000');
  assert.equal(property.name, "DTSTART");
  assert.equal(property.params.TZID, "America/New_York");
  assert.equal(property.params.VALUE, "DATE-TIME");
  assert.equal(property.value, "20260703T090000");

  const link = parseProperty("URL:https://example.com/join?a=1&b=2");
  assert.equal(link.value, "https://example.com/join?a=1&b=2");
  assert.equal(parseProperty("no separator here"), null);
});

test("a duration is a span, not a clock", () => {
  assert.equal(durationMs("PT1H"), 3600000);
  assert.equal(durationMs("PT1H30M"), 5400000);
  assert.equal(durationMs("P1D"), 86400000);
  assert.equal(durationMs("P2W"), 1209600000);
  assert.equal(durationMs("PT45S"), 45000);
  assert.equal(durationMs("-PT15M"), -900000);
  assert.equal(durationMs("nonsense"), null);
});

test("an all-day event keeps its dates, and the end stays exclusive", () => {
  const event = one("SUMMARY:Conference", "DTSTART;VALUE=DATE:20261203", "DTEND;VALUE=DATE:20261205");
  assert.equal(event.dates, "20261203/20261205");
  assert.equal(event.allDay, true);
  assert.equal(event.when, "3 Dec 2026 – 4 Dec 2026 (all day)");

  const single = one("SUMMARY:Offsite", "DTSTART;VALUE=DATE:20261203");
  assert.equal(single.dates, "20261203/20261204");
  assert.equal(single.when, "3 Dec 2026 (all day)");
});

test("a UTC event is sent as the instant it names", () => {
  const event = one("SUMMARY:Standup", "DTSTART:20261203T170000Z", "DTEND:20261203T171500Z");
  assert.equal(event.dates, "20261203T170000Z/20261203T171500Z");
  assert.equal(event.zone, null);
  assert.equal(event.when, "3 Dec 2026, 17:00–17:15 (UTC)");
});

test("a named zone becomes UTC, so the browser's own zone cannot move it", () => {
  const summer = one("SUMMARY:Sync", "DTSTART;TZID=America/New_York:20260703T090000", "DTEND;TZID=America/New_York:20260703T100000");
  assert.equal(summer.dates, "20260703T130000Z/20260703T140000Z");
  assert.equal(summer.when, "3 Jul 2026, 09:00–10:00 (America/New_York)");

  const winter = one("SUMMARY:Sync", "DTSTART;TZID=Europe/Berlin:20260115T090000", "DURATION:PT1H");
  assert.equal(winter.dates, "20260115T080000Z/20260115T090000Z");
});

test("a zone the browser cannot place is passed on by name", () => {
  const event = one("SUMMARY:Review", "DTSTART;TZID=Pacific Standard Time:20260703T090000", "DTEND;TZID=Pacific Standard Time:20260703T100000");
  assert.equal(event.dates, "20260703T090000/20260703T100000");
  assert.equal(event.zone, "Pacific Standard Time");
  assert.match(event.notes.join(" "), /not a zone this browser knows/);
  assert.match(googleUrl(event), /[?&]ctz=Pacific%20Standard%20Time/);
});

test("a Mozilla TZID path is read as the zone name inside it", () => {
  assert.equal(zoneName("/mozilla.org/20070129_1/Europe/Berlin"), "Europe/Berlin");
  assert.equal(zoneName("America/Chicago"), "America/Chicago");
  const event = one("SUMMARY:Call", "DTSTART;TZID=/mozilla.org/20070129_1/Europe/Berlin:20260115T090000");
  assert.equal(event.dates, "20260115T080000Z/20260115T090000Z");
});

test("a floating time is left for the calendar's own zone", () => {
  const event = one("SUMMARY:Deadline", "DTSTART:20261203T090000", "DTEND:20261203T093000");
  assert.equal(event.dates, "20261203T090000/20261203T093000");
  assert.equal(event.zone, null);
  assert.match(event.notes.join(" "), /no time zone/);
  assert.doesNotMatch(googleUrl(event), /ctz=/);
});

test("a missing end falls back to an hour, or a day for an all-day event", () => {
  assert.equal(one("SUMMARY:Chat", "DTSTART:20261203T090000Z").dates, "20261203T090000Z/20261203T100000Z");
  const reversed = one("SUMMARY:Chat", "DTSTART:20261203T090000Z", "DTEND:20261203T080000Z");
  assert.equal(reversed.dates, "20261203T090000Z/20261203T100000Z");
});

test("a recurrence rides along as an RRULE", () => {
  const event = one("SUMMARY:Weekly", "DTSTART:20261207T090000Z", "DURATION:PT30M", "RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=4");
  assert.equal(event.recur, "RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=4");
  assert.equal(event.notes.includes("repeats"), true);
  assert.match(googleUrl(event), /[?&]recur=RRULE%3AFREQ%3DWEEKLY%3BBYDAY%3DMO%3BCOUNT%3D4/);

  const prefixed = one("SUMMARY:Daily", "DTSTART:20261207T090000Z", "RRULE:RRULE:FREQ=DAILY");
  assert.equal(prefixed.recur, "RRULE:FREQ=DAILY");
});

test("text fields are unescaped, trimmed and carried into the link", () => {
  const event = one(
    "SUMMARY:Design review\\, part 2",
    "DTSTART:20261203T090000Z",
    "LOCATION:Room 4\\, Building B",
    "DESCRIPTION:Agenda: \\n- colours\\n- spacing",
    "URL:https://example.com/meet",
  );
  assert.equal(event.title, "Design review, part 2");
  assert.equal(event.location, "Room 4, Building B");
  assert.equal(event.details, "Agenda: \n- colours\n- spacing");
  assert.equal(event.notes.includes("no time zone"), false);

  const url = googleUrl(event);
  assert.match(url, /^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE&text=Design%20review%2C%20part%202/);
  assert.match(url, /&location=Room%204%2C%20Building%20B/);
  assert.match(url, /&details=Agenda%3A%20%0A-%20colours%0A-%20spacing/);
});

test("a URL stands in for an empty description", () => {
  const event = one("SUMMARY:Join", "DTSTART:20261203T090000Z", "URL:https://example.com/room");
  assert.equal(event.details, "https://example.com/room");
});

test("an untitled event still gets something to save", () => {
  assert.equal(one("DTSTART:20261203T090000Z").title, "Untitled event");
});

test("one file can carry several events, and cancelled ones are left out", () => {
  const text = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    "UID:1",
    "SUMMARY:First",
    "DTSTART:20261203T090000Z",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "UID:2",
    "SUMMARY:Cancelled",
    "STATUS:CANCELLED",
    "DTSTART:20261203T110000Z",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "UID:3",
    "SUMMARY:Second",
    "DTSTART:20261204T090000Z",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const events = eventsFromCalendar(text);
  assert.deepEqual(events.map((event) => event.title), ["First", "Second"]);
});

test("an event with no start is skipped, and a file with no events yields none", () => {
  assert.equal(eventsFromCalendar(calendar("SUMMARY:No start")).length, 0);
  assert.equal(eventsFromCalendar("not a calendar at all").length, 0);
  assert.equal(eventsFromCalendar("").length, 0);
});

test("a folded summary arrives as one line", () => {
  const event = one(
    "SUMMARY:Quarterly planning with the whole",
    "  team and a very long name",
    "DTSTART:20261203T090000Z",
  );
  assert.equal(event.title, "Quarterly planning with the whole team and a very long name");
});

test("an overlong description is cut before it becomes a URL", () => {
  const event = one("SUMMARY:Long", "DTSTART:20261203T090000Z", `DESCRIPTION:${"x".repeat(4000)}`);
  assert.equal(event.details.length, 1501);
  assert.equal(event.details.endsWith("…"), true);
});

/* Guests ------------------------------------------------------------- */

const PEOPLE = [
  "ORGANIZER;CN=Dana:mailto:Dana@example.com",
  "ATTENDEE;CN=Dana;PARTSTAT=ACCEPTED:mailto:dana@example.com",
  "ATTENDEE;CN=Priya;ROLE=REQ-PARTICIPANT:mailto:priya@example.com",
  "ATTENDEE;CN=Sam;ROLE=OPT-PARTICIPANT:mailto:sam@example.com",
  "ATTENDEE;CN=Planner;CUTYPE=RESOURCE:mailto:planner@example.com",
  "ATTENDEE;CN=Room 4;CUTYPE=ROOM:mailto:room4@example.com",
  "ATTENDEE;CN=Gone;PARTSTAT=DECLINED:mailto:gone@example.com",
  "ATTENDEE;CN=Group:urn:uuid:1234",
];

test("every person on the invite becomes a guest, once each", () => {
  const event = one("SUMMARY:Sync", "DTSTART:20261203T090000Z", ...PEOPLE);
  assert.deepEqual(event.guests, [
    { address: "Dana@example.com", optional: false },
    { address: "priya@example.com", optional: false },
    { address: "sam@example.com", optional: true },
  ]);
  assert.match(event.notes.join(" "), /3 guests/);
});

test("rooms, resources, declines and non-addresses are not invited", () => {
  const event = one("SUMMARY:Sync", "DTSTART:20261203T090000Z", ...PEOPLE);
  const invited = new URL(googleUrl(event)).searchParams.getAll("add");
  assert.deepEqual(invited, ["Dana@example.com", "priya@example.com", "sam@example.com_o"]);
  for (const unwanted of ["planner@example.com", "room4@example.com", "gone@example.com", "urn:uuid:1234"]) {
    assert.equal(invited.includes(unwanted), false);
  }
});

test("an address with a plus survives the trip", () => {
  const event = one("SUMMARY:Sync", "DTSTART:20261203T090000Z", "ATTENDEE:mailto:sam+field@example.com");
  assert.deepEqual(new URL(googleUrl(event)).searchParams.getAll("add"), ["sam+field@example.com"]);
});

test("an event with nobody on it carries no add parameter", () => {
  const event = one("SUMMARY:Solo", "DTSTART:20261203T090000Z");
  assert.deepEqual(event.guests, []);
  assert.equal(new URL(googleUrl(event)).searchParams.has("add"), false);
});

/* Availability and visibility ---------------------------------------- */

test("availability and visibility follow TRANSP and CLASS", () => {
  const busy = one("SUMMARY:A", "DTSTART:20261203T090000Z", "TRANSP:OPAQUE", "CLASS:PRIVATE");
  const busyUrl = new URL(googleUrl(busy));
  assert.equal(busyUrl.searchParams.get("crm"), "BUSY");
  assert.equal(busyUrl.searchParams.get("icc"), "PRIVATE");

  const free = one("SUMMARY:B", "DTSTART:20261203T090000Z", "TRANSP:TRANSPARENT", "CLASS:CONFIDENTIAL");
  assert.equal(new URL(googleUrl(free)).searchParams.get("crm"), "AVAILABLE");
  assert.equal(new URL(googleUrl(free)).searchParams.get("icc"), "CONFIDENTIAL");

  const plain = one("SUMMARY:C", "DTSTART:20261203T090000Z");
  const plainUrl = new URL(googleUrl(plain)).searchParams;
  assert.equal(plainUrl.has("crm"), false);
  assert.equal(plainUrl.has("icc"), false);
});

/* Reminders ---------------------------------------------------------- */

test("a VALARM is reported in the panel and never sent", () => {
  const event = one(
    "SUMMARY:A",
    "DTSTART:20261203T090000Z",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT15M",
    "END:VALARM",
  );
  assert.deepEqual(event.reminders, [15]);
  assert.match(event.notes.join(" "), /reminder 15 min before \(not carried\)/);
  // Google adds the reminder row and ignores the numbers in it, which leaves a
  // zero-minute email reminder behind, so nothing is sent.
  assert.equal(new URL(googleUrl(event)).searchParams.has("erem"), false);
});

test("a reminder is read from either kind of trigger", () => {
  const email = one("SUMMARY:A", "DTSTART:20261203T090000Z", "BEGIN:VALARM", "ACTION:EMAIL", "TRIGGER:-P1D", "END:VALARM");
  assert.deepEqual(email.reminders, [1440]);

  const absolute = one(
    "SUMMARY:A",
    "DTSTART:20261203T090000Z",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER;VALUE=DATE-TIME:20261203T083000Z",
    "END:VALARM",
  );
  assert.deepEqual(absolute.reminders, [30]);
});

test("a reminder that fires at or after the start is left out", () => {
  const atEnd = one(
    "SUMMARY:A",
    "DTSTART:20261203T090000Z",
    "DTEND:20261203T100000Z",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER;RELATED=END:-PT30M",
    "END:VALARM",
  );
  assert.deepEqual(atEnd.reminders, []);
  assert.equal(new URL(googleUrl(atEnd)).searchParams.has("erem"), false);
});

test("reminders are capped, and too far out or triggerless ones are left out", () => {
  const six = one(
    "SUMMARY:A",
    "DTSTART:20261203T090000Z",
    ...["PT5M", "PT10M", "PT15M", "PT20M", "PT25M", "PT30M"].flatMap((span) => [
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `TRIGGER:-${span}`,
      "END:VALARM",
    ]),
  );
  assert.equal(six.reminders.length, 5);
  assert.deepEqual(six.reminders, [5, 10, 15, 20, 25]);

  const far = one("SUMMARY:A", "DTSTART:20261203T090000Z", "BEGIN:VALARM", "TRIGGER:-P30D", "END:VALARM");
  assert.deepEqual(far.reminders, []);

  const bare = one("SUMMARY:A", "DTSTART:20261203T090000Z", "BEGIN:VALARM", "ACTION:DISPLAY", "END:VALARM");
  assert.deepEqual(bare.reminders, []);
});
