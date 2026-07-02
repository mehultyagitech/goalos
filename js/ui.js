/**
 * ui.js — presentational toolkit: toasts, modals, confirm, skeletons,
 * empty/error states, progress rings, and the app shell (header/sidebar/footer).
 * Pure presentation; imports no business modules except user info for the shell.
 */
import { el, escapeHtml } from "./utils.js";
import { activeUser, USERS } from "./storage.js";

/* ---------------- Toasts ---------------- */
let toastWrap;
function toastRoot() {
  if (!toastWrap) { toastWrap = el("div", { class: "toast-wrap", role: "status", "aria-live": "polite" }); document.body.append(toastWrap); }
  return toastWrap;
}
const TOAST_ICON = { success: "fa-circle-check", error: "fa-circle-exclamation", warning: "fa-triangle-exclamation", info: "fa-circle-info" };

/**
 * Show a toast. @param {object} o {title, message, type, timeout, actionLabel, onAction}
 * @returns {Function} dismiss fn
 */
export function toast({ title, message = "", type = "info", timeout = 3800, actionLabel, onAction }) {
  const node = el("div", { class: `toast ${type}` });
  node.innerHTML = `<i class="fa-solid ${TOAST_ICON[type] || TOAST_ICON.info} ti"></i>
    <div class="tx">${title ? `<b>${escapeHtml(title)}</b>` : ""}${escapeHtml(message)}
    ${actionLabel ? `<button class="undo" type="button">${escapeHtml(actionLabel)}</button>` : ""}</div>
    <button class="close" aria-label="Dismiss"><i class="fa-solid fa-xmark"></i></button>`;
  const dismiss = () => { node.style.animation = "fadeIn 160ms reverse"; setTimeout(() => node.remove(), 150); };
  node.querySelector(".close").onclick = dismiss;
  if (actionLabel) node.querySelector(".undo").onclick = () => { onAction?.(); dismiss(); };
  toastRoot().append(node);
  if (timeout) setTimeout(dismiss, timeout);
  return dismiss;
}

/* ---------------- Modal ---------------- */
/**
 * Open a modal. @param {object} o {title, body(HTMLElement|string), footer, size, onClose}
 * @returns {{root:HTMLElement, close:Function}}
 */
export function openModal({ title, body, footer, size = "", onClose }) {
  const scrim = el("div", { class: "modal-scrim" });
  const modal = el("div", { class: `modal ${size}`, role: "dialog", "aria-modal": "true", "aria-label": title || "Dialog" });
  const head = el("div", { class: "modal-head", html: `<h3>${escapeHtml(title || "")}</h3><span class="spacer"></span>` });
  const closeBtn = el("button", { class: "btn ghost icon", "aria-label": "Close", html: `<i class="fa-solid fa-xmark"></i>` });
  head.append(closeBtn);
  const bodyEl = el("div", { class: "modal-body" });
  if (typeof body === "string") bodyEl.innerHTML = body; else if (body) bodyEl.append(body);
  modal.append(head, bodyEl);
  if (footer) { const f = el("div", { class: "modal-foot" }); [].concat(footer).forEach((b) => f.append(b)); modal.append(f); }
  scrim.append(modal);
  const close = () => { scrim.remove(); document.removeEventListener("keydown", onKey); onClose?.(); };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  scrim.addEventListener("mousedown", (e) => { if (e.target === scrim) close(); });
  closeBtn.onclick = close;
  document.addEventListener("keydown", onKey);
  document.body.append(scrim);
  setTimeout(() => modal.querySelector("input,select,textarea,button")?.focus(), 40);
  return { root: modal, body: bodyEl, close };
}

/** Confirmation dialog. @returns {Promise<boolean>} */
export function confirmDialog({ title = "Are you sure?", message = "", confirmLabel = "Confirm", danger = false }) {
  return new Promise((resolve) => {
    let result = false; // settled once, read by onClose so we resolve exactly once
    const cancel = el("button", { class: "btn ghost" }, "Cancel");
    const ok = el("button", { class: `btn ${danger ? "danger" : "primary"}` }, confirmLabel);
    const m = openModal({ title, size: "sm", body: `<p class="muted" style="margin:0">${escapeHtml(message)}</p>`, footer: [cancel, ok], onClose: () => resolve(result) });
    cancel.onclick = () => m.close();
    ok.onclick = () => { result = true; m.close(); };
  });
}

/* ---------------- States & primitives ---------------- */
/** Empty-state block. */
export function emptyState({ icon = "fa-inbox", title = "Nothing here yet", message = "", action } = {}) {
  const wrap = el("div", { class: "state" });
  wrap.innerHTML = `<div class="ico"><i class="fa-solid ${icon}"></i></div><h3>${escapeHtml(title)}</h3><p class="muted">${escapeHtml(message)}</p>`;
  if (action) wrap.append(action);
  return wrap;
}
/** Error-state block. */
export function errorState(message = "Something went wrong.") {
  return emptyState({ icon: "fa-plug-circle-exclamation", title: "Error", message });
}
/** Skeleton lines placeholder. @param {number} n */
export function skeleton(n = 3) {
  const w = el("div", {});
  for (let i = 0; i < n; i++) w.append(el("div", { class: "skeleton line", style: `width:${70 + (i % 3) * 10}%` }));
  return w;
}

