import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// The tool hands its pure helpers to __BL_TEST__ and returns before touching the
// DOM, so the parsing can be checked without a browser.
globalThis.__BL_TEST__ = {};
new Function(await readFile(path.join(root, "bookmarklets", "text", "extract-emails.js"), "utf8"))();
const { emailsIn, normaliseEmail, unmask, decodeCfEmail, phoneIn, splitName, isName, isRole, siteOf, dedupe, dropSharedPhones, dropRepeatedNames, toCsv, vcardOf } = globalThis.__BL_TEST__.emails;
delete globalThis.__BL_TEST__;

const protect = (email, key = 0x3c) =>
  key.toString(16).padStart(2, "0") +
  [...email].map((character) => (character.charCodeAt(0) ^ key).toString(16).padStart(2, "0")).join("");

test("a mailto is reduced to the address it points at", () => {
  assert.equal(normaliseEmail("mailto:dana@northwind.example"), "dana@northwind.example");
  assert.equal(normaliseEmail("mailto:Dana@Northwind.Example?subject=Route%20notes"), "dana@northwind.example");
  assert.equal(normaliseEmail("mailto:dana%40northwind.example"), "dana@northwind.example");
  assert.equal(normaliseEmail("(dana@northwind.example)."), "dana@northwind.example");
  assert.equal(normaliseEmail("  CREW@northwind.example  "), "crew@northwind.example");
  assert.equal(normaliseEmail("dana@northwind"), "");
  assert.equal(normaliseEmail("not an address"), "");
  assert.equal(normaliseEmail(""), "");
});

// A retina asset and a scss import read like addresses once an @ is involved.
test("a file name is not an address", () => {
  assert.equal(normaliseEmail("logo@2x.png"), "");
  assert.equal(normaliseEmail("icon@3x.webp"), "");
  assert.equal(normaliseEmail("bundle@2.1.0.js"), "");
  assert.equal(normaliseEmail("media@screen.css"), "");
  assert.deepEqual(emailsIn("background: url(logo@2x.png); write to crew@northwind.example"), ["crew@northwind.example"]);
});

// A newsletter form's placeholder is the form talking, not a contact.
test("a form placeholder is not a contact", () => {
  assert.equal(normaliseEmail("name@company.com"), "");
  assert.equal(normaliseEmail("you@example.com"), "");
  assert.equal(normaliseEmail("someone@example.org"), "");
  assert.equal(normaliseEmail("your@email.com"), "");
  assert.equal(normaliseEmail("dana@northwind.example"), "dana@northwind.example");
});

test("bracketed at and dot spellings are read as an address", () => {
  assert.equal(unmask("dana [at] northwind [dot] example"), "dana@northwind.example");
  assert.equal(unmask("dana (at) northwind (dot) example"), "dana@northwind.example");
  assert.equal(unmask("dana [AT] northwind [DOT] example"), "dana@northwind.example");
  assert.equal(unmask("dana {at} northwind {dot} example"), "dana@northwind.example");
  assert.deepEqual(emailsIn("write to dana [at] northwind [dot] example"), ["dana@northwind.example"]);
});

test("plus addressing survives, and trailing punctuation does not", () => {
  assert.deepEqual(emailsIn("Write to dana+news@northwind.example."), ["dana+news@northwind.example"]);
  // A raw match finds the address twice in a mailto anchor; dedupe() folds them.
  assert.deepEqual([...new Set(emailsIn('<a href="mailto:crew@northwind.example">crew@northwind.example</a>'))], ["crew@northwind.example"]);
  assert.deepEqual(emailsIn("crew&#64;northwind.example"), ["crew@northwind.example"]);
  assert.deepEqual(emailsIn("press@northwind.example, corrections@northwind.example"), ["press@northwind.example", "corrections@northwind.example"]);
  assert.deepEqual(emailsIn("nothing here"), []);
});

test("a Cloudflare-protected address decodes with its own key", () => {
  assert.equal(decodeCfEmail(protect("dana@northwind.example")), "dana@northwind.example");
  assert.equal(decodeCfEmail(protect("dana@northwind.example", 0x7f)), "dana@northwind.example");
  assert.equal(decodeCfEmail("3c"), "");
  assert.equal(decodeCfEmail("3c1"), "");
  assert.equal(decodeCfEmail("zzzz"), "");
  assert.equal(decodeCfEmail(""), "");
});

