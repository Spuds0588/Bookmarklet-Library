import { addItem, makeItem, readShelf, removeItem, searchItems, writeShelf } from "./store.js";

const grid = document.getElementById("grid");
const empty = document.getElementById("empty");
const count = document.getElementById("count");
const toast = document.getElementById("toast");
const search = document.getElementById("search");

let items = readShelf(localStorage);
let query = "";

const say = (text, kind = "") => {
  toast.textContent = text;
  toast.dataset.kind = kind;
};

const when = (at) => {
  const date = new Date(at);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  return sameDay
    ? date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString([], { month: "short", day: "numeric" });
};

const copy = async (text, button) => {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.cssText = "position:fixed;left:-9999px;top:0";
    document.body.append(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch {}
    area.remove();
    if (!ok) {
      say("This browser refused the clipboard. Select the text on the card and copy it.", "error");
      return;
    }
  }
  const label = button.textContent;
  button.textContent = "Copied";
  setTimeout(() => { button.textContent = label; }, 1200);
};

const render = () => {
  const visible = searchItems(items, query);
  count.textContent = `${items.length} item${items.length === 1 ? "" : "s"}`;
  grid.textContent = "";
  empty.hidden = items.length > 0;
  if (items.length && !visible.length) {
    empty.hidden = false;
    empty.innerHTML = "<b>Nothing matches that search.</b>";
    return;
  }
  empty.innerHTML = "<b>The shelf is empty.</b> Select something on a page and click 🗂️ Clip Shelf, or use <b>Add from clipboard</b> here.";
  for (const item of visible) {
    const card = document.createElement("article");
    card.className = "card";
    const head = document.createElement("header");
    const title = document.createElement("h2");
    title.textContent = item.label;
    const meta = document.createElement("p");
    meta.className = "meta";
    let host = "";
    try { host = new URL(item.url).host; } catch {}
    meta.textContent = [host, when(item.at)].filter(Boolean).join(" · ");
    head.append(title, meta);
    const body = document.createElement("pre");
    body.textContent = item.text;
    const foot = document.createElement("footer");
    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.textContent = "Copy";
    copyButton.addEventListener("click", () => copy(item.text, copyButton));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => {
      items = removeItem(items, item.id);
      writeShelf(localStorage, items);
      render();
      say("Removed one item.");
    });
    foot.append(copyButton, remove);
    card.append(head, body, foot);
    grid.append(card);
  }
};

const keep = (item, message) => {
  const next = addItem(items, item);
  const added = next[0]?.text === item.text && next.length === items.length + 1;
  items = next;
  if (!writeShelf(localStorage, items)) {
    say("This browser refused to store the shelf (private mode or storage full).", "error");
    return;
  }
  render();
  say(message || (added ? "Added to the shelf." : "Moved the existing copy to the top."), "ok");
};

document.getElementById("from-clipboard").addEventListener("click", async () => {
  try {
    const text = await navigator.clipboard.readText();
    const item = makeItem({ text, label: document.title, url: location.href, at: Date.now() });
    if (!item) {
      say("The clipboard is empty.", "error");
      return;
    }
    keep(item, "Read the clipboard and added it.");
  } catch {
    say("The clipboard read was blocked. Select the text on a page and use the Clip Shelf bookmarklet instead.", "error");
  }
});

document.getElementById("clear").addEventListener("click", () => {
  if (!items.length) return;
  if (!confirm(`Remove all ${items.length} items from the shelf?`)) return;
  items = [];
  writeShelf(localStorage, items);
  render();
  say("Cleared the shelf.");
});

search.addEventListener("input", () => {
  query = search.value;
  render();
});
search.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    search.value = "";
    query = "";
    render();
  }
});

// The bookmarklet opens this page and posts the selection until it hears back.
window.addEventListener("message", (event) => {
  if (event.data?.type !== "shelf:add" || !event.source) return;
  const incoming = event.data.item || {};
  const item = makeItem({
    text: incoming.text,
    label: incoming.label || (() => { try { return new URL(incoming.url).host; } catch { return ""; } })(),
    url: incoming.url,
    at: Number(incoming.at) || Date.now(),
  });
  if (!item) return;
  keep(item, `Added from ${item.label}.`);
  try {
    event.source.postMessage({ type: "shelf:ok" }, event.origin === "null" ? "*" : event.origin);
  } catch {}
});

render();
