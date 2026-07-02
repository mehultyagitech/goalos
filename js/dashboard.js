/**
 * dashboard.js — overview: net worth, goal stats, charts, deadlines, activity.
 */
import { load } from "./storage.js";
import { statCard, pageHead, emptyState } from "./ui.js";
import { lazyChart, palette } from "./charts.js";
import * as U from "./utils.js";

/** @param {HTMLElement} view */
export default function init(view) {
  const render = () => draw(view);
  render();
  document.addEventListener("data:changed", render);
  return { refresh: render };
}

/** Compute headline metrics from the dataset. */
function metrics(d) {
  const completed = d.goals.filter((g) => U.goalProgress(d, g.id) >= 1).length;
  const upcoming = d.goals
    .filter((g) => { const dd = U.daysUntil(g.deadline); return dd != null && dd >= 0 && dd <= 365; })
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline));
  return {
    netWorth: U.netWorth(d),
    totalGoals: d.goals.length,
    completed,
    upcoming,
    monthly: U.sum(d.goals, (g) => g.monthly),
  };
}

/** Draw the whole dashboard. */
function draw(view) {
  const d = load();
  const cur = d.settings.currency;
  const m = metrics(d);

  view.innerHTML = pageHead(`Welcome back, ${d.user[0].toUpperCase() + d.user.slice(1)}`,
    "Here's how your money is working toward your goals.",
    `<a class="btn primary" href="goals.html"><i class="fa-solid fa-plus"></i> New goal</a>`) + `
    <div class="grid cols-4" style="margin-bottom:18px">
      ${statCard({ label: "Net Worth", value: U.formatCurrency(m.netWorth, cur, true), icon: "fa-sack-dollar", tone: "primary" })}
      ${statCard({ label: "Total Goals", value: m.totalGoals, icon: "fa-bullseye", tone: "success" })}
      ${statCard({ label: "Completed Goals", value: `${m.completed}/${m.totalGoals}`, icon: "fa-circle-check", tone: "warning" })}
      ${statCard({ label: "Monthly Contribution", value: U.formatCurrency(m.monthly, cur, true), icon: "fa-calendar-check", tone: "primary" })}
    </div>
    <div class="grid g-2-1" style="margin-bottom:18px">
      <div class="card"><div class="card-head"><h3>Goal Progress</h3><span class="spacer"></span>
        <span class="badge primary">${m.totalGoals} goals</span></div>
        <div class="chart-box tall"><canvas id="goalChart" aria-label="Goal progress chart"></canvas></div></div>
      <div class="card"><div class="card-head"><h3>Asset Allocation</h3></div>
        <div class="chart-box tall"><canvas id="assetChart" aria-label="Asset allocation chart"></canvas></div></div>
    </div>
    <div class="grid g-1-2">
      <div class="card" id="deadlines"><div class="card-head"><h3>Upcoming Deadlines</h3></div></div>
      <div class="card" id="activity"><div class="card-head"><h3>Recent Activity</h3></div></div>
    </div>`;

  renderDeadlines(view.querySelector("#deadlines"), d, m.upcoming, cur);
  renderActivity(view.querySelector("#activity"), d);
  drawCharts(d, cur);
}

/** Upcoming deadline list. */
function renderDeadlines(box, d, upcoming, cur) {
  if (!upcoming.length) { box.append(emptyState({ icon: "fa-calendar", title: "No near-term deadlines", message: "Goals due within a year appear here." })); return; }
  const rows = upcoming.slice(0, 5).map((g) => {
    const days = U.daysUntil(g.deadline);
    const tone = days < 30 ? "danger" : days < 90 ? "warning" : "primary";
    const prog = Math.round(U.goalProgress(d, g.id) * 100);
    return `<div class="row between" style="padding:10px 0;border-top:1px solid var(--border)">
      <div class="row"><div class="ico i-${tone}" style="width:36px;height:36px;border-radius:10px;display:grid;place-items:center">
        <i class="fa-solid ${g.icon || "fa-flag"}"></i></div>
        <div><div style="font-weight:650">${U.escapeHtml(g.name)}</div>
        <div class="muted" style="font-size:.8rem">${U.formatDate(g.deadline)} · ${prog}% funded</div></div></div>
      <span class="badge ${tone}">${days}d</span></div>`;
  }).join("");
  box.insertAdjacentHTML("beforeend", rows);
}

/** Recent activity feed. */
function renderActivity(box, d) {
  if (!d.activity.length) { box.append(emptyState({ icon: "fa-clock-rotate-left", title: "No activity yet" })); return; }
  const ICONS = { create: "fa-plus", update: "fa-pen", delete: "fa-trash", allocate: "fa-diagram-project", seed: "fa-wand-magic-sparkles", import: "fa-file-import", reset: "fa-rotate" };
  const rows = d.activity.slice(0, 8).map((a) => `
    <div class="row" style="padding:10px 0;border-top:1px solid var(--border)">
      <div class="ico i-primary" style="width:34px;height:34px;border-radius:10px;display:grid;place-items:center">
        <i class="fa-solid ${ICONS[a.type] || "fa-circle-info"}"></i></div>
      <div style="flex:1"><div style="font-size:.9rem">${U.escapeHtml(a.message)}</div>
        <div class="faint" style="font-size:.76rem">${U.relativeTime(a.ts)}</div></div></div>`).join("");
  box.insertAdjacentHTML("beforeend", rows);
}

/** Doughnut charts for goals & assets. */
function drawCharts(d, cur) {
  const pal = palette();
  if (d.goals.length) {
    lazyChart("goalChart", {
      type: "doughnut",
      data: {
        labels: d.goals.map((g) => g.name),
        datasets: [{ data: d.goals.map((g) => Math.round(U.goalProgress(d, g.id) * 100)),
          backgroundColor: d.goals.map((g, i) => g.color || pal[i % pal.length]), borderWidth: 0 }],
      },
      options: { plugins: { tooltip: { callbacks: { label: (c) => ` ${c.label}: ${c.parsed}% funded` } } } },
    });
  }
  if (d.assets.length) {
    lazyChart("assetChart", {
      type: "doughnut",
      data: {
        labels: d.assets.map((a) => a.name),
        datasets: [{ data: d.assets.map((a) => a.value), backgroundColor: d.assets.map((a, i) => pal[i % pal.length]), borderWidth: 0 }],
      },
      options: { plugins: { tooltip: { callbacks: { label: (c) => ` ${c.label}: ${U.formatCurrency(c.parsed, cur, true)}` } } } },
    });
  }
}