test("phones are found without swallowing dates or addresses", () => {
  // A five-digit last group is common outside North America; cutting it to four
  // turns the number into somebody else's.
  assert.equal(phoneIn("Telephone: +47 241 39402"), "+47 241 39402");
  assert.equal(phoneIn("Telephone: +41 22 791 21 11"), "+41 22 791 21 11");
  // A fax printed first must not win over the contact's telephone.
  assert.equal(phoneIn("Fax: +1 202 974 3663 Telephone: +1 202 974 3000"), "+1 202 974 3000");
  // A ZIP+4 and a pair of years share the shape of a phone and none of the meaning.
  assert.equal(phoneIn("Geneva, CH-1211, 91203-2336"), "");
  assert.equal(phoneIn("2024 2025"), "");
  assert.equal(phoneIn("Call +1 (503) 555-0142 any time"), "+1 (503) 555-0142");
  // A number that opens with a bracket keeps it.
  assert.equal(phoneIn("Ombuds line (202) 303-5399"), "(202) 303-5399");
  assert.equal(phoneIn("503.555.0142 ext. 12"), "503.555.0142 ext. 12");
  // A labelled number keeps its extension too.
  assert.equal(phoneIn("Telephone: 503-555-0142 ext. 12"), "503-555-0142 ext. 12");
  // A comma starts a new fact, so the relay number stays out of the phone.
  assert.equal(phoneIn("call 503-823-4000, Relay Service: 711"), "503-823-4000");
  assert.equal(phoneIn("call 503-823-4000 711"), "503-823-4000");
  // A long international number keeps its last group: it is not a relay.
  assert.equal(phoneIn("+44 20 7946 0958"), "+44 20 7946 0958");
  assert.equal(phoneIn("dana@northwind.example"), "");
  assert.equal(phoneIn("Updated March 4, 2026"), "");
  assert.equal(phoneIn("Order 4412"), "");
  // A copyright range has the shape of a phone and none of the meaning.
  assert.equal(phoneIn("Copyright 2015-2026 the authors"), "");
});

// A page labels blocks as often as people: that label is a role, not a name.
test("names are people and labels are roles", () => {
  assert.equal(isName("Dana Whitfield"), true);
  assert.equal(isName("Sam Ortiz"), true);
  assert.equal(isName("Zoë Kooyman"), true);
  assert.equal(isName("Zoë Kooyman, Executive Director"), false);
  assert.equal(isName("Important."), false);
  assert.equal(isName("Contact information"), false);
  assert.equal(isName("Press enquiries"), false);
  assert.equal(isName("publicity team"), false);
  assert.equal(isName("Dana"), false);
  assert.equal(isName("dana@northwind.example"), false);
  assert.equal(isName(""), false);
  // A department, a region and a label set in caps are all printed where a
  // person's name goes, and none of them is a person.
  assert.equal(isName("Alumni Relations"), false);
  assert.equal(isName("Human Resources"), false);
  assert.equal(isName("Member Care"), false);
  assert.equal(isName("Africa Region"), false);
  assert.equal(isName("New York"), false);
  assert.equal(isName("Asia Pacific"), false);
  assert.equal(isName("Puerto Rico"), false);
  assert.equal(isName("BOSTON.GOV SEARCH"), false);
  assert.equal(isName("Sign Up"), false);
  assert.equal(isName("Keio University"), false);
  assert.equal(isName("Donor Portal"), false);
  assert.equal(isRole("Donor Portal"), false);
  assert.equal(isName("Address"), false);
  assert.equal(isName("Mailing Address"), false);

  assert.equal(isRole("Press enquiries"), true);
  assert.equal(isRole("Security team"), true);
  assert.equal(isRole("Executive Director"), true);
  assert.equal(isRole("publicity team"), true);
  assert.equal(isRole("Human Resources"), true);
  assert.equal(isRole("Division of Communications"), true);
  assert.equal(isRole("Keio University"), true);
  assert.equal(isRole("Address"), false);
  // Link text is a sentence and belongs in neither column.
  assert.equal(isRole("Contact Blood Donor Care via email"), false);
  assert.equal(isRole("email the ombuds office directly"), false);
  assert.equal(isRole("Inquiry email"), false);
  assert.equal(isRole("Dana Whitfield"), false);
  assert.equal(isRole("Press enquiries."), false);
  assert.equal(isRole("press@northwind.example"), false);
});