/**
 * SVG progress ring. @param {number} ratio 0..1 @param {string} color
 * @returns {HTMLElement}
 */
export function progressRing(ratio, color = "var(--primary)", size = 84) {
  const r = 38, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, ratio)));
  const wrap = el("div", { class: "progress-ring", style: `--sz:${size}px;--accent:${color}` });
  wrap.innerHTML = `<svg viewBox="0 0 96 96" width="${size}" height="${size}">
    <circle class="track" cx="48" cy="48" r="${r}"></circle>
    <circle class="val" cx="48" cy="48" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${off}"></circle>
    </svg><div class="pct">${Math.round(ratio * 100)}%</div>`;
  return wrap;
}

/**
 * Stat card HTML string. @param {object} o {label,value,icon,tone,delta,deltaDir}
 * @returns {string}
 */
export function statCard({ label, value, icon = "fa-circle", tone = "primary", delta, deltaDir = "up" }) {
  return `<div class="card hover stat">
    <div class="stat-top"><div class="ico i-${tone}"><i class="fa-solid ${icon}"></i></div>
      <div class="label">${escapeHtml(label)}</div></div>
    <div class="value tabular">${escapeHtml(value)}</div>
    ${delta ? `<div class="delta ${deltaDir}"><i class="fa-solid fa-arrow-trend-${deltaDir}"></i>${escapeHtml(delta)}</div>` : ""}
  </div>`;
}

/** Page heading block. @returns {string} */
export function pageHead(title, sub = "", actionHtml = "") {
  return `<div class="page-head row between wrap"><div><h1>${escapeHtml(title)}</h1>
    ${sub ? `<p class="sub">${escapeHtml(sub)}</p>` : ""}</div><div class="row">${actionHtml}</div></div>`;
}

/* ---------------- App shell ---------------- */
const NAV = [
  { href: "dashboard.html", icon: "fa-gauge-high", label: "Dashboard", key: "dashboard" },
  { href: "goals.html", icon: "fa-bullseye", label: "Goals", key: "goals" },
  { href: "assets.html", icon: "fa-wallet", label: "Assets", key: "assets" },
  { href: "allocation.html", icon: "fa-diagram-project", label: "Allocation", key: "allocation" },
  { href: "reports.html", icon: "fa-chart-pie", label: "Reports", key: "reports" },
  { href: "settings.html", icon: "fa-gear", label: "Settings", key: "settings" },
  { href: "about.html", icon: "fa-circle-info", label: "About", key: "about" },
];

/** Initials for an avatar. */
const initials = (name) => name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

/**
 * Render the persistent shell into #app and return the main view element.
 * @param {string} active current page key @returns {HTMLElement} #view
 */
export function renderShell(active) {
  const user = activeUser() || USERS[0];
  const app = document.getElementById("app");
  app.classList.add("app-shell");
  app.removeAttribute("aria-busy");
  const page = NAV.find((n) => n.key === active) || NAV[0];

  const nav = NAV.map((n) => `<a class="nav-item ${n.key === active ? "active" : ""}" href="${n.href}">
      <i class="fa-solid ${n.icon}"></i><span>${n.label}</span></a>`).join("");

  app.innerHTML = `
    <aside class="app-sidebar" aria-label="Primary">
      <div class="brand"><div class="logo"><i class="fa-solid fa-compass-drafting"></i></div>
        <div class="name">Goal<span>OS</span></div></div>
      <div class="nav-label">Menu</div>
      ${nav}
      <div class="sidebar-user">
        <div class="avatar">${initials(user.name)}</div>
        <div class="meta"><div class="nm">${user.name}</div><div class="rl">${user.role}</div></div>
        <button class="btn ghost icon" id="logoutBtn" title="Switch user" aria-label="Switch user"><i class="fa-solid fa-right-from-bracket"></i></button>
      </div>
    </aside>
    <header class="app-header">
      <button class="btn ghost icon menu-toggle" id="menuToggle" aria-label="Menu"><i class="fa-solid fa-bars"></i></button>
      <div><div class="page-title">${page.label}</div><div class="breadcrumb">GoalOS · ${page.label}</div></div>
      <span class="spacer"></span>
      <label class="search hide-sm"><i class="fa-solid fa-magnifying-glass"></i>
        <input type="search" id="globalSearch" placeholder="Search…" aria-label="Search" autocomplete="off"><kbd>/</kbd></label>
      <button class="btn ghost icon" id="themeToggle" title="Toggle theme" aria-label="Toggle theme"><i class="fa-solid fa-circle-half-stroke"></i></button>
    </header>
    <main class="app-main" id="view" tabindex="-1"></main>
    <footer class="app-footer">
      <span>© ${new Date().getFullYear()} GoalOS</span><span class="faint">· Virtual allocation only — money never moves.</span>
      <span class="spacer"></span>
      <a href="about.html">About</a><a href="settings.html">Settings</a>
    </footer>
    <div class="scrim" id="scrim"></div>`;
  return document.getElementById("view");
}
