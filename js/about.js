/**
 * about.js — static informational page rendered into the shell.
 */
import { pageHead } from "./ui.js";
import { SCHEMA_VERSION } from "./storage.js";

const FEATURES = [
  ["fa-bullseye", "Goal tracking", "Set targets, deadlines and priorities with live progress rings."],
  ["fa-wallet", "Asset register", "Track 12 asset types from savings to property and crypto."],
  ["fa-diagram-project", "Allocation engine", "Map assets to goals many-to-many — money never actually moves."],
  ["fa-chart-pie", "Rich reports", "Net-worth projection, distribution and completion timelines."],
  ["fa-shield-halved", "Private by design", "Everything lives in your browser. No servers, no tracking."],
  ["fa-bolt", "Offline & installable", "A PWA that works fully offline and installs to your device."],
];

/** @param {HTMLElement} view */
export default function init(view) {
  view.innerHTML = pageHead("About GoalOS", "A personal finance goal operating system.") + `
    <div class="card glass" style="margin-bottom:18px">
      <div class="row" style="gap:16px"><div class="logo" style="width:56px;height:56px;border-radius:16px;display:grid;place-items:center;background:linear-gradient(135deg,var(--primary),var(--info));color:#fff;font-size:1.5rem"><i class="fa-solid fa-compass-drafting"></i></div>
        <div><h2 style="margin:0">GoalOS <span class="badge primary">v${SCHEMA_VERSION}.0</span></h2>
          <p class="muted" style="margin:4px 0 0">Virtually allocate your money toward the life you want. No account moves — only clarity.</p></div></div>
    </div>
    <div class="grid cols-3">${FEATURES.map(([ic, t, dsc]) => `
      <div class="card hover"><div class="ico i-primary" style="width:46px;height:46px;border-radius:12px;display:grid;place-items:center;margin-bottom:10px"><i class="fa-solid ${ic}"></i></div>
        <h3 style="margin:0 0 6px">${t}</h3><p class="muted" style="margin:0;font-size:.9rem">${dsc}</p></div>`).join("")}</div>
    <div class="card" style="margin-top:18px"><div class="card-head"><h3>How it works</h3></div>
      <ol class="muted" style="margin:0;padding-left:20px;line-height:1.9">
        <li>Add your <a href="assets.html">assets</a> — what you already own.</li>
        <li>Define your <a href="goals.html">goals</a> — what you're saving toward.</li>
        <li>Use the <a href="allocation.html">allocation engine</a> to earmark assets for goals.</li>
        <li>Track everything on your <a href="dashboard.html">dashboard</a> and in <a href="reports.html">reports</a>.</li>
      </ol></div>`;
  return { refresh: () => init(view) };
}
