/**
 * reports.js — analytics dashboard built on Chart.js: net-worth projection,
 * goal progress, asset distribution, monthly savings and completion timeline.
 */
import { load } from "./storage.js";
import { pageHead, emptyState } from "./ui.js";
import { lazyChart, palette } from "./charts.js";
import * as U from "./utils.js";

let mount;

/** @param {HTMLElement} view */
export default function init(view) {
  mount = view;
  render();
  document.addEventListener("data:changed", render);
  return { refresh: render };
}

function render() {
  const d = load();
  if (!d.assets.length && !d.goals.length) {
    mount.innerHTML = pageHead("Reports");
    mount.append(emptyState({ icon: "fa-chart-pie", title: "No data to chart yet", message: "Add goals and assets to unlock reports." }));
    return;
  }
  mount.innerHTML = pageHead("Reports", "Visual insight into your net worth and goals.") + `
    <div class="grid cols-2" style="margin-bottom:18px">
      <div class="card"><div class="card-head"><h3>Net Worth Projection</h3><span class="spacer"></span>
        <span class="badge primary">12 months</span></div>
        <div class="chart-box"><canvas id="netChart"></canvas></div></div>
      <div class="card"><div class="card-head"><h3>Asset Distribution</h3></div>
        <div class="chart-box"><canvas id="distChart"></canvas></div></div>
    </div>
    <div class="grid cols-2" style="margin-bottom:18px">
      <div class="card"><div class="card-head"><h3>Goal Progress</h3></div>
        <div class="chart-box"><canvas id="progChart"></canvas></div></div>
      <div class="card"><div class="card-head"><h3>Monthly Savings by Goal</h3></div>
        <div class="chart-box"><canvas id="monthlyChart"></canvas></div></div>
    </div>
    <div class="card"><div class="card-head"><h3>Goal Completion Timeline</h3><span class="spacer"></span>
      <span class="muted" style="font-size:.85rem">Bubble size = target amount</span></div>
      <div class="chart-box tall"><canvas id="timelineChart"></canvas></div></div>`;
  drawAll(d);
}

function drawAll(d) {
  const cur = d.settings.currency, pal = palette();
  const money = (v) => U.formatCurrency(v, cur, true);

  // Net-worth projection using per-asset expected returns (monthly compounding).
  const months = Array.from({ length: 13 }, (_, i) => i);
  const projected = months.map((mn) => U.sum(d.assets, (a) => a.value * Math.pow(1 + (a.expectedReturn || 0) / 100 / 12, mn)));
  lazyChart("netChart", {
    type: "line",
    data: { labels: months.map((m) => (m === 0 ? "Now" : `+${m}m`)),
      datasets: [{ label: "Net worth", data: projected, borderColor: pal[0], backgroundColor: pal[0] + "22", fill: true, tension: 0.35, pointRadius: 2 }] },
    options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => " " + money(c.parsed.y) } } },
      scales: { y: { ticks: { callback: (v) => money(v) } } } },
  });

  // Asset distribution by type.
  const byType = {};
  d.assets.forEach((a) => (byType[a.type] = (byType[a.type] || 0) + a.value));
  lazyChart("distChart", {
    type: "doughnut",
    data: { labels: Object.keys(byType),
      datasets: [{ data: Object.values(byType), backgroundColor: Object.keys(byType).map((_, i) => pal[i % pal.length]), borderWidth: 0 }] },
    options: { plugins: { tooltip: { callbacks: { label: (c) => ` ${c.label}: ${money(c.parsed)}` } } } },
  });

  // Goal progress: funded vs remaining (stacked horizontal bars).
  lazyChart("progChart", {
    type: "bar",
    data: { labels: d.goals.map((g) => g.name),
      datasets: [
        { label: "Funded", data: d.goals.map((g) => U.allocatedForGoal(d, g.id)), backgroundColor: pal[2], borderRadius: 6 },
        { label: "Remaining", data: d.goals.map((g) => Math.max(0, g.target - U.allocatedForGoal(d, g.id))), backgroundColor: "var(--surface-3)", borderRadius: 6 },
      ] },
    options: { indexAxis: "y", scales: { x: { stacked: true, ticks: { callback: (v) => money(v) } }, y: { stacked: true } },
      plugins: { tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${money(c.parsed.x)}` } } } },
  });

  // Monthly savings per goal.
  lazyChart("monthlyChart", {
    type: "bar",
    data: { labels: d.goals.map((g) => g.name),
      datasets: [{ label: "Monthly", data: d.goals.map((g) => g.monthly || 0), backgroundColor: d.goals.map((g, i) => g.color || pal[i % pal.length]), borderRadius: 6 }] },
    options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => " " + money(c.parsed.y) } } },
      scales: { y: { ticks: { callback: (v) => money(v) } } } },
  });

  // Completion timeline: x = months to deadline, y = % funded, r = target.
  const maxTarget = Math.max(1, ...d.goals.map((g) => g.target));
  const points = d.goals.filter((g) => g.deadline).map((g, i) => ({
    x: Math.round((U.daysUntil(g.deadline) || 0) / 30),
    y: Math.round(U.goalProgress(d, g.id) * 100),
    r: 8 + (g.target / maxTarget) * 26, name: g.name, color: g.color || pal[i % pal.length],
  }));
  lazyChart("timelineChart", {
    type: "bubble",
    data: { datasets: points.map((p) => ({ label: p.name, data: [p], backgroundColor: p.color + "cc", borderColor: p.color })) },
    options: {
      plugins: { legend: { display: true }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${c.raw.y}% · ${c.raw.x}m left` } } },
      scales: { x: { title: { display: true, text: "Months until deadline" }, ticks: { callback: (v) => v + "m" } },
        y: { title: { display: true, text: "% funded" }, min: 0, max: 100 } },
    },
  });
}