// A switchboard printed on every row is the page's, not the contact's.
test("a phone repeated across rows is dropped as page furniture", () => {
  const records = dropSharedPhones([
    { email: "a@x.example", phone: "+1-510-243-8020" },
    { email: "b@x.example", phone: "+1-510-243-8020" },
    { email: "c@x.example", phone: "+1-510-243-8020" },
    { email: "d@x.example", phone: "503-555-0100" },
  ]);
  assert.deepEqual(records.map((record) => record.phone), ["", "", "", "503-555-0100"]);

  const pair = dropSharedPhones([
    { email: "a@x.example", phone: "503-555-0100" },
    { email: "b@x.example", phone: "503-555-0100" },
  ]);
  assert.deepEqual(pair.map((record) => record.phone), ["503-555-0100", "503-555-0100"]);
});

// One name on every row is a borrowed heading, not a person.
test("a name repeated across rows is dropped too", () => {
  const records = dropRepeatedNames([
    { email: "a@x.example", name: "Adam Spiers" },
    { email: "b@x.example", name: "Adam Spiers" },
    { email: "c@x.example", name: "Adam Spiers" },
    { email: "d@x.example", name: "Dana Whitfield" },
  ]);
  assert.deepEqual(records.map((record) => record.name), ["", "", "", "Dana Whitfield"]);
});

// A card's first link is often a banner; only the address's own site is trusted.
test("a link is matched to the address's organisation", () => {
  assert.equal(siteOf("collaborate.kde.org"), "kde.org");
  assert.equal(siteOf("www.afro.who.int"), "who.int");
  assert.equal(siteOf("naacpimageawards.net"), "naacpimageawards.net");
  assert.equal(siteOf("www.bbc.co.uk"), "bbc.co.uk");
  assert.equal(siteOf("buaa.edu.cn"), "buaa.edu.cn");
  assert.notEqual(siteOf("naacpimageawards.net"), siteOf("naacpnet.org"));
  assert.equal(siteOf(""), "");
});

test("a name splits once, at the first space", () => {
  assert.deepEqual(splitName("Dana Whitfield"), { first: "Dana", last: "Whitfield" });
  assert.deepEqual(splitName("  Dana   van der Berg "), { first: "Dana", last: "van der Berg" });
  assert.deepEqual(splitName("Dana"), { first: "Dana", last: "" });
  assert.deepEqual(splitName(""), { first: "", last: "" });
});

test("a second sighting fills the blanks and is counted", () => {
  const merged = dedupe([
    { email: "dana@northwind.example", name: "", company: "Northwind", phone: "", link: "" },
    { email: "dana@northwind.example", name: "Dana Whitfield", company: "", phone: "+1 503 555 0142", link: "" },
    { email: "crew@northwind.example", name: "Crew", company: "", phone: "", link: "" },
  ]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].name, "Dana Whitfield");
  assert.equal(merged[0].company, "Northwind");
  assert.equal(merged[0].phone, "+1 503 555 0142");
  assert.equal(merged[0].seen, 2);
  assert.equal(merged[1].seen, 1);
});

test("CSV quotes only the cells that need it", () => {
  assert.equal(toCsv([["Email", "Company"], ["dana@northwind.example", "Northwind, Ltd"]]), 'Email,Company\r\ndana@northwind.example,"Northwind, Ltd"');
  assert.equal(toCsv([['a"b']]), '"a""b"');
  assert.equal(toCsv([["line\nbreak"]]), '"line\nbreak"');
});

// vCard is the format every address book and CRM already imports.
test("a vCard carries the fields an address book maps", () => {
  const card = vcardOf([{ email: "dana@northwind.example", name: "Dana Whitfield", company: "Northwind, Ltd", phone: "+1 503 555 0142", link: "https://northwind.example/dana" }]);
  assert.match(card, /^BEGIN:VCARD\r\nVERSION:3\.0\r\nFN:Dana Whitfield\r\nN:Whitfield;Dana;;;\r\nORG:Northwind\\, Ltd\r\nTEL;TYPE=WORK,VOICE:\+1 503 555 0142\r\nEMAIL;TYPE=INTERNET:dana@northwind\.example\r\nURL:https:\/\/northwind\.example\/dana\r\nEND:VCARD$/);
  assert.equal((card.match(/BEGIN:VCARD/g) ?? []).length, 1);

  const unnamed = vcardOf([{ email: "crew@northwind.example" }]);
  assert.match(unnamed, /FN:crew@northwind\.example/);
  assert.doesNotMatch(unnamed, /\nN:/);
  assert.doesNotMatch(unnamed, /ORG:|TEL:/);

  const two = vcardOf([{ email: "a@northwind.example" }, { email: "b@northwind.example" }]);
  assert.equal((two.match(/BEGIN:VCARD/g) ?? []).length, 2);
  assert.equal((two.match(/END:VCARD/g) ?? []).length, 2);
  assert.match(two, /END:VCARD\r\nBEGIN:VCARD/);
});
