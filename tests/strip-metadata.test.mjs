import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

globalThis.__BL_TEST__ = {};
new Function(await readFile(path.join(root, "bookmarklets", "privacy", "strip-metadata.js"), "utf8"))();
const { analyse, cleanName, kindOf, stripPng, stripWebp, stripJpeg } = globalThis.__BL_TEST__.stripMetadata;
delete globalThis.__BL_TEST__;

const fixture = (name) => readFile(path.join(root, "scripts", "fixtures", "metadata", name));
const latin1 = (bytes) => Buffer.from(bytes).toString("latin1");
const has = (bytes, text) => latin1(bytes).includes(text);
const u32 = (bytes, at) => ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;

test("a camera JPEG loses its EXIF block and keeps its picture", async () => {
  const source = await fixture("photo-with-exif.jpg");
  assert.equal(kindOf("photo.jpg", source), "jpeg");
  const result = analyse("photo.jpg", source);
  assert.equal(result.name, "photo-stripped.jpg");
  const labels = result.entries.map((entry) => entry.label);
  assert.ok(labels.includes("EXIF (camera, dates, software)"));
  assert.ok(result.entries.some((entry) => /GPS/.test(entry.detail)), "the GPS pointer is reported");
  assert.ok(result.after < result.before);

  const stripped = result.bytes;
  assert.equal(stripped[0], 0xff);
  assert.equal(stripped[1], 0xd8);
  assert.equal(stripped[stripped.length - 1], 0xd9);
  assert.equal(has(stripped, "Exif"), false);
  // The JFIF header and the compressed scan are not metadata.
  assert.equal(has(stripped, "JFIF"), true);
  assert.equal(stripped.includes(0xff), true);
  assert.ok(latin1(stripped).length > 100, "the image data is still there");
});

test("a JPEG with no metadata says so instead of inventing a change", async () => {
  const base = await fixture("photo-with-exif.jpg");
  const clean = stripJpeg(base).bytes;
  const result = analyse("clean.jpg", clean);
  assert.equal(result.entries.length, 0);
  assert.equal(result.after, result.before);
});

test("PNG text chunks go and the pixel data stays byte for byte", () => {
  const chunk = (type, data) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length, 0);
    head.write(type, 4, "latin1");
    return Buffer.concat([head, data, Buffer.from([0, 0, 0, 0])]);
  };
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = chunk("IHDR", Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]));
  const text = chunk("tEXt", Buffer.from("Author\0Dana Whitfield", "latin1"));
  const time = chunk("tIME", Buffer.from([7, 230, 12, 1, 10, 15, 0]));
  const idat = chunk("IDAT", Buffer.from([0x78, 0x9c, 0x01, 0x02, 0x03]));
  const iend = chunk("IEND", Buffer.alloc(0));
  const file = Buffer.concat([signature, ihdr, text, time, idat, iend]);

  const result = analyse("shot.png", file);
  assert.equal(result.kind, "png");
  assert.deepEqual(result.entries.map((entry) => entry.label), ["PNG tEXt", "PNG tIME"]);
  assert.equal(has(result.bytes, "Dana"), false);
  assert.equal(has(result.bytes, "tEXt"), false);
  assert.equal(has(result.bytes, "tIME"), false);
  assert.equal(has(result.bytes, "IHDR"), true);
  assert.equal(has(result.bytes, "IDAT"), true);
  assert.ok(Buffer.from(result.bytes).includes(Buffer.from([0x78, 0x9c, 0x01, 0x02, 0x03])), "the compressed pixels survive");
});

test("WebP loses EXIF and XMP and the RIFF size follows", () => {
  const chunk = (type, data) => {
    const head = Buffer.alloc(8);
    head.write(type, 0, "latin1");
    head.writeUInt32LE(data.length, 4);
    const pad = data.length % 2 ? Buffer.from([0]) : Buffer.alloc(0);
    return Buffer.concat([head, data, pad]);
  };
  const vp8 = chunk("VP8X", Buffer.alloc(10));
  const exif = chunk("EXIF", Buffer.from("MM\0*\0\0\0\x08", "latin1"));
  const xmp = chunk("XMP ", Buffer.from("<x:xmpmeta>Dana</x:xmpmeta>", "latin1"));
  const image = chunk("VP8 ", Buffer.from([1, 2, 3, 4, 5, 6]));
  const body = Buffer.concat([vp8, exif, xmp, image]);
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, "latin1");
  header.writeUInt32LE(body.length + 4, 4);
  header.write("WEBP", 8, "latin1");
  const file = Buffer.concat([header, body]);

  const result = analyse("clip.webp", file);
  assert.equal(result.kind, "webp");
  assert.deepEqual(result.entries.map((entry) => entry.label), ["EXIF", "XMP"]);
  assert.equal(has(result.bytes, "Dana"), false);
  assert.equal(has(result.bytes, "EXIF"), false);
  assert.equal(has(result.bytes, "VP8 "), true);
  // RIFF's own size is everything after the first eight bytes.
  assert.equal(u32LE(result.bytes, 4), result.bytes.length - 8);
  assert.equal(result.bytes[0], 0x52);
});

const u32LE = (bytes, at) => (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0;

test("a PDF loses its author fields and its XMP packet, at the same byte length", async () => {
  const source = await fixture("report-with-author.pdf");
  const result = analyse("summary.pdf", source);
  assert.equal(result.kind, "pdf");
  const labels = result.entries.map((entry) => entry.label);
  assert.ok(labels.includes("Author"));
  assert.ok(labels.includes("Producer"));
  assert.ok(labels.includes("XMP packet"));
  assert.equal(result.after, result.before, "blanking in place must not move an xref offset");

  const text = latin1(result.bytes);
  assert.equal(text.includes("Dana Whitfield"), false);
  assert.equal(text.includes("Acme Writer 9"), false);
  assert.equal(text.includes("xmpmeta"), false);
  assert.ok(text.startsWith("%PDF-1.4"));
  assert.ok(text.includes("(Quarterly summary) Tj"), "the page content is untouched");
  assert.ok(text.includes("startxref"));
  // Parentheses and the key remain, so the dictionary still parses.
  assert.match(text, /\/Author \( {5,}\)/);
});

test("a file that is none of the four is refused by name", () => {
  const result = analyse("notes.txt", Buffer.from("hello"));
  assert.equal(result.kind, null);
  assert.match(result.error, /JPEG, PNG, WebP or PDF/);
  assert.equal(cleanName("photo.JPG"), "photo-stripped.JPG");
  assert.equal(cleanName("noext"), "noext-stripped");
  assert.equal(cleanName("a.b.pdf"), "a.b-stripped.pdf");
});

test("stripPng and stripWebp leave a file with no metadata alone", () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const empty = Buffer.concat([png, Buffer.from([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0, 0, 0, 0])]);
  assert.equal(stripPng(empty).entries.length, 0);
  assert.equal(stripWebp(Buffer.concat([Buffer.from("RIFF"), Buffer.from([4, 0, 0, 0]), Buffer.from("WEBP")])).entries.length, 0);
});

test("u32 reads the PNG length field", () => {
  assert.equal(u32(Buffer.from([0, 0, 0, 13]), 0), 13);
});
