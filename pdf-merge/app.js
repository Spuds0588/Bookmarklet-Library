/**
 * Merge PDFs and photos into one PDF, in the browser.
 *
 * The helpers at the top are pure and exported so the test suite can check the
 * page geometry and ordering without a DOM. Everything below init() runs only
 * when this file is loaded by the page.
 */

export const A4 = { width: 595.28, height: 841.89 };
export const MARGIN = 18;

// An image keeps its shape and is centred on an A4 page; it is never enlarged
// past its own pixels, because a small scan blown up is just a blurry page.
export const fitBox = (width, height, { page = A4, margin = MARGIN } = {}) => {
  const source = { width: Math.max(1, Number(width) || 1), height: Math.max(1, Number(height) || 1) };
  const available = { width: Math.max(1, page.width - margin * 2), height: Math.max(1, page.height - margin * 2) };
  const scale = Math.min(available.width / source.width, available.height / source.height, 1);
  const fitted = { width: source.width * scale, height: source.height * scale };
  return {
    width: fitted.width,
    height: fitted.height,
    x: (page.width - fitted.width) / 2,
    y: (page.height - fitted.height) / 2,
  };
};

export const moveItem = (items, index, delta) => {
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
};

export const mergedName = (name) => {
  const base = String(name || "combined").replace(/\.[^./\\]+$/, "").replace(/[\\/:*?"<>|]+/g, "-").trim();
  return `${base || "combined"}-merged.pdf`;
};

export const pagesLabel = (item) => {
  if (item?.error) return item.error;
  if (item?.kind === "pdf") return `${item.pages} page${item.pages === 1 ? "" : "s"}`;
  return item?.width && item?.height ? `${Math.round(item.width)} × ${Math.round(item.height)}` : "image";
};

// An upload box quotes a maximum, so the target is a ceiling for the whole
// file. Zero means "no ceiling", which is the old behaviour.
export const targetBytes = (targetMb) => Math.max(0, Math.round((Number(targetMb) || 0) * 1024 * 1024));

// Each rung trades pixels for bytes. Resolution goes first because text stays
// readable longer than a soft JPEG at full size does.
export const LADDER = [
  { scale: 2400, quality: 0.88 },
  { scale: 2000, quality: 0.72 },
  { scale: 1600, quality: 0.6 },
  { scale: 1200, quality: 0.5 },
  { scale: 1000, quality: 0.42 },
];

export const nextRung = (index) => Math.min(LADDER.length - 1, Math.max(0, index) + 1);

const imageType = (file) => /^image\/(jpeg|png|webp|gif|bmp)$/.test(file.type);

const toJpeg = async (file, win, rung = LADDER[0]) => {
  const bitmap = await win.createImageBitmap(file);
  const scale = Math.min(1, rung.scale / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = win.document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", rung.quality));
  if (!blob) throw new Error("The image could not be converted.");
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width, height };
};

export const init = (win = globalThis) => {
  const PDFLib = win.PDFLib;
  const doc = win.document;
  const list = doc.getElementById("list");
  const status = doc.getElementById("status");
  const merge = doc.getElementById("merge");
  const input = doc.getElementById("file");
  const drop = doc.getElementById("drop");
  const items = [];

  if (!PDFLib) {
    status.textContent = "The PDF engine did not load. Reload the page; the copy beside this page is what runs it.";
    status.dataset.kind = "error";
    return;
  }

  const say = (text, kind = "") => {
    status.textContent = text;
    status.dataset.kind = kind;
  };

  const render = () => {
    list.textContent = "";
    list.hidden = !items.length;
    merge.disabled = !items.some((item) => !item.error);
    items.forEach((item, index) => {
      const row = doc.createElement("li");
      if (item.error) row.className = "row-error";
      if (item.kind === "image" && item.url) {
        const thumb = doc.createElement("img");
        thumb.className = "thumb";
        thumb.src = item.url;
        thumb.alt = "";
        row.append(thumb);
      } else {
        const thumb = doc.createElement("div");
        thumb.className = "thumb pdf";
        thumb.textContent = "PDF";
        row.append(thumb);
      }
      const name = doc.createElement("div");
      name.className = "name";
      name.textContent = item.name;
      const detail = doc.createElement("small");
      detail.textContent = pagesLabel(item);
      name.append(detail);
      const controls = doc.createElement("div");
      controls.className = "controls";
      const up = doc.createElement("button");
      up.type = "button";
      up.className = "mini";
      up.textContent = "↑";
      up.title = "Move up";
      up.disabled = index === 0;
      up.addEventListener("click", () => {
        items.splice(0, items.length, ...moveItem(items, index, -1));
        render();
      });
      const down = doc.createElement("button");
      down.type = "button";
      down.className = "mini";
      down.textContent = "↓";
      down.title = "Move down";
      down.disabled = index === items.length - 1;
      down.addEventListener("click", () => {
        items.splice(0, items.length, ...moveItem(items, index, 1));
        render();
      });
      const remove = doc.createElement("button");
      remove.type = "button";
      remove.className = "mini";
      remove.textContent = "×";
      remove.title = "Remove";
      remove.addEventListener("click", () => {
        if (item.url) win.URL.revokeObjectURL(item.url);
        items.splice(index, 1);
        render();
      });
      controls.append(up, down, remove);
      row.append(name, controls);
      list.append(row);
    });
  };

  const addFiles = async (files) => {
    const picked = [...files];
    if (!picked.length) return;
    for (const file of picked) {
      const base = { name: file.name || "file", kind: "pdf" };
      if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
        try {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const pdf = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
          items.push({ ...base, bytes, pages: pdf.getPageCount() });
        } catch {
          items.push({ ...base, error: "could not be read (encrypted or damaged)" });
        }
        continue;
      }
      if (imageType(file) || file.type.startsWith("image/")) {
        try {
          const bitmap = await win.createImageBitmap(file);
          const shape = { width: bitmap.width, height: bitmap.height };
          bitmap.close?.();
          items.push({ name: file.name || "photo", kind: "image", file, ...shape, url: win.URL.createObjectURL(file) });
        } catch {
          items.push({ name: file.name || "photo", kind: "image", error: "this browser cannot decode it" });
        }
        continue;
      }
      items.push({ name: file.name || "file", kind: "unknown", error: "not a PDF or an image" });
    }
    render();
    const failed = items.filter((item) => item.error).length;
    if (failed) say(`${failed} file${failed === 1 ? "" : "s"} could not be read.`, "error");
  };

  const usable = () => items.filter((item) => !item.error);

  const build = async (rung) => {
    const out = await PDFLib.PDFDocument.create();
    let pages = 0;
    for (const item of usable()) {
      if (item.kind === "pdf") {
        const source = await PDFLib.PDFDocument.load(item.bytes, { updateMetadata: false });
        const copied = await out.copyPages(source, source.getPageIndices());
        copied.forEach((page) => out.addPage(page));
        pages += copied.length;
      } else {
        const jpeg = await toJpeg(item.file, win, rung);
        const image = await out.embedJpg(jpeg.bytes);
        const box = fitBox(jpeg.width, jpeg.height);
        const page = out.addPage([A4.width, A4.height]);
        page.drawImage(image, box);
        pages += 1;
      }
    }
    return { bytes: await out.save(), pages };
  };

  const run = async () => {
    if (!usable().length) return;
    merge.disabled = true;
    say("Merging…");
    try {
      const target = targetBytes(doc.getElementById("target")?.value);
      let rung = 0;
      let result = await build(LADDER[rung]);
      // A target the file already meets is not worth another encode pass; a
      // file that misses it is rebuilt from the images at the next rung, and
      // the last rung is reported rather than silently missed.
      while (target && result.bytes.length > target && rung < LADDER.length - 1) {
        rung = nextRung(rung);
        say(`Over the target, re-encoding at ${LADDER[rung].scale} px…`);
        result = await build(LADDER[rung]);
      }
      const { bytes, pages } = result;
      const name = mergedName(usable()[0].name);
      const url = win.URL.createObjectURL(new win.Blob([bytes], { type: "application/pdf" }));
      const anchor = doc.createElement("a");
      anchor.href = url;
      anchor.download = name;
      anchor.style.display = "none";
      doc.body.append(anchor);
      anchor.click();
      anchor.remove();
      win.setTimeout(() => win.URL.revokeObjectURL(url), 30000);
      const over = target && bytes.length > target ? " · still over the target: an input PDF cannot be recompressed here" : "";
      say(`Saved ${name} · ${pages} page${pages === 1 ? "" : "s"} · ${(bytes.length / (1024 * 1024)).toFixed(2)} MB${over}.`, over ? "error" : "ok");
    } catch (error) {
      say(`Could not merge: ${error.message}`, "error");
    } finally {
      merge.disabled = false;
    }
  };

  drop.addEventListener("click", (event) => {
    if (event.target !== input) input.click();
  });
  input.addEventListener("change", () => {
    addFiles(input.files).catch(() => {});
    input.value = "";
  });
  for (const type of ["dragenter", "dragover"]) {
    drop.addEventListener(type, (event) => {
      event.preventDefault();
      drop.classList.add("over");
    });
  }
  for (const type of ["dragleave", "drop"]) {
    drop.addEventListener(type, (event) => {
      event.preventDefault();
      drop.classList.remove("over");
    });
  }
  drop.addEventListener("drop", (event) => {
    addFiles(event.dataTransfer?.files || []).catch(() => {});
  });
  doc.getElementById("merge").addEventListener("click", () => run());

  render();

  // Opened in the tool's panel, a floating window or the popup: the launcher
  // only settles on a surface once this page says it is really up.
  if (/[?&]embed=1\b/.test(win.location.search)) doc.documentElement.dataset.embed = "1";
  const announce = () => {
    for (const target of [win.parent, win.opener]) {
      if (!target || target === win) continue;
      try { target.postMessage({ type: "merge:ready" }, "*"); } catch {}
    }
  };
  announce();
  win.addEventListener("load", announce, { once: true });

  // Escape closes the surface this page is in. Inside the panel that means
  // asking the launcher, because a key event does not cross the frame boundary.
  win.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    if (win.parent !== win) {
      try { win.parent.postMessage({ type: "merge:close" }, "*"); } catch {}
      return;
    }
    win.close();
  });
};

if (typeof document !== "undefined" && document.getElementById("list")) init(globalThis);
