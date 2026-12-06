// Builds the two files the metadata tests and the capture use. Run it after a
// format change: `node scripts/fixtures/metadata/make-fixtures.mjs`.
//
// The JPEG is a real 1×1 baseline image with an EXIF block (carrying a GPS
// pointer) glued after the SOI, which is where a camera puts it. The PDF is a
// small but complete one-page document with an /Info dictionary and an XMP
// packet, so the tool meets the shapes it will see in the wild.
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

const JPEG_1X1 =
  "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==";

const exif = () => {
  // "Exif\0\0" then a TIFF header with one IFD entry pointing at the GPS IFD.
  const tiff = [
    [0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08],
    [0x00, 0x01],
    [0x88, 0x25, 0x00, 0x04, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x1a],
    [0x00, 0x00, 0x00, 0x00],
    [0x00, 0x04, 0x00, 0x01, 0x00, 0x00, 0x00, 0x02, 0x00, 0x00, 0x00, 0x00],
  ].flat();
  const payload = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), Buffer.from(tiff)]);
  const header = Buffer.from([0xff, 0xe1, (payload.length + 2) >> 8, (payload.length + 2) & 255]);
  return Buffer.concat([header, payload]);
};

const jpeg = Buffer.concat([
  Buffer.from([0xff, 0xd8]),
  exif(),
  // The base64 sample carries its own SOI; a file has exactly one.
  Buffer.from(JPEG_1X1, "base64").subarray(2),
]);

const stream = (text) => Buffer.from(text, "latin1");

const xmp = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/">
<dc:creator><rdf:Seq><rdf:li>Dana Whitfield</rdf:li></rdf:Seq></dc:creator>
<xmp:CreatorTool>Acme Writer 9</xmp:CreatorTool>
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;

const page = "BT /F1 12 Tf 72 720 Td (Quarterly summary) Tj ET";
const objects = [
  "<< /Type /Catalog /Pages 2 0 R /Metadata 7 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 6 0 R >> >> >>",
  `<< /Length ${page.length} >>\nstream\n${page}\nendstream`,
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  "<< /Author (Dana Whitfield) /Creator (Acme Writer 9) /Producer (Acme PDF 3.1) /CreationDate (D:20261201101500Z) /Title (Quarterly summary) >>",
  `<< /Type /Metadata /Subtype /XML /Length ${xmp.length} >>\nstream\n${xmp}\nendstream`,
];

const parts = ["%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"];
const offsets = [0];
for (let index = 0; index < objects.length; index += 1) {
  offsets.push(Buffer.byteLength(parts.join(""), "latin1"));
  parts.push(`${index + 1} 0 obj\n${objects[index]}\nendobj\n`);
}
const startxref = Buffer.byteLength(parts.join(""), "latin1");
parts.push(
  `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
    .join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${startxref}\n%%EOF\n`,
);

await writeFile(path.join(here, "photo-with-exif.jpg"), jpeg);
await writeFile(path.join(here, "report-with-author.pdf"), Buffer.from(parts.join(""), "latin1"));
console.log("wrote photo-with-exif.jpg and report-with-author.pdf");
