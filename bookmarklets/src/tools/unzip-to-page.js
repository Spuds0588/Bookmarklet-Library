/**
 * @name 📎 Unzip into this page
 * @category files
 * @description Unzip a ZIP and put its files straight into the page's file field or drop area, with no save-then-drag step.
 * @tags zip, unzip, attach, upload, drop, file input, form
 * @traits offline, self-contained, no-cors, private-safe
 * @added 2026-12-03
 * @featured false
 */
// @parts ui,zip,attach
const AT_HOST = "bl-unzip-to-page-host";
const AT_TITLE = "Unzip into this page";

const startAttach = () => BL.mountPanel({
  hostId: AT_HOST,
  title: AT_TITLE,
  windowName: "bl_unzip_to_page",
  render: (uiWindow, root, close) => {
    root.innerHTML = `<style>${CONVERTER_CSS}</style>
      <div class="bl-backdrop">
        <section class="bl-panel" role="dialog" aria-modal="true" aria-labelledby="${AT_HOST}-title">
          <header class="bl-head">
            <div><p class="bl-kicker">Bookmarklet</p><h2 id="${AT_HOST}-title">${BL.escapeHtml(AT_TITLE)}</h2></div>
            <button class="bl-close" type="button" data-close aria-label="Close">×</button>
          </header>
          <div class="bl-body">
            <div class="bl-drop" data-drop tabindex="0" role="button" aria-label="Drop a ZIP here">
              <span class="bl-drop-icon">＋</span>
              <strong>Drop a ZIP here</strong>
              <span>or choose one below.</span>
            </div>
            <div class="bl-actions">
              <button class="bl-btn" type="button" data-pick>Choose a ZIP</button>
            </div>
            <div class="bl-summary"><span data-count>No ZIP yet</span><span data-size></span></div>
            <ul class="bl-list" data-list></ul>
            <p class="bl-note">The files go to this page's own file field or drop area. Everything is read and attached on this device; nothing is uploaded by the tool.</p>
          </div>
          <footer class="bl-foot">
            <p class="bl-status" data-status aria-live="polite"></p>
            <div class="bl-foot-actions">
              <button class="bl-btn bl-btn-quiet" type="button" data-download disabled>Download ZIP instead</button>
              <button class="bl-btn bl-btn-primary" type="button" data-attach disabled>Attach to this page</button>
            </div>
          </footer>
          <span data-probe></span>
        </section>
      </div>`;

    const doc = uiWindow.document;
    const $ = (selector) => root.querySelector(selector);
    const list = $("[data-list]");
    const count = $("[data-count]");
    const size = $("[data-size]");
    const status = $("[data-status]");
    const attachButton = $("[data-attach]");
    const downloadButton = $("[data-download]");
    const backdrop = $(".bl-backdrop");
    let entries = [];
    let zipName = "";
    let stopPicking = null;

    const setStatus = (message, kind = "") => {
      status.textContent = message || "";
      status.dataset.kind = kind;
    };

    const draw = () => {
      list.innerHTML = "";
      if (!entries.length) {
        const empty = doc.createElement("li");
        empty.className = "bl-empty";
        empty.textContent = "The files inside the ZIP show up here.";
        list.append(empty);
      } else {
        for (const entry of entries) {
          const row = doc.createElement("li");
          const name = doc.createElement("span");
          name.className = "bl-name";
          name.textContent = entry.name;
          name.title = entry.path;
          const meta = doc.createElement("span");
          meta.className = "bl-meta";
          meta.textContent = BL.formatBytes(entry.size);
          row.append(name, meta);
          list.append(row);
        }
      }
      const totalBytes = entries.reduce((sum, entry) => sum + entry.size, 0);
      count.textContent = entries.length
        ? `${entries.length} ${entries.length === 1 ? "file" : "files"}`
        : "No ZIP yet";
      size.textContent = entries.length ? BL.formatBytes(totalBytes) : "";
      attachButton.disabled = !entries.length;
      downloadButton.disabled = !entries.length;
    };

    const load = async (file) => {
      setStatus(`Reading ${file.name}…`);
      try {
        const zip = await BL.unzip(file);
        const files = BL.zipFiles(zip);
        if (!files.length) {
          entries = [];
          draw();
          setStatus("That ZIP has no files in it, only folders or archive junk.", "error");
          return;
        }
        entries = files;
        zipName = file.name;
        draw();
        setStatus(`${files.length} ${files.length === 1 ? "file" : "files"} ready to attach.`, "ok");
      } catch (error) {
        entries = [];
        draw();
        // BL.unzip speaks about Office packages; this tool reads any ZIP.
        setStatus(String(error?.message || "The ZIP could not be read.").replace(/Office file/g, "ZIP"), "error");
      }
    };

    const finish = (message, kind = "ok") => {
      setStatus(message, kind);
      if (kind === "ok") setTimeout(close, 1200);
    };

    /**
     * No file field means the page builds its own drop area, and the only
     * honest way to find it is to ask: the panel steps aside, the element under
     * the pointer is outlined, and the click is taken before the page sees it.
     * The drop events bubble, so a deeply nested target still reaches a handler
     * that listens on an ancestor.
     */
    const startPick = (files) => {
      if (stopPicking) return;
      const hostEl = root.host;
      const hint = document.createElement("div");
      hint.textContent = "Click the file field or drop area · Esc to cancel";
      hint.style.cssText =
        "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;padding:10px 16px;background:#111;color:#fff;font:600 13px/1.3 system-ui,sans-serif;border-radius:999px;box-shadow:0 8px 30px rgba(0,0,0,.45);pointer-events:none";
      document.body.append(hint);
      const previous = { pointerEvents: hostEl?.style.pointerEvents || "", display: backdrop.style.display };
      if (hostEl) hostEl.style.pointerEvents = "none";
      backdrop.style.display = "none";
      let outlined = null;
      let outline = "";
      const stop = () => {
        if (!stopPicking) return;
        stopPicking = null;
        document.removeEventListener("click", onClick, true);
        document.removeEventListener("mouseover", onOver, true);
        document.removeEventListener("keydown", onKey, true);
        hint.remove();
        if (outlined) outlined.style.outline = outline;
        if (hostEl) hostEl.style.pointerEvents = previous.pointerEvents;
        backdrop.style.display = previous.display;
      };
      const onOver = (event) => {
        if (outlined === event.target) return;
        if (outlined) outlined.style.outline = outline;
        outlined = event.target;
        outline = outlined.style.outline;
        outlined.style.outline = "2px solid #2563eb";
      };
      const onClick = (event) => {
        event.preventDefault();
        event.stopPropagation();
        const target = event.target;
        stop();
        const dropped = BL.dropOn(target, files, window);
        finish(
          dropped
            ? `Dropped ${files.length} ${files.length === 1 ? "file" : "files"} on ${BL.labelOf(target)}.`
            : "This browser refused to build the drop.",
          dropped ? "ok" : "error",
        );
      };
      const onKey = (event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        stop();
        setStatus("Canceled. Nothing was attached.", "");
      };
      stopPicking = stop;
      document.addEventListener("click", onClick, true);
      document.addEventListener("mouseover", onOver, true);
      document.addEventListener("keydown", onKey, true);
      setStatus("Click the file field or drop area on the page.", "");
    };

    const attach = () => {
      if (!entries.length) return;
      const result = BL.attachFiles(entries, { doc: document, win: window });
      if (result.mode === "pick") {
        startPick(result.files);
        return;
      }
      if (!result.ok) {
        setStatus(result.reason || "The page did not take the files.", "error");
        return;
      }
      const short = result.accepted < result.total ? ` (${result.total - result.accepted} did not fit)` : "";
      finish(`Attached ${result.accepted} ${result.accepted === 1 ? "file" : "files"} to ${result.label}.${short}`);
    };

    const downloadAll = async () => {
      if (!entries.length) return;
      try {
        const blob = await BL.makeZip(entries.map((entry) => ({ name: entry.name, blob: entry.blob })));
        const url = uiWindow.URL.createObjectURL(blob);
        const link = doc.createElement("a");
        link.href = url;
        link.download = BL.safeName(zipName.replace(/\.zip$/i, ""), "unzipped") + ".zip";
        link.style.display = "none";
        doc.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => uiWindow.URL.revokeObjectURL(url), 30000);
        setStatus(`Downloaded ${BL.safeName(zipName.replace(/\.zip$/i, ""), "unzipped")}.zip.`, "ok");
      } catch (error) {
        setStatus(error?.message || "The ZIP could not be built.", "error");
      }
    };

    const input = doc.createElement("input");
    input.type = "file";
    input.accept = ".zip,application/zip";
    input.style.display = "none";
    root.append(input);
    input.addEventListener("change", () => {
      if (input.files?.length) load(input.files[0]);
      input.value = "";
    });

    $("[data-pick]").addEventListener("click", () => input.click());
    $("[data-close]").addEventListener("click", close);
    attachButton.addEventListener("click", attach);
    downloadButton.addEventListener("click", downloadAll);
    const drop = $("[data-drop]");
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
      if (event.dataTransfer?.files?.length) load(event.dataTransfer.files[0]);
    });
    const onKey = (event) => { if (event.key === "Escape" && !stopPicking) close(); };
    doc.addEventListener("keydown", onKey);
    draw();

    return () => {
      stopPicking?.();
      doc.removeEventListener("keydown", onKey);
    };
  },
});

if (!globalThis.__BL_TEST__) {
  try {
    startAttach();
  } catch (error) {
    alert(String(error?.message || "The Unzip panel could not open on this page."));
  }
}
