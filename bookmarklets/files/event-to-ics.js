/**
 * @name 📅 Event page → ICS
 * @category files
 * @description Read the event on this page and save it as an .ics file any calendar can open.
 * @tags calendar, event, ics, ical, download, schedule, outlook, apple
 * @traits network, self-contained, no-cors, private-safe
 * @added 2026-12-03
 * @featured false
 */
// Generated from bookmarklets/src by scripts/compose.mjs. Edit the source, not this file.
(() => {
const BL = {};
/* ---- ui ---- */
/* Shared panel, queue and bulk-save UI for the Office converters. */

BL.escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

BL.formatBytes = (value) => {
  let number = Number(value) || 0;
  if (number < 1024) return `${Math.round(number)} B`;
  const units = ["KB", "MB", "GB"];
  let index = -1;
  do {
    number /= 1024;
    index++;
  } while (number >= 1024 && index < units.length - 1);
  return `${number >= 10 ? number.toFixed(0) : number.toFixed(1)} ${units[index]}`;
};

BL.safeName = (value, fallback = "file") => {
  const name = String(value || "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 120);
  return name || fallback;
};

BL.baseName = (name) => String(name || "file").replace(/\.[^./\\]+$/, "") || "file";

BL.mergeRuns = (runs) => {
  const merged = [];
  const keys = ["bold", "italic", "underline", "strike", "code", "link", "superscript", "subscript", "size", "font"];
  for (const run of runs || []) {
    if (run.image !== undefined) { merged.push(run); continue; }
    const previous = merged.at(-1);
    const same = previous && previous.image === undefined && keys.every((key) => previous[key] === run[key]);
    if (same) previous.text = String(previous.text || "") + String(run.text || "");
    else merged.push({ ...run });
  }
  return merged;
};

BL.uniqueName = (name, used) => {
  let candidate = name;
  if (!used.has(candidate.toLowerCase())) {
    used.add(candidate.toLowerCase());
    return candidate;
  }
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : "";
  for (let index = 2; ; index++) {
    candidate = `${stem} (${index})${extension}`;
    if (!used.has(candidate.toLowerCase())) {
      used.add(candidate.toLowerCase());
      return candidate;
    }
  }
};

const CONVERTER_CSS = `
:host{color-scheme:light dark;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
.bl-backdrop{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.5);color:#111;--bg:#fff;--fg:#111;--muted:#666;--line:#d9d9d9;--soft:#f4f4f4;--accent:#111;--accent-fg:#fff;--err:#a11;--ok:#086b3a;font-size:14px;line-height:1.45}
@media (prefers-color-scheme:dark){.bl-backdrop{background:rgba(0,0,0,.7);color:#f5f5f5;--bg:#111;--fg:#f5f5f5;--muted:#aaa;--line:#3a3a3a;--soft:#1b1b1b;--accent:#f5f5f5;--accent-fg:#111;--err:#ff8d8d;--ok:#7ee2a8}}
.bl-backdrop *,.bl-backdrop *::before,.bl-backdrop *::after{box-sizing:border-box}
[data-probe]{display:flex;position:absolute;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none}
.bl-panel{width:min(660px,100%);max-height:min(780px,calc(100vh - 48px));display:flex;flex-direction:column;background:var(--bg);border:1px solid var(--fg);box-shadow:0 24px 80px rgba(0,0,0,.4)}
.bl-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:18px 20px 14px;border-bottom:1px solid var(--line)}
.bl-kicker{margin:0 0 3px;font:10px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
.bl-head h2{margin:0;font-size:20px;line-height:1.2;letter-spacing:-.01em}
.bl-close{width:34px;height:34px;flex:none;border:1px solid var(--line);background:transparent;color:var(--fg);font-size:22px;line-height:1;cursor:pointer}
.bl-close:hover{border-color:var(--fg)}
.bl-body{padding:18px 20px;overflow:auto;display:flex;flex-direction:column;gap:13px}
.bl-drop{min-height:104px;border:1px dashed var(--muted);background:var(--soft);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:16px;text-align:center;outline:none}
.bl-drop:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
.bl-drop strong{font-size:15px}
.bl-drop span{color:var(--muted);font-size:12px}
.bl-drop[hidden]{display:none}
.bl-drop-icon{font:300 26px/1 ui-sans-serif,system-ui,sans-serif;color:var(--muted)}
.bl-actions{display:flex;flex-wrap:wrap;gap:8px}
.bl-btn{appearance:none;border:1px solid var(--line);background:transparent;color:var(--fg);padding:8px 12px;font:600 12px/1.2 ui-sans-serif,system-ui,sans-serif;cursor:pointer}
.bl-btn:hover:not(:disabled){border-color:var(--fg)}
.bl-btn:disabled{opacity:.45;cursor:not-allowed}
.bl-btn-primary{background:var(--accent);border-color:var(--accent);color:var(--accent-fg)}
.bl-btn-primary:hover:not(:disabled){filter:opacity(.86)}
.bl-btn-quiet{color:var(--muted)}
.bl-btn-danger{color:var(--err);border-color:var(--err)}
.bl-summary{display:flex;align-items:center;justify-content:space-between;gap:12px;font:11px/1.3 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
.bl-list{list-style:none;margin:0;padding:0;border:1px solid var(--line);max-height:210px;overflow:auto}
.bl-list li{display:flex;align-items:center;gap:10px;padding:8px 10px;border-bottom:1px solid var(--line);min-width:0}
.bl-list li:last-child{border-bottom:0}
.bl-name{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:12px/1.3 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.bl-meta{flex:none;color:var(--muted);font:10px/1.3 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.bl-remove{flex:none;border:0;background:transparent;color:var(--muted);font-size:16px;line-height:1;cursor:pointer;padding:2px 4px}
.bl-remove:hover{color:var(--err)}
.bl-empty{color:var(--muted);font-size:12px;justify-content:center;padding:16px!important}
.bl-note{margin:0;color:var(--muted);font-size:11px;line-height:1.5}
.bl-options{display:flex;flex-wrap:wrap;gap:10px}
.bl-field{display:flex;flex-direction:column;gap:4px;font:10px/1.3 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.bl-field select{border:1px solid var(--line);background:var(--bg);color:var(--fg);padding:7px 9px;font:12px/1.2 ui-sans-serif,system-ui,sans-serif;text-transform:none;letter-spacing:0}
.bl-status{min-height:18px;font-size:12px;line-height:1.4;color:var(--muted)}
.bl-status[data-kind=error]{color:var(--err)}
.bl-status[data-kind=ok]{color:var(--ok)}
.bl-foot{border-top:1px solid var(--line);padding:14px 20px 18px;display:flex;flex-direction:column;gap:10px}
.bl-foot-actions{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px}
.bl-progress{display:flex;flex-direction:column;gap:6px}
.bl-progress[hidden]{display:none}
.bl-bar{height:6px;background:var(--soft);border:1px solid var(--line);overflow:hidden}
.bl-bar span{display:block;height:100%;width:0;background:var(--fg);transition:width .16s ease}
.bl-progress p{margin:0;color:var(--muted);font:10px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.bl-outputs{display:flex;flex-direction:column;gap:6px}
.bl-outputs[hidden]{display:none}
@media (prefers-reduced-motion:reduce){.bl-bar span{transition:none}}
@media (max-width:560px){.bl-backdrop{padding:10px}.bl-panel{max-height:calc(100vh - 20px)}.bl-head,.bl-body,.bl-foot{padding-left:14px;padding-right:14px}}
`;

BL.mountPanel = (spec) => {
  document.getElementById(spec.hostId)?.remove();
  let host = null;
  let uiWindow = null;
  let cleanup = () => {};
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    try { cleanup(); } catch {}
    if (host) { host.remove(); host = null; }
    if (uiWindow) { try { uiWindow.close(); } catch {} uiWindow = null; }
  };

  try {
    host = document.createElement("div");
    host.id = spec.hostId;
    host.style.cssText = "position:fixed;inset:0;z-index:2147483647";
    (document.body || document.documentElement).append(host);
    const shadow = host.attachShadow({ mode: "open" });
    cleanup = spec.render(window, shadow, close) || (() => {});
    const probe = shadow.querySelector("[data-probe]");
    if (!probe || getComputedStyle(probe).display !== "flex") throw new Error("panel styles blocked");
    window.addEventListener("pagehide", () => { try { cleanup(); } catch {} }, { once: true });
    return;
  } catch {
    try { cleanup(); } catch {}
    if (host) host.remove();
    host = null;
  }

  // about:blank inherits the opener's CSP, so a blocked <style> is replaced
  // with a constructable sheet before the panel is abandoned.
  const styleWindow = (win) => {
    const probe = win.document.querySelector("[data-probe]");
    if (!probe) throw new Error("panel did not render");
    if (win.getComputedStyle(probe).display === "flex") return;
    if (typeof win.CSSStyleSheet !== "function" || !("adoptedStyleSheets" in win.document)) {
      throw new Error("This page blocks the panel styles.");
    }
    const sheet = new win.CSSStyleSheet();
    sheet.replaceSync(CONVERTER_CSS);
    win.document.adoptedStyleSheets = [...win.document.adoptedStyleSheets, sheet];
    if (win.getComputedStyle(probe).display !== "flex") throw new Error("This page blocks the panel styles.");
  };

  const startWindow = (win) => {
    if (!win || win.closed) throw new Error("panel window closed");
    uiWindow = win;
    try {
      win.document.title = spec.title;
      win.document.body.innerHTML = "";
      cleanup = spec.render(win, win.document.body, close) || (() => {});
      styleWindow(win);
      win.addEventListener("pagehide", () => { try { cleanup(); } catch {} }, { once: true });
    } catch (error) {
      try { win.close(); } catch {}
      uiWindow = null;
      throw error;
    }
  };

  const popup = () => {
    let win = null;
    try { win = window.open("", spec.windowName, "popup=yes,width=680,height=780,resizable=yes,scrollbars=yes"); } catch {}
    if (!win) {
      alert(`This page blocked the ${spec.title} panel. Allow popups for this site, then click the bookmarklet again.`);
      return;
    }
    try {
      win.document.open();
      win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${spec.title}</title></head><body></body></html>`);
      win.document.close();
      startWindow(win);
    } catch {
      try { win.close(); } catch {}
      alert(`This page blocked the ${spec.title} panel. Allow popups for this site, then click the bookmarklet again.`);
    }
  };

  const pip = window.documentPictureInPicture;
  if (pip && typeof pip.requestWindow === "function") {
    try {
      Promise.resolve(pip.requestWindow({ width: 680, height: 780 }))
        .then((win) => { try { startWindow(win); } catch { popup(); } })
        .catch(() => popup());
      return;
    } catch {}
  }
  popup();
};

BL.startTool = (config) => {
  if (globalThis.__BL_TEST__) return;
  const MAX_FILES = 100;
  const MAX_FILE_BYTES = 100 * 1024 * 1024;
  const MAX_TOTAL_BYTES = 300 * 1024 * 1024;
  const accept = config.accept;
  const LEGACY = { ".doc": ".docx", ".xls": ".xlsx" };

  const render = (uiWindow, root, close) => {
    const doc = uiWindow.document;
    const hostId = `bl-${config.slug}-host`;
    root.innerHTML = `<style>${CONVERTER_CSS}</style>
      <div class="bl-backdrop">
        <section class="bl-panel" role="dialog" aria-modal="true" aria-labelledby="${hostId}-title">
          <header class="bl-head">
            <div><p class="bl-kicker">Bookmarklet</p><h2 id="${hostId}-title">${BL.escapeHtml(config.title)}</h2></div>
            <button class="bl-close" type="button" data-close aria-label="Close">×</button>
          </header>
          <div class="bl-body">
            <div class="bl-drop" data-drop tabindex="0" role="button" aria-label="Drop files here">
              <span class="bl-drop-icon">＋</span>
              <strong>${BL.escapeHtml(config.dropTitle || "Drop files")}</strong>
              <span>${BL.escapeHtml(config.hint || "or choose them below.")}</span>
            </div>
            <div class="bl-actions">
              <button class="bl-btn" type="button" data-pick>Choose files</button>
              <button class="bl-btn bl-btn-quiet" type="button" data-clear>Clear</button>
            </div>
            <div class="bl-options" data-options hidden></div>
            <div class="bl-summary"><span data-count>0 files</span><span data-size>0 B</span></div>
            <ul class="bl-list" data-list></ul>
            <p class="bl-note">${BL.escapeHtml(config.note || "Files stay on this device. Nothing is uploaded.")}</p>
          </div>
          <footer class="bl-foot">
            <div class="bl-progress" data-progress hidden><div class="bl-bar"><span data-bar></span></div><p data-progress-text></p></div>
            <p class="bl-status" data-status aria-live="polite"></p>
            <div class="bl-outputs" data-outputs hidden>
              <div class="bl-summary"><span data-output-count></span><span></span></div>
              <div class="bl-actions">
                <button class="bl-btn" type="button" data-folder hidden>Save all to folder</button>
                <button class="bl-btn" type="button" data-zip>Download ZIP</button>
              </div>
            </div>
            <div class="bl-foot-actions">
              <button class="bl-btn bl-btn-primary" type="button" data-convert disabled>${BL.escapeHtml(config.action || "Convert")}</button>
              <button class="bl-btn bl-btn-danger" type="button" data-cancel hidden>Cancel</button>
            </div>
          </footer>
          <span data-probe></span>
        </section>
      </div>`;

    const $ = (selector) => root.querySelector(selector);
    const list = $("[data-list]");
    const count = $("[data-count]");
    const size = $("[data-size]");
    const convertButton = $("[data-convert]");
    const cancelButton = $("[data-cancel]");
    const progress = $("[data-progress]");
    const progressBar = $("[data-bar]");
    const progressText = $("[data-progress-text]");
    const status = $("[data-status]");
    const drop = $("[data-drop]");
    const optionsRoot = $("[data-options]");
    const outputsBox = $("[data-outputs]");
    const outputCount = $("[data-output-count]");
    const zipButton = $("[data-zip]");
    const folderButton = $("[data-folder]");
    let entries = [];
    let outputs = [];
    let controller = null;
    let busy = false;

    const input = doc.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.accept = accept;
    input.style.display = "none";
    root.append(input);

    const optionState = {};
    for (const option of config.options || []) {
      const field = doc.createElement("label");
      field.className = "bl-field";
      field.textContent = option.label;
      const select = doc.createElement("select");
      for (const value of option.values) {
        const choice = doc.createElement("option");
        choice.value = value.value;
        choice.textContent = value.label;
        select.append(choice);
      }
      select.value = option.value;
      select.addEventListener("change", () => {
        optionState[option.id] = select.value;
      });
      optionState[option.id] = option.value;
      field.append(select);
      optionsRoot.append(field);
    }
    optionsRoot.hidden = !(config.options || []).length;

    const setStatus = (message, kind = "") => {
      status.textContent = message || "";
      status.dataset.kind = kind;
    };
    const setBusy = (value) => {
      busy = value;
      convertButton.disabled = value || !entries.length;
      cancelButton.hidden = !value;
      input.disabled = value;
      for (const button of root.querySelectorAll("[data-remove]")) button.disabled = value;
    };
    const updateProgress = ({ done, total, name }) => {
      if (!total) return;
      const percent = Math.round((done / total) * 100);
      progressBar.style.width = `${percent}%`;
      progressText.textContent = `${done} of ${total}${name ? ` · ${name}` : ""}`;
    };
    const normalize = (file) => accept.split(",").some((item) => {
      const extension = item.trim().toLowerCase();
      if (!extension.startsWith(".")) return false;
      return file.name.toLowerCase().endsWith(extension);
    });
    const addFiles = (files) => {
      if (busy) return;
      setStatus("");
      for (const file of files) {
        if (!normalize(file)) {
          const dot = file.name.lastIndexOf(".");
          const extension = dot >= 0 ? file.name.slice(dot).toLowerCase() : "";
          const replacement = LEGACY[extension];
          if (replacement && accept.split(",").map((item) => item.trim()).includes(replacement)) {
            setStatus(`"${file.name}" is a legacy ${extension} file. Save it as ${replacement} and try again.`, "error");
          } else {
            setStatus(`"${file.name}" is not one of the formats this tool reads (${accept}).`, "error");
          }
          continue;
        }
        if (file.size > MAX_FILE_BYTES) {
          setStatus(`"${file.name}" is over the 100 MB per-file limit.`, "error");
          continue;
        }
        if (entries.length >= MAX_FILES) {
          setStatus(`This tool takes up to ${MAX_FILES} files at a time.`, "error");
          break;
        }
        if (entries.some((entry) => entry.file.name === file.name && entry.file.size === file.size)) continue;
        entries.push({ file, state: "waiting", message: "" });
      }
      const totalBytes = entries.reduce((sum, entry) => sum + entry.file.size, 0);
      if (totalBytes > MAX_TOTAL_BYTES) {
        entries = entries.slice(0, Math.max(0, entries.length - 1));
        setStatus("The batch is over the 300 MB total limit.", "error");
      }
      outputs = [];
      outputsBox.hidden = true;
      draw();
    };
    const draw = () => {
      list.innerHTML = "";
      if (!entries.length) {
        const empty = doc.createElement("li");
        empty.className = "bl-empty";
        empty.textContent = config.empty || "No files yet. Drop them above or choose them.";
        list.append(empty);
      } else {
        entries.forEach((entry, index) => {
          const row = doc.createElement("li");
          const name = doc.createElement("span");
          name.className = "bl-name";
          name.textContent = entry.file.name;
          name.title = entry.file.name;
          const meta = doc.createElement("span");
          meta.className = "bl-meta";
          meta.textContent = entry.state === "done" ? "done" : entry.state === "error" ? "failed" : BL.formatBytes(entry.file.size);
          if (entry.message) meta.title = entry.message;
          const remove = doc.createElement("button");
          remove.type = "button";
          remove.className = "bl-remove";
          remove.dataset.remove = "true";
          remove.setAttribute("aria-label", `Remove ${entry.file.name}`);
          remove.textContent = "×";
          remove.addEventListener("click", () => {
            if (busy) return;
            entries.splice(index, 1);
            outputs = [];
            outputsBox.hidden = true;
            draw();
          });
          row.append(name, meta, remove);
          list.append(row);
        });
      }
      const totalBytes = entries.reduce((sum, entry) => sum + entry.file.size, 0);
      count.textContent = `${entries.length} ${entries.length === 1 ? "file" : "files"}`;
      size.textContent = BL.formatBytes(totalBytes);
      convertButton.disabled = busy || !entries.length;
    };

    const download = (blob, name) => {
      const url = uiWindow.URL.createObjectURL(blob);
      const link = doc.createElement("a");
      link.href = url;
      link.download = name;
      link.style.display = "none";
      doc.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => uiWindow.URL.revokeObjectURL(url), 30000);
    };

    const showOutputs = () => {
      outputCount.textContent = `${outputs.length} files ready`;
      outputsBox.hidden = false;
      folderButton.hidden = !(uiWindow.isSecureContext && typeof uiWindow.showDirectoryPicker === "function");
    };

    const run = async () => {
      if (busy || !entries.length) return;
      outputs = [];
      outputsBox.hidden = true;
      setStatus("");
      progress.hidden = false;
      progressBar.style.width = "0%";
      controller = new AbortController();
      const signal = controller.signal;
      setBusy(true);
      let done = 0;
      const notes = [];
      const failures = [];
      try {
        for (const entry of entries) {
          if (signal.aborted) break;
          entry.state = "working";
          setStatus(`Converting ${entry.file.name}…`);
          progressText.textContent = `${done} of ${entries.length} · ${entry.file.name}`;
          draw();
          try {
            const result = await config.convert(entry.file, { ...optionState }, { signal, uiWindow });
            const produced = Array.isArray(result) ? result : result?.files || [];
            if (result?.note) notes.push(result.note);
            if (!produced.length) throw new Error("The conversion produced no file.");
            for (const item of produced) {
              if (!item || !item.blob) continue;
              outputs.push({ name: BL.safeName(item.name, "converted"), blob: item.blob });
            }
            entry.state = "done";
            entry.message = "";
          } catch (error) {
            entry.state = "error";
            entry.message = error?.name === "AbortError" ? "Canceled" : error?.message || "Conversion failed.";
            if (error?.name !== "AbortError") {
              failures.push({ name: entry.file.name, message: entry.message });
              setStatus(`${entry.file.name}: ${entry.message}`, "error");
            }
          }
          done++;
          updateProgress({ done, total: entries.length, name: entry.file.name });
          draw();
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
        if (signal.aborted) {
          setStatus("Canceled. Nothing was saved.", "");
          outputs = [];
        } else if (!outputs.length) {
          const first = failures[0];
          setStatus(
            first ? `${first.name}: ${first.message}` : "Nothing could be converted. Check the file types and try again.",
            "error",
          );
        } else {
          const failed = entries.filter((entry) => entry.state === "error").length;
          const suffix = notes.filter(Boolean).join("").slice(0, 240);
          if (outputs.length === 1) {
            download(outputs[0].blob, outputs[0].name);
            setStatus(`Downloaded ${outputs[0].name}.${failed ? ` ${failed} file(s) failed.` : ""}${suffix}`, failed ? "error" : "ok");
          } else {
            showOutputs();
            setStatus(`Converted ${outputs.length} files.${failed ? ` ${failed} file(s) failed.` : ""} Save them to a folder or download one ZIP.${suffix}`, failed ? "error" : "ok");
          }
        }
      } finally {
        controller = null;
        progressBar.style.width = "100%";
        progress.hidden = true;
        setBusy(false);
      }
    };

    input.addEventListener("change", () => {
      if (input.files?.length) addFiles([...input.files]);
      input.value = "";
    });
    $("[data-pick]").addEventListener("click", () => input.click());
    $("[data-clear]").addEventListener("click", () => {
      if (busy) return;
      entries = [];
      outputs = [];
      outputsBox.hidden = true;
      setStatus("");
      draw();
    });
    convertButton.addEventListener("click", run);
    cancelButton.addEventListener("click", () => controller?.abort());
    $("[data-close]").addEventListener("click", close);
    drop.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        input.click();
      }
    });
    for (const type of ["dragenter", "dragover"]) {
      drop.addEventListener(type, (event) => {
        event.preventDefault();
        event.stopPropagation();
        drop.style.borderColor = "var(--fg)";
      });
    }
    drop.addEventListener("dragleave", () => { drop.style.borderColor = ""; });
    drop.addEventListener("drop", (event) => {
      event.preventDefault();
      event.stopPropagation();
      drop.style.borderColor = "";
      if (event.dataTransfer?.files?.length) addFiles([...event.dataTransfer.files]);
    });
    zipButton.addEventListener("click", async () => {
      if (!outputs.length) return;
      try {
        setStatus("Building the ZIP…");
        const used = new Set();
        const blob = await BL.makeZip(outputs.map((output) => ({ name: BL.uniqueName(output.name, used), blob: output.blob })));
        download(blob, `converted-${new Date().toISOString().slice(0, 10)}.zip`);
        setStatus(`Downloaded converted-${new Date().toISOString().slice(0, 10)}.zip with ${outputs.length} files.`, "ok");
      } catch (error) {
        setStatus(error.message || "The ZIP could not be built.", "error");
      }
    });
    folderButton.addEventListener("click", async () => {
      if (!outputs.length) return;
      try {
        setStatus("Choose a folder for the converted files.");
        const rootHandle = await uiWindow.showDirectoryPicker({ mode: "readwrite" });
        const used = new Set();
        const files = outputs.map((output) => ({ ...output, name: BL.uniqueName(output.name, used) }));
        let done = 0;
        const existing = async (name) => {
          try { await rootHandle.getFileHandle(name); return true; } catch (error) { if (error.name === "NotFoundError") return false; throw error; }
        };
        for (const output of files) {
          let name = output.name;
          if (await existing(name)) {
            const dot = name.lastIndexOf(".");
            const stem = dot > 0 ? name.slice(0, dot) : name;
            const extension = dot > 0 ? name.slice(dot) : "";
            let index = 2;
            while (await existing(`${stem} (${index})${extension}`)) index++;
            name = `${stem} (${index})${extension}`;
          }
          const handle = await rootHandle.getFileHandle(name, { create: true });
          const writable = await handle.createWritable();
          await writable.write(output.blob);
          await writable.close();
          done++;
          setStatus(`Saved ${done} of ${files.length} files…`);
        }
        setStatus(`Saved ${files.length} files to the chosen folder.`, "ok");
      } catch (error) {
        if (error.name === "AbortError") setStatus("Folder saving was canceled. The ZIP is still available.", "");
        else if (error.name === "NotAllowedError") setStatus("Folder permission was not granted. The ZIP is still available.", "");
        else setStatus(error.message || "The files could not be saved to that folder.", "error");
      }
    });
    const onKey = (event) => { if (event.key === "Escape") close(); };
    doc.addEventListener("keydown", onKey);
    draw();

    return () => {
      controller?.abort();
      doc.removeEventListener("keydown", onKey);
    };
  };

  BL.mountPanel({
    hostId: `bl-${config.slug}-host`,
    title: config.title,
    windowName: `bl_${config.slug}`,
    render,
  });
};
/* ---- event ---- */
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
const startTool = BL.startTool;
void (async () => {
  if (globalThis.__BL_TEST__) return;
  const found = await BL.readEvent(document, { selection: String(window.getSelection() || "") });
  let event = found.event;
  const candidates = found.candidates || (event ? [event] : []);
  if (!event) {
    event = await BL.eventFromChromeAi(String(document.body?.innerText || ""));
    if (!event) return BL.eventFailure(window, "no event data, and no on-device model in this browser");
  }
  if (candidates.length > 1) {
    const picked = await BL.chooseEvent(candidates);
    if (!picked) return;
    event = picked;
  }

  const text = BL.icsText(event);
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${(event.title || "event").replace(/[\\/:*?"<>|]/g, "-").slice(0, 80).trim() || "event"}.ics`;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);

  // A download has no preview, so the confirmation is a short toast.
  const when = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: event.allDay ? undefined : "short" });
  const toast = document.createElement("div");
  toast.textContent = `Saved ${event.title || "the event"} · ${when.format(event.start)}`;
  toast.style.cssText =
    "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;padding:10px 16px;background:#111;color:#fff;font:600 13px/1.3 system-ui,sans-serif;border-radius:999px;box-shadow:0 8px 30px rgba(0,0,0,.45);pointer-events:none;opacity:1;transition:opacity .4s";
  document.body.append(toast);
  setTimeout(() => { toast.style.opacity = "0"; }, 3200);
  setTimeout(() => toast.remove(), 3800);
})();
if (globalThis.__BL_TEST__) globalThis.__BL_TEST__.BL = BL;
})();
