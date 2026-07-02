/**
 * app.js — application bootstrap. Guards auth, renders the shell,
 * wires global chrome (theme, menu, search, shortcuts) and dispatches
 * to the page controller matching document.body.dataset.page.
 */
import { getCurrentUser, logout } from "./storage.js";
import { renderShell, toast } from "./ui.js";
import { applyTheme, cycleTheme } from "./theme.js";
import { destroyAll } from "./charts.js";
import { debounce } from "./utils.js";
import * as cloud from "./cloud.js";

/** Lazy page-controller registry. */
const PAGES = {
  dashboard: () => import("./dashboard.js"),
  goals: () => import("./goals.js"),
  assets: () => import("./assets.js"),
  allocation: () => import("./allocation.js"),
  reports: () => import("./reports.js"),
  settings: () => import("./settings.js"),
  about: () => import("./about.js"),
};

let controller = null;

/** Redirect helper to the login screen. */
function toLogin() { location.replace("index.html"); }

/** Wire the shared header/sidebar controls. */
function wireChrome() {
  document.getElementById("themeToggle")?.addEventListener("click", () => {
    const pref = cycleTheme();
    toast({ message: `Theme: ${pref}`, type: "info", timeout: 1400 });
  });
  const body = document.body;
  const toggle = document.getElementById("menuToggle");
  const scrim = document.getElementById("scrim");
  toggle?.addEventListener("click", () => body.classList.toggle("nav-open"));
  scrim?.addEventListener("click", () => body.classList.remove("nav-open"));
  document.querySelectorAll(".app-sidebar .nav-item").forEach((a) =>
    a.addEventListener("click", () => body.classList.remove("nav-open")));

  document.getElementById("logoutBtn")?.addEventListener("click", () => { logout(); toLogin(); });

  const search = document.getElementById("globalSearch");
  if (search) {
    search.addEventListener("input", debounce((e) => controller?.onSearch?.(e.target.value.trim()), 220));
  }
}

/** Global keyboard shortcuts. */
function wireShortcuts() {
  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    if (e.key === "/" && !typing) { e.preventDefault(); document.getElementById("globalSearch")?.focus(); return; }
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === "t") { cycleTheme(); }
    else if (key === "n") { controller?.onNew?.(); }
    else if (key === "?") { showShortcuts(); }
    else if (key === "g") { window._goPrefix = true; setTimeout(() => (window._goPrefix = false), 800); }
    else if (window._goPrefix) {
      const map = { d: "dashboard", o: "goals", a: "assets", l: "allocation", r: "reports", s: "settings" };
      if (map[key]) location.href = `${map[key]}.html`;
    }
  });
}

/** Modal listing keyboard shortcuts. */
async function showShortcuts() {
  const { openModal } = await import("./ui.js");
  openModal({
    title: "Keyboard shortcuts", size: "sm",
    body: `<ul style="list-style:none;padding:0;margin:0;display:grid;gap:10px">
      <li class="row between"><span>Focus search</span><kbd>/</kbd></li>
      <li class="row between"><span>New item</span><kbd>n</kbd></li>
      <li class="row between"><span>Toggle theme</span><kbd>t</kbd></li>
      <li class="row between"><span>Go to… Dashboard</span><kbd>g d</kbd></li>
      <li class="row between"><span>Go to… Goals</span><kbd>g o</kbd></li>
      <li class="row between"><span>Go to… Assets</span><kbd>g a</kbd></li>
      <li class="row between"><span>This help</span><kbd>?</kbd></li></ul>`,
  });
}

/** Re-render charts when the theme flips so colors stay in sync. */
function wireThemeSync() {
  document.addEventListener("theme:changed", () => { destroyAll(); controller?.refresh?.(); });
}

/**
 * Wire optional Supabase auto-sync: debounced push on change, plus a
 * background pull that adopts cloud data only when it is strictly newer.
 */
function wireCloudSync() {
  if (!cloud.getConfig().auto || !cloud.isConfigured()) return;
  let suppress = false;
  const pushSoon = debounce(() => {
    if (suppress) return;
    cloud.push().catch((e) => console.warn("Cloud push failed:", e.message));
  }, 1500);
  document.addEventListener("data:changed", pushSoon);

  cloud.fetchRemote().then((remote) => {
    if (!remote || remote.updated_at <= cloud.localStamp()) return;
    suppress = true;
    cloud.applyRemote(remote);
    controller?.refresh?.();
    toast({ message: "Synced latest data from the cloud.", type: "success", timeout: 1800 });
    setTimeout(() => (suppress = false), 2500);
  }).catch((e) => console.warn("Cloud pull failed:", e.message));
}

/** Boot the current page. */
async function boot() {
  if (!getCurrentUser()) return toLogin();
  applyTheme();
  const page = document.body.dataset.page;
  const view = renderShell(page);
  wireChrome();
  wireShortcuts();
  wireThemeSync();
  try {
    const mod = await PAGES[page]?.();
    controller = mod?.default ? mod.default(view) : null;
    wireCloudSync();
  } catch (err) {
    console.error(err);
    view.innerHTML = `<div class="card"><div class="state"><div class="ico"><i class="fa-solid fa-bug"></i></div>
      <h3>Failed to load page</h3><p class="muted">${err.message}</p></div></div>`;
  }
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
