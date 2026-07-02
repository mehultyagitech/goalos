/**
 * utils.js — pure helpers: formatting, DOM, finance selectors.
 * No side effects, no DOM globals held. Safe to import anywhere.
 */

/** Generate a short unique id. @returns {string} */
export function uid(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
}

/** Currency symbol lookup. @param {string} code @returns {string} */
export function currencySymbol(code) {
  return { INR: "₹", USD: "$", EUR: "€", GBP: "£", SGD: "S$", AUD: "A$", JPY: "¥" }[code] || code + " ";
}

/**
 * Format a number as currency (compact for large amounts).
 * @param {number} amount @param {string} [code="INR"] @param {boolean} [compact=false]
 * @returns {string}
 */
export function formatCurrency(amount, code = "INR", compact = false) {
  const sym = currencySymbol(code);
  const n = Number(amount) || 0;
  if (compact && Math.abs(n) >= 1000) {
    const units = [[1e7, "Cr"], [1e5, "L"], [1e3, "K"]];
    if (code !== "INR") units.splice(0, 2, [1e9, "B"], [1e6, "M"]);
    for (const [div, suf] of units) {
      if (Math.abs(n) >= div) return `${sym}${(n / div).toFixed(2).replace(/\.?0+$/, "")}${suf}`;
    }
  }
  return sym + n.toLocaleString(undefined, { maximumFractionDigits: 0 });
}

/** @param {number} n @returns {string} percent string */
export function pct(n) { return `${Math.round((Number(n) || 0) * 100) / 100}%`; }

/** Clamp a number between min and max. */
export function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }

/** Sum an array by an optional accessor. */
export function sum(arr, get = (x) => x) { return arr.reduce((a, x) => a + (Number(get(x)) || 0), 0); }

/** Format an ISO date to a friendly label. @param {string} iso */
export function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d) ? "—" : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

/** Whole days from today until an ISO date (negative if past). */
export function daysUntil(iso) {
  if (!iso) return null;
  const ms = new Date(iso).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0);
  return Math.round(ms / 86400000);
}

/** Human relative time from a timestamp (ms). */
export function relativeTime(ts) {
  const s = Math.round((Date.now() - ts) / 1000);
  const steps = [[60, "s"], [60, "m"], [24, "h"], [7, "d"], [4.35, "w"], [12, "mo"]];
  let v = s, unit = "s";
  for (const [div, u] of steps) { if (v < div) break; v = Math.floor(v / div); unit = u; }
  return v <= 0 ? "just now" : `${v}${unit} ago`;
}

/** Debounce a function. @returns {Function} */
export function debounce(fn, ms = 250) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

/** Escape HTML special chars for safe interpolation. */
export function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

/** Deep clone via structuredClone with JSON fallback. */
export function clone(obj) {
  try { return structuredClone(obj); } catch { return JSON.parse(JSON.stringify(obj)); }
}

/**
 * Create an element from tag, attributes and children.
 * @param {string} tag @param {object} [attrs] @param {Array|string} [kids]
 * @returns {HTMLElement}
 */
export function el(tag, attrs = {}, kids = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "html") node.innerHTML = v;
    else if (k === "dataset") Object.assign(node.dataset, v);
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v);
  }
  for (const kid of [].concat(kids)) if (kid != null) node.append(kid.nodeType ? kid : document.createTextNode(kid));
  return node;
}

/**
 * Event delegation helper.
 * @param {Element} root @param {string} type @param {string} selector @param {Function} handler
 */
export function delegate(root, type, selector, handler) {
  root.addEventListener(type, (e) => {
    const t = e.target.closest(selector);
    if (t && root.contains(t)) handler(e, t);
  });
}

/* ---- Finance selectors (pure over the data object) ---- */

/** Total allocated from a given asset. */
export function allocatedForAsset(data, assetId) {
  return sum(data.allocations.filter((a) => a.assetId === assetId), (a) => a.amount);
}
/** Remaining unallocated value of an asset. */
export function remainingForAsset(data, assetId) {
  const asset = data.assets.find((a) => a.id === assetId);
  return asset ? asset.value - allocatedForAsset(data, assetId) : 0;
}
/** Total amount allocated toward a goal. */
export function allocatedForGoal(data, goalId) {
  return sum(data.allocations.filter((a) => a.goalId === goalId), (a) => a.amount);
}
/** Goal completion ratio (0..1). */
export function goalProgress(data, goalId) {
  const g = data.goals.find((x) => x.id === goalId);
  if (!g || !g.target) return 0;
  return clamp(allocatedForGoal(data, goalId) / g.target, 0, 1);
}
/** Net worth = sum of asset values. */
export function netWorth(data) { return sum(data.assets, (a) => a.value); }
/** Total unallocated across all assets. */
export function totalUnallocated(data) {
  return sum(data.assets, (a) => Math.max(0, a.value - allocatedForAsset(data, a.id)));
}
