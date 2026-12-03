/* Attaching files a tool produced to the page's own file field or drop area. */

const ATTACH_TYPES = {
  pdf: "application/pdf",
  txt: "text/plain",
  csv: "text/csv",
  json: "application/json",
  md: "text/markdown",
  html: "text/html",
  xml: "application/xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  zip: "application/zip",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
};

BL.attachType = (name) => ATTACH_TYPES[String(name || "").split(".").pop().toLowerCase()] || "";

// Junk that archive tools leave behind: mac resource forks, Finder metadata and
// the Windows thumbnails nobody wants to upload.
const ATTACH_JUNK_PATH = /^__MACOSX\//i;
const ATTACH_JUNK_NAME = /^(\._|\.DS_Store$|Thumbs\.db$|desktop\.ini$|\.gitkeep$)/i;

BL.isJunkEntry = (path) => {
  const value = String(path || "");
  if (!value || value.endsWith("/")) return true;
  const base = value.split("/").pop();
  return ATTACH_JUNK_PATH.test(value) || ATTACH_JUNK_NAME.test(base);
};

const attachIndexed = (name, index) => {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? `${name.slice(0, dot)} (${index})${name.slice(dot)}` : `${name} (${index})`;
};

/**
 * Upload widgets almost never accept a path, so entries are flattened to a file
 * name: the bare base name when it is unique, otherwise the parent folder is
 * prefixed and a counter is the last resort.
 */
BL.zipNames = (paths) => {
  const used = new Set();
  return paths.map((path) => {
    const parts = String(path).split("/");
    const base = BL.safeName(parts.pop());
    let name = base;
    if (used.has(name.toLowerCase())) {
      const parent = parts.length ? BL.safeName(parts.pop()) : "";
      if (parent) name = BL.safeName(`${parent}-${base}`);
    }
    let index = 2;
    while (used.has(name.toLowerCase())) name = attachIndexed(base, index++);
    used.add(name.toLowerCase());
    return { path, name };
  });
};

/** Turns a parsed ZIP into uploadable entries, dropping junk and folder rows. */
BL.zipFiles = (zip) => {
  const paths = [...(zip?.parts?.keys() || [])].filter((path) => !BL.isJunkEntry(path));
  return BL.zipNames(paths).map(({ path, name }) => {
    const bytes = zip.parts.get(path);
    const type = BL.attachType(name);
    return { path, name, size: bytes.length, type, blob: new Blob([bytes], { type }) };
  });
};

BL.fileInputs = (doc) => [...(doc?.querySelectorAll?.('input[type="file"]') || [])].filter((input) => !input.disabled);

BL.isVisible = (element) => {
  if (!element) return false;
  if (typeof element.getClientRects === "function") return element.getClientRects().length > 0;
  return element.offsetParent != null;
};

BL.labelOf = (element) => {
  if (!element) return "the file field";
  if (element.id) return `#${element.id}`;
  const name = element.getAttribute?.("name");
  if (name) return `${element.tagName?.toLowerCase() || "input"}[name="${name}"]`;
  return "the file field";
};

/**
 * One field on the page is the usual case; when there are several, the one that
 * could take the whole set wins, then the one the reader can see, and ties keep
 * document order so the choice is predictable.
 */
BL.rankInputs = (inputs, count) => {
  const score = (input) => {
    const capacity = input.multiple ? (count > 1 ? 30 : 5) : count === 1 ? 8 : 0;
    return capacity + (BL.isVisible(input) ? 20 : 0) + (input.accept ? 2 : 0);
  };
  return (inputs || [])
    .map((input, index) => ({ input, index, score: score(input) }))
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .map((item) => item.input);
};

/** Builds the FileList a real drop would carry and hands it to the field. */
BL.attachToInput = (input, files, win) => {
  const DataTransferCtor = win?.DataTransfer || globalThis.DataTransfer;
  const total = files.length;
  if (!DataTransferCtor) {
    return { ok: false, mode: "input", accepted: 0, total, reason: "This browser cannot build a file list." };
  }
  let transfer = null;
  try {
    transfer = new DataTransferCtor();
    for (const file of files) transfer.items.add(file);
  } catch {
    return { ok: false, mode: "input", accepted: 0, total, reason: "This browser refused to build a file list." };
  }
  try {
    input.files = transfer.files;
  } catch {}
  const accepted = input.files ? input.files.length : 0;
  for (const type of ["input", "change"]) {
    try {
      input.dispatchEvent(new win.Event(type, { bubbles: true }));
    } catch {}
  }
  return {
    ok: accepted > 0,
    mode: "input",
    accepted,
    total,
    label: BL.labelOf(input),
    reason: accepted ? "" : "The page ignored the files.",
  };
};

/** A drop a page's own handler cannot tell from a real one. */
BL.dropOn = (element, files, win) => {
  const DataTransferCtor = win?.DataTransfer;
  if (!element || !DataTransferCtor) return false;
  let transfer = null;
  try {
    transfer = new DataTransferCtor();
    for (const file of files) transfer.items.add(file);
  } catch {
    return false;
  }
  const DragEventCtor = win.DragEvent;
  for (const type of ["dragenter", "dragover", "drop"]) {
    let event = null;
    try {
      event = new DragEventCtor(type, { bubbles: true, cancelable: true, dataTransfer: transfer });
    } catch {
      try {
        event = new win.Event(type, { bubbles: true, cancelable: true });
      } catch {
        return false;
      }
      try {
        Object.defineProperty(event, "dataTransfer", { value: transfer });
      } catch {}
    }
    try {
      element.dispatchEvent(event);
    } catch {}
  }
  return true;
};

/**
 * The whole handoff: prefer the page's file field, and report `mode: "pick"`
 * when there is none, so the caller can ask the reader for a drop area instead
 * of guessing one.
 */
BL.attachFiles = (entries, options = {}) => {
  const doc = options.doc || document;
  const win = options.win || window;
  const FileCtor = win.File;
  if (typeof FileCtor !== "function") {
    return { ok: false, mode: "none", accepted: 0, total: entries.length, reason: "This browser cannot build files." };
  }
  const files = entries.map((entry) => new FileCtor([entry.blob], entry.name, { type: entry.type || "" }));
  const inputs = BL.rankInputs(BL.fileInputs(doc), files.length);
  if (inputs.length) {
    const result = BL.attachToInput(inputs[0], files, win);
    return { ...result, files };
  }
  return { ok: false, mode: "pick", accepted: 0, total: files.length, files, reason: "No file field on this page." };
};
