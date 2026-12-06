/**
 * @name ☎️ Share Screen for Support
 * @category view
 * @description Open a view-only screen share with a short code, so someone can point at what to click without installing anything.
 * @tags support, screen share, remote help, peerjs, webrtc, family, no install, teach
 * @traits network, web-app, third-party, no-cors
 * @added 2026-12-06
 * @featured false
 */
(() => {
  const base = globalThis.__BL_SUPPORT_BASE__ || "https://spuds0588.github.io/Bookmarklet-Library/support/";
  // The page opens first-party, so its own PeerJS connection and the share
  // picker are not subject to this page's CSP or cookie rules.
  const popup = window.open(base, "bl-support", "popup=yes,width=1000,height=760,menubar=no,status=no,toolbar=no");
  if (popup && !popup.closed) {
    try {
      popup.focus();
    } catch {
      /* a popup that exists but refuses focus is still usable */
    }
    return;
  }

  // A blocked pop-up needs a way out that is not a prompt, because the address
  // is ours and the person has to be able to click it.
  const ID = "bl-support-host";
  document.getElementById(ID)?.remove();
  const host = document.createElement("div");
  host.id = ID;
  host.style.cssText = "position:fixed;inset:0;z-index:2147483647";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>
    :host{color-scheme:light dark;font:14px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
    *{box-sizing:border-box}
    .scrim{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(0,0,0,.5)}
    .card{width:min(420px,100%);background:#fff;color:#111;border:1px solid #111;padding:18px 20px 20px;box-shadow:0 20px 60px rgba(0,0,0,.35)}
    @media(prefers-color-scheme:dark){.card{background:#111;color:#f5f5f5;border-color:#f5f5f5}.scrim{background:rgba(0,0,0,.7)}}
    .kicker{margin:0 0 5px;font:10px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;opacity:.62}
    h2{margin:0 0 8px;font-size:17px;line-height:1.25;font-weight:600}
    p{margin:0 0 14px;font-size:12px;line-height:1.5;opacity:.72}
    a{display:block;text-align:center;padding:9px 12px;border:1px solid #111;background:#111;color:#fff;text-decoration:none;font-size:12px;font-weight:600}
    @media(prefers-color-scheme:dark){a{background:#f5f5f5;border-color:#f5f5f5;color:#111}}
    button{margin-top:8px;width:100%;padding:7px;border:1px solid #bbb;background:transparent;color:inherit;font:11px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;cursor:pointer}
  </style>
  <div class="scrim">
    <section class="card" role="dialog" aria-modal="true" aria-labelledby="bl-support-title">
      <p class="kicker">Pop-up blocked</p>
      <h2 id="bl-support-title">Open the support window</h2>
      <p>Your browser stopped the window from opening. The share only works from its own page.</p>
      <a href="${base}" target="_blank" rel="noopener">Open Share Screen for Support</a>
      <button type="button" data-close>Close</button>
    </section>
  </div>`;
  const close = () => {
    document.removeEventListener("keydown", onKey, true);
    host.remove();
  };
  const onKey = (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    close();
  };
  root.querySelector("[data-close]").addEventListener("click", close);
  root.querySelector(".scrim").addEventListener("click", (event) => {
    if (event.target === root.querySelector(".scrim")) close();
  });
  document.addEventListener("keydown", onKey, true);
  (document.body || document.documentElement).appendChild(host);
})();
