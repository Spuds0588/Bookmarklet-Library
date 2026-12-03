/**
 * The shelf's storage model, kept free of the DOM so it can be tested.
 *
 * Items are plain objects: { id, text, label, url, at }. Newest first, newest
 * first after a re-copy too, because the point of the shelf is the thing you
 * just used.
 */
export const LIMIT = 300;
export const MAX_TEXT = 20000;

export const normalizeText = (value) => String(value ?? "").replace(/\r\n?/g, "\n").replace(/[ \t]+$/gm, "").trim();

export const makeItem = ({ text, label = "", url = "", at = Date.now(), id } = {}) => {
  const clean = normalizeText(text).slice(0, MAX_TEXT);
  if (!clean) return null;
  return {
    id: id || `${at.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    text: clean,
    label: String(label || "").replace(/\s+/g, " ").trim().slice(0, 160) || "Untitled",
    url: String(url || "").slice(0, 2000),
    at: Number.isFinite(Number(at)) ? Number(at) : Date.now(),
  };
};

export const prune = (items, limit = LIMIT) =>
  [...items].sort((a, b) => b.at - a.at).slice(0, Math.max(1, limit));

// A copy of something already on the shelf is not a second card: it moves the
// existing one to the top, which is how people use a shelf.
export const addItem = (items, item, { limit = LIMIT } = {}) => {
  if (!item) return items;
  const rest = items.filter((entry) => entry.text !== item.text);
  return prune([item, ...rest], limit);
};

export const removeItem = (items, id) => items.filter((entry) => entry.id !== id);

export const searchItems = (items, query) => {
  const words = normalizeText(query).toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  return items.filter((entry) => {
    const haystack = `${entry.label}\n${entry.url}\n${entry.text}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
};

export const countItems = (items) => items.length;

export const readShelf = (storage) => {
  try {
    const raw = storage?.getItem("bl:shelf");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return prune(
      parsed
        .map((entry) => makeItem(entry))
        .filter(Boolean),
    );
  } catch {
    return [];
  }
};

export const writeShelf = (storage, items) => {
  try {
    storage?.setItem("bl:shelf", JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
};
