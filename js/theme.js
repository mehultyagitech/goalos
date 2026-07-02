/**
 * theme.js — dark/light/system theme handling backed by user settings.
 */
import { getCurrentUser, load, update } from "./storage.js";

const media = window.matchMedia("(prefers-color-scheme: dark)");

/** Resolve a stored preference ("system"|"light"|"dark") to an applied theme. */
function resolve(pref) {
  if (pref === "dark") return "dark";
  if (pref === "light") return "light";
  return media.matches ? "dark" : "light";
}

/** @returns {string} the stored theme preference for the active user */
export function getThemePref() {
  try { return getCurrentUser() ? load().settings.theme : "system"; }
  catch { return "system"; }
}

/** Apply a resolved theme to the document root. @param {string} pref */
export function applyTheme(pref = getThemePref()) {
  document.documentElement.setAttribute("data-theme", resolve(pref));
}

/** Persist and apply a new preference. @param {string} pref */
export function setTheme(pref) {
  update((d) => { d.settings.theme = pref; });
  applyTheme(pref);
  document.dispatchEvent(new CustomEvent("theme:changed", { detail: pref }));
}

/** Cycle light → dark → system. @returns {string} the new preference */
export function cycleTheme() {
  const order = ["light", "dark", "system"];
  const next = order[(order.indexOf(getThemePref()) + 1) % order.length];
  setTheme(next);
  return next;
}

/** Keep "system" preference reactive to OS changes. */
media.addEventListener("change", () => { if (getThemePref() === "system") applyTheme("system"); });

/** Apply immediately on import to reduce flash. */
applyTheme();
