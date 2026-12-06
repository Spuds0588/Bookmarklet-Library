/**
 * @name 🧹 Strip Metadata
 * @category privacy
 * @description Remove EXIF and GPS from a photo, text chunks from a PNG, and author fields from a PDF before you send it.
 * @tags metadata, exif, gps, privacy, jpeg, png, webp, pdf, sanitize
 * @traits offline, self-contained, no-cors, private-safe
 * @added 2026-12-06
 * @featured false
 */
(() => {
  const ID = "bl-strip-host";

  // The surgery is byte-level and pure, so it runs in Node against fixtures and
  // in the page against a dropped file. Nothing here decodes the picture: a
  // metadata segment sits beside the image data and can be removed without it.
  const latin1 = (bytes) => {
    let out = "";
    for (let index = 0; index < bytes.length; index += 0x8000) {
      out += String.fromCharCode.apply(null, bytes.subarray(index, index + 0x8000));
    }
    return out;
  };
  const bytesOf = (text) => {
    const out = new Uint8Array(text.length);
    for (let index = 0; index < text.length; index += 1) out[index] = text.charCodeAt(index) & 255;
    return out;
  };
  const starts = (bytes, pattern) => pattern.every((byte, index) => bytes[index] === byte);
  const u16 = (bytes, at) => (bytes[at] << 8) | bytes[at + 1];
  const u32 = (bytes, at) => ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
  const u32le = (bytes, at) => (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0;
  const ascii = (bytes, at, length) => latin1(bytes.subarray(at, at + length));
  const printable = (text) => text.replace(/[^\x20-\x7e]+/g, " ").replace(/\s+/g, " ").trim();

  const JPEG_KEEP = new Set([0xd8, 0xd9, 0xda, 0xdb, 0xc0, 0xc1, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xcd, 0xce, 0xcf, 0xdd, 0xde, 0xdf, 0xe0, 0xe2, 0xee]);
  const JPEG_LABEL = {
    0xdb: "Quantisation table",
    0xc0: "Frame (baseline)",
    0xc2: "Frame (progressive)",
    0xc4: "Huffman table",
    0xda: "Image data",
    0xdd: "Restart interval",
    0xe0: "JFIF header",
    0xe2: "ICC colour profile",
    0xee: "Adobe colour transform",
  };

  // Walk the marker segments, not the compressed image: every segment carries
  // its own length, so the scan never has to understand entropy-coded bytes.
  const jpegSegments = (bytes) => {
    const segments = [];
    let at = 2;
    while (at + 1 < bytes.length) {
      if (bytes[at] !== 0xff) {
        at += 1;
        continue;
      }
      const marker = bytes[at + 1];
      if (marker === 0xd9) {
        segments.push({ marker, start: at, end: bytes.length, payload: at + 2 });
        break;
      }
      if (marker === 0xda) {
        // Start of scan: the rest is image data and belongs to the file.
        segments.push({ marker, start: at, end: bytes.length, payload: at + 2 });
        break;
      }
      if (marker === 0x01 || marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) {
        segments.push({ marker, start: at, end: at + 2, payload: at + 2 });
        at += 2;
        continue;
      }
      if (at + 4 > bytes.length) break;
      const length = u16(bytes, at + 2);
      const end = Math.min(bytes.length, at + 2 + length);
      segments.push({ marker, start: at, end, payload: at + 4 });
      at = end;
    }
    return segments;
  };

  const jpegMeta = (bytes, segment) => {
    const { marker, payload, end } = segment;
    if (marker === 0xfe) return { label: "Comment", detail: printable(ascii(bytes, payload, end - payload)).slice(0, 120) };
    if (marker === 0xe1) {
      const head = ascii(bytes, payload, 29);
      if (head.startsWith("Exif\0\0")) {
        const gps = exifHasGps(bytes, payload, end);
        return { label: "EXIF (camera, dates, software)", detail: gps ? "includes a GPS location" : "" };
      }
      if (head.startsWith("http://ns.adobe.com/xap/1.0/")) return { label: "XMP", detail: "editing history and creator" };
      return { label: "APP1 (unknown)", detail: "" };
    }
    if (marker === 0xed) {
      const head = ascii(bytes, payload, 14);
      return { label: head.startsWith("Photoshop 3.0") ? "Photoshop / IPTC" : "APP13", detail: "captions and credit lines" };
    }
    return null;
  };

  // The GPS pointer is tag 0x8825 in IFD0, and how it is written depends on the
  // TIFF header's byte order: the usual camera writes "II" (little-endian), a
  // few write "MM". Reading the order is the difference between naming a real
  // photo's location and quietly missing it.
  const exifHasGps = (bytes, payload, end) => {
    const tiff = payload + 6;
    if (tiff + 8 > end) return false;
    const order = ascii(bytes, tiff, 2);
    if (order !== "II" && order !== "MM") return false;
    const little = order === "II";
    const read16 = (at) => (little ? bytes[at] | (bytes[at + 1] << 8) : (bytes[at] << 8) | bytes[at + 1]);
    const read32 = (at) => (little ? u32le(bytes, at) : u32(bytes, at));
    const ifd = tiff + read32(tiff + 4);
    if (ifd + 2 > end) return false;
    const count = read16(ifd);
    for (let index = 0; index < count; index += 1) {
      const at = ifd + 2 + index * 12;
      if (at + 2 > end) return false;
      if (read16(at) === 0x8825) return true;
    }
    return false;
  };

  const stripJpeg = (bytes) => {
    const keep = [bytes.subarray(0, 2)];
    const entries = [];
    for (const segment of jpegSegments(bytes)) {
      if (segment.marker === 0xd8) continue;
      const meta = JPEG_KEEP.has(segment.marker) ? null : jpegMeta(bytes, segment);
      if (meta) {
        entries.push(meta);
        continue;
      }
      if (!JPEG_KEEP.has(segment.marker) && !meta) {
        entries.push({ label: `APP${segment.marker - 0xe0}`, detail: "" });
        continue;
      }
      keep.push(bytes.subarray(segment.start, segment.end));
    }
    const size = keep.reduce((total, part) => total + part.length, 0);
    const out = new Uint8Array(size);
    let offset = 0;
    for (const part of keep) {
      out.set(part, offset);
      offset += part.length;
    }
    return { bytes: out, entries };
  };

  const PNG_META = new Set(["tEXt", "zTXt", "iTXt", "eXIf", "tIME"]);
  const pngChunks = (bytes) => {
    const chunks = [];
    let at = 8;
    while (at + 12 <= bytes.length) {
      const length = u32(bytes, at);
      const type = ascii(bytes, at + 4, 4);
      const end = at + 12 + length;
      chunks.push({ type, start: at, end: Math.min(end, bytes.length), data: at + 8, length });
      if (type === "IEND") break;
      at = end;
    }
    return chunks;
  };

  const stripPng = (bytes) => {
    const keep = [bytes.subarray(0, 8)];
    const entries = [];
    for (const chunk of pngChunks(bytes)) {
      if (!PNG_META.has(chunk.type)) {
        keep.push(bytes.subarray(chunk.start, chunk.end));
        continue;
      }
      const detail =
        chunk.type === "tEXt" || chunk.type === "iTXt"
          ? printable(ascii(bytes, chunk.data, Math.min(chunk.length, 120))).replace(/\0/g, " ").slice(0, 110)
          : chunk.type === "tIME"
            ? "last-saved timestamp"
            : "";
      entries.push({ label: `PNG ${chunk.type}`, detail });
    }
    const size = keep.reduce((total, part) => total + part.length, 0);
    const out = new Uint8Array(size);
    let offset = 0;
    for (const part of keep) {
      out.set(part, offset);
      offset += part.length;
    }
    return { bytes: out, entries };
  };

  const stripWebp = (bytes) => {
    const chunks = [];
    let at = 12;
    while (at + 8 <= bytes.length) {
      const type = ascii(bytes, at, 4);
      const length = u32le(bytes, at + 4);
      const end = Math.min(bytes.length, at + 8 + length + (length % 2));
      chunks.push({ type, start: at, end });
      at = end;
    }
    const keep = [];
    const entries = [];
    for (const chunk of chunks) {
      if (chunk.type === "EXIF" || chunk.type === "XMP ") {
        entries.push({ label: chunk.type === "EXIF" ? "EXIF" : "XMP", detail: chunk.type === "EXIF" ? "camera, dates, possibly GPS" : "creator and edit history" });
        continue;
      }
      keep.push(bytes.subarray(chunk.start, chunk.end));
    }
    const body = keep.reduce((total, part) => total + part.length, 0);
    const out = new Uint8Array(12 + body);
    out.set(bytes.subarray(0, 12), 0);
    let offset = 12;
    for (const part of keep) {
      out.set(part, offset);
      offset += part.length;
    }
    const size = 4 + body;
    out[4] = size & 255;
    out[5] = (size >> 8) & 255;
    out[6] = (size >> 16) & 255;
    out[7] = (size >> 24) & 255;
    return { bytes: out, entries };
  };

  const PDF_KEYS = ["Author", "Creator", "Producer", "Title", "Subject", "Keywords", "CreationDate", "ModDate", "Trapped"];
  const STRING = /\((?:\.|[^\\()])*\)|<[0-9A-Fa-f\s]*>/g;

  // A PDF's cross-reference table stores byte offsets, so a value can only be
  // blanked if the bytes it occupied stay in place. The parentheses remain and
  // the inside becomes spaces of the same length.
  const blankPdfString = (value) => {
    if (value.startsWith("(")) return `(${" ".repeat(Math.max(0, value.length - 2))})`;
    return `<${'0'.repeat(Math.max(0, value.length - 2))}>`;
  };

  // A PDF keeps its author in an /Info dictionary and its history in an XMP
  // stream. Both are blanked in place, so no byte offset and no /Length moves
  // and the file stays readable without a new cross-reference table.
  const stripPdf = (bytes) => {
    let text = latin1(bytes);
    const entries = [];
    const warnings = [];
    const info = /\/Info\s+(\d+)\s+\d+\s+R/.exec(text);
    if (info) {
      const number = info[1];
      const head = new RegExp(`(?:^|[\\r\\n])${number}\\s+\\d+\\s+obj\\b`).exec(text);
      if (head) {
        const start = text.indexOf("obj", head.index) + 3;
        const end = text.indexOf("endobj", start);
        if (end > start) {
          let body = text.slice(start, end);
          for (const key of PDF_KEYS) {
            const pattern = new RegExp(`(/${key}\\s*)(${STRING.source})`, "g");
            body = body.replace(pattern, (match, prefix, value) => {
              entries.push({ label: key, detail: printable(value.replace(/^[(<]|[)>]$/g, "")).slice(0, 90) });
              return `${prefix}${blankPdfString(value)}`;
            });
          }
          text = text.slice(0, start) + body + text.slice(end);
        }
      } else {
        // Producer 6.5 and later put /Info inside an object stream. The only
        // bytes to edit are compressed, and a re-compressed stream is a
        // different length, which moves every offset in the file. Say so
        // rather than leave an author in a file the panel calls clean.
        warnings.push("The author fields are inside a compressed object, so they were left in place.");
      }
    }
    const meta = /\/Metadata\s+(\d+)\s+\d+\s+R/.exec(text);
    if (meta) {
      const number = meta[1];
      const head = new RegExp(`(?:^|[\\r\\n])${number}\\s+\\d+\\s+obj\\b`).exec(text);
      if (head) {
        const start = text.indexOf("obj", head.index) + 3;
        const stream = text.indexOf("stream", start);
        const endstream = text.indexOf("endstream", stream);
        const dict = text.slice(start, stream);
        if (stream !== -1 && endstream > stream && !/\/Filter\s/.test(dict)) {
          const from = stream + (text.startsWith("stream\r\n", stream) ? 8 : text.startsWith("stream\n", stream) ? 7 : 6);
          entries.push({ label: "XMP packet", detail: "creator tools and edit history" });
          text = `${text.slice(0, from)}${" ".repeat(Math.max(0, endstream - from))}${text.slice(endstream)}`;
        } else if (stream !== -1) {
          entries.push({ label: "XMP packet", detail: "compressed, so it was left in place" });
        }
      }
    }
    return { bytes: bytesOf(text), entries, warnings };
  };

  const kindOf = (name, bytes) => {
    if (starts(bytes, [0xff, 0xd8, 0xff])) return "jpeg";
    if (starts(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
    if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return "webp";
    if (ascii(bytes, 0, 5) === "%PDF-") return "pdf";
    return null;
  };

  const cleanName = (name) => {
    const value = String(name || "file");
    const dot = value.lastIndexOf(".");
    if (dot <= 0) return `${value}-stripped`;
    return `${value.slice(0, dot)}-stripped${value.slice(dot)}`;
  };

  const analyse = (name, bytes) => {
    const kind = kindOf(name, bytes);
    if (!kind) {
      return { kind: null, error: "This is not a JPEG, PNG, WebP or PDF. Those are the four this tool can open." };
    }
    const result =
      kind === "jpeg" ? stripJpeg(bytes) : kind === "png" ? stripPng(bytes) : kind === "webp" ? stripWebp(bytes) : stripPdf(bytes);
    return {
      kind,
      entries: result.entries,
      warnings: result.warnings ?? [],
      bytes: result.bytes,
      name: cleanName(name),
      before: bytes.length,
      after: result.bytes.length,
    };
  };

  // A PDF is blanked in place, so its cleaned copy can be exactly as long as
  // the original; only having nothing to remove may keep the button off.
  const canSave = (result) => Boolean(result && !result.error && result.entries.length);

  if (globalThis.__BL_TEST__) {
    globalThis.__BL_TEST__.stripMetadata = { analyse, canSave, cleanName, kindOf, stripJpeg, stripPng, stripPdf, stripWebp, jpegSegments };
    return;
  }

  const size = (value) => {
    if (value < 1024) return `${value} B`;
    if (value < 1024 * 1024) return `${(value / 1024).toFixed(value < 10240 ? 1 : 0)} KB`;
    return `${(value / (1024 * 1024)).toFixed(2)} MB`;
  };
  const KIND = { jpeg: "JPEG photo", png: "PNG image", webp: "WebP image", pdf: "PDF document" };

  document.getElementById(ID)?.remove();
  const previousFocus = document.activeElement;
  const host = document.createElement("div");
  host.id = ID;
  host.style.cssText = "position:fixed;inset:0;z-index:2147483647";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>
    :host{color-scheme:light dark;font:14px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
    *{box-sizing:border-box}
    .scrim{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(0,0,0,.52)}
    .panel{width:min(620px,100%);max-height:min(760px,calc(100vh - 36px));display:flex;flex-direction:column;background:#fff;color:#111;border:1px solid #111;box-shadow:0 24px 80px rgba(0,0,0,.35)}
    @media(prefers-color-scheme:dark){.scrim{background:rgba(0,0,0,.72)}.panel{background:#111;color:#f5f5f5;border-color:#f5f5f5}}
    header{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:16px 20px 12px;border-bottom:1px solid #bbb}
    @media(prefers-color-scheme:dark){header{border-color:#3a3a3a}}
    .kicker{margin:0 0 4px;font:10px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;opacity:.62}
    h2{margin:0;font-size:20px;line-height:1.2;font-weight:600}
    button{font:inherit}
    .close{width:32px;height:32px;flex:none;border:1px solid #bbb;background:transparent;color:inherit;font-size:20px;line-height:1;cursor:pointer}
    .body{flex:1;min-height:0;overflow:auto;padding:14px 20px 6px;display:flex;flex-direction:column;gap:12px}
    .drop{display:block;width:100%;border:1px dashed #bbb;background:transparent;color:inherit;padding:18px 14px;text-align:center;cursor:pointer}
    .drop strong{display:block;font-size:14px;font-weight:600}
    .drop span{display:block;margin-top:3px;font:11px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.6}
    .drop:hover,.drop.over{border-style:solid;border-color:currentColor;background:#f7f5ef}
    @media(prefers-color-scheme:dark){.drop{border-color:#3a3a3a}.drop:hover,.drop.over{background:#1b1b1b}}
    .drop input{display:none}
    .file{display:flex;align-items:baseline;gap:8px;min-width:0}
    .file b{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .file span{font:10px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.6;margin-left:auto;white-space:nowrap}
    h3{margin:2px 0 0;font:10px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;opacity:.62;display:flex;gap:8px}
    h3 span{font-weight:400;opacity:.7}
    ul{list-style:none;margin:0;padding:0;border-top:1px solid #ddd}
    @media(prefers-color-scheme:dark){ul{border-color:#333}}
    li{display:flex;gap:10px;align-items:baseline;padding:7px 0;border-bottom:1px solid #eee}
    @media(prefers-color-scheme:dark){li{border-color:#262626}}
    li b{font-size:12px;font-weight:600;white-space:nowrap}
    li span{font:10px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.6;overflow-wrap:anywhere}
    .none{padding:12px 0;font-size:12px;opacity:.6;border-top:1px solid #ddd;border-bottom:1px solid #ddd}
    @media(prefers-color-scheme:dark){.none{border-color:#333}}
    .status{min-height:17px;margin:0;font-size:12px;opacity:.68}
    .status[data-kind=ok]{color:#086b3a;opacity:1}
    .status[data-kind=error]{color:#a11;opacity:1}
    @media(prefers-color-scheme:dark){.status[data-kind=ok]{color:#7ee2a8}.status[data-kind=error]{color:#ff8d8d}}
    footer{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 20px 14px;border-top:1px solid #bbb}
    @media(prefers-color-scheme:dark){footer{border-color:#3a3a3a}}
    .meta{margin:0;font:10px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:.55;max-width:330px}
    .btn{border:1px solid #bbb;background:transparent;color:inherit;padding:8px 14px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap}
    .btn:hover:not(:disabled){border-color:currentColor}
    .btn:disabled{opacity:.4;cursor:not-allowed}
    .primary{background:#111;border-color:#111;color:#fff}
    @media(prefers-color-scheme:dark){.primary{background:#f5f5f5;border-color:#f5f5f5;color:#111}}
    @media(max-width:560px){.scrim{padding:8px}header,.body,footer{padding-left:12px;padding-right:12px}}
  </style>
  <div class="scrim">
    <section class="panel" role="dialog" aria-modal="true" aria-labelledby="strip-title">
      <header>
        <div><p class="kicker">Before you send it</p><h2 id="strip-title">Strip Metadata</h2></div>
        <button class="close" type="button" aria-label="Close">×</button>
      </header>
      <div class="body">
        <label class="drop" data-drop>
          <strong>Drop a photo, a PNG or a PDF here</strong>
          <span>or click to choose. One file at a time.</span>
          <input type="file" data-picker accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf">
        </label>
        <div class="file" data-file hidden><b data-name></b><span data-size></span></div>
        <h3 data-heading hidden>Found <span data-count></span></h3>
        <ul data-list hidden></ul>
        <p class="none" data-none hidden>No removable metadata in this file. It can be sent as it is.</p>
        <p class="status" data-status role="status" aria-live="polite">The file is read here, never uploaded. Removing metadata does not change what the picture shows.</p>
      </div>
      <footer>
        <p class="meta">EXIF, XMP, IPTC, PNG text chunks and a PDF's author fields.</p>
        <button class="btn primary" type="button" data-save disabled>Strip &amp; save</button>
      </footer>
    </section>
  </div>`;

  const picker = root.querySelector("[data-picker]");
  const drop = root.querySelector("[data-drop]");
  const list = root.querySelector("[data-list]");
  const heading = root.querySelector("[data-heading]");
  const count = root.querySelector("[data-count]");
  const none = root.querySelector("[data-none]");
  const nameNode = root.querySelector("[data-name]");
  const sizeNode = root.querySelector("[data-size]");
  const fileRow = root.querySelector("[data-file]");
  const status = root.querySelector("[data-status]");
  const save = root.querySelector("[data-save]");
  let current = null;

  const say = (message, kind) => {
    status.textContent = message;
    status.dataset.kind = kind ?? "";
  };

  const open = async (file) => {
    if (!file) return;
    let bytes;
    try {
      bytes = new Uint8Array(await file.arrayBuffer());
    } catch {
      say(`Could not read ${file.name}.`, "error");
      return;
    }
    if (!bytes.length) {
      say(`${file.name} is empty.`, "error");
      return;
    }
    const result = analyse(file.name, bytes);
    if (result.error) {
      say(result.error, "error");
      return;
    }
    current = { ...result, file: file.name };
    nameNode.textContent = file.name;
    sizeNode.textContent = `${KIND[result.kind]} · ${size(result.before)}`;
    fileRow.hidden = false;
    list.replaceChildren();
    for (const entry of result.entries) {
      const row = document.createElement("li");
      row.append(document.createElement("b"), document.createElement("span"));
      row.firstChild.textContent = entry.label;
      row.lastChild.textContent = entry.detail || "";
      list.append(row);
    }
    const found = result.entries.length;
    heading.hidden = !found;
    list.hidden = !found;
    none.hidden = Boolean(found);
    count.textContent = String(found);
    heading.firstChild.textContent = "Found ";
    save.disabled = !canSave(result);
    const caveat = result.warnings.length ? ` ${result.warnings.join(" ")}` : "";
    say(
      found
        ? `${found} item${found === 1 ? "" : "s"} can be removed. ${
            result.after < result.before
              ? "The copy you save keeps the picture and changes nothing about it."
              : "These are blanked in place, so the cleaned copy is the same size."
          }${caveat}`
        : `${file.name} carries nothing this tool removes.${caveat}`,
    );
  };

  const saveCopy = () => {
    if (!current) return;
    const blob = new Blob([current.bytes], { type: current.kind === "pdf" ? "application/pdf" : `image/${current.kind === "jpeg" ? "jpeg" : current.kind}` });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = current.name;
    link.style.display = "none";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    save.disabled = true;
    const change =
      current.before === current.after
        ? `${size(current.before)}, blanked in place`
        : `${size(current.before)} → ${size(current.after)}`;
    say(`Saved ${current.name} · ${change}.`, "ok");
  };

  const runDrop = (event) => {
    event.preventDefault();
    drop.classList.remove("over");
    const transfer = event.dataTransfer;
    const file = transfer?.files?.[0] ?? [...(transfer?.items ?? [])].find((item) => item.kind === "file")?.getAsFile();
    if (file) open(file);
    else if (transfer && [...transfer.types].some((type) => /url|string/i.test(type)))
      say("That drop carried a link, not the file. Save the file, then drop it here.", "error");
  };

  drop.addEventListener("dragenter", (event) => {
    event.preventDefault();
    drop.classList.add("over");
  });
  drop.addEventListener("dragover", (event) => event.preventDefault());
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", runDrop);
  picker.addEventListener("change", () => {
    open(picker.files?.[0]);
    picker.value = "";
  });
  save.addEventListener("click", saveCopy);

  const close = () => {
    document.removeEventListener("keydown", onKey, true);
    host.remove();
    previousFocus?.focus?.();
  };
  const onKey = (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };
  root.querySelector(".close").addEventListener("click", close);
  root.querySelector(".scrim").addEventListener("click", (event) => {
    if (event.target === root.querySelector(".scrim")) close();
  });
  document.addEventListener("keydown", onKey, true);
  (document.body || document.documentElement).appendChild(host);
})();
