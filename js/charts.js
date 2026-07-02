/**
 * charts.js — lazy Chart.js loader + themed chart factories.
 * Charts are only instantiated when their canvas scrolls into view.
 */

let chartLib = null;
const CDN = "https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js";
const registry = new Map(); // canvasId -> Chart instance

/** Lazily load Chart.js (once). @returns {Promise<any>} */
export function ensureChartJs() {
  if (window.Chart) return Promise.resolve(window.Chart);
  if (chartLib) return chartLib;
  chartLib = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = CDN; s.async = true;
    s.onload = () => resolve(window.Chart);
    s.onerror = () => reject(new Error("Chart.js failed to load (offline?)"));
    document.head.append(s);
  });
  return chartLib;
}

/** Read a CSS variable from :root. */
function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

/** Shared palette pulled from theme variables. */
export function palette() {
  return [cssVar("--primary"), cssVar("--info"), cssVar("--success"), cssVar("--warning"), cssVar("--danger"),
    "#a855f7", "#ec4899", "#14b8a6", "#f97316", "#64748b"];
}

/** Base options applying theme-aware colors and responsiveness. */
function baseOptions() {
  const grid = cssVar("--border");
  const text = cssVar("--text-muted");
  return {
    responsive: true, maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: text, usePointStyle: true, boxWidth: 8, padding: 14, font: { size: 12 } } },
      tooltip: { padding: 10, cornerRadius: 8, backgroundColor: cssVar("--surface"), titleColor: cssVar("--text"), bodyColor: text, borderColor: grid, borderWidth: 1 },
    },
    scales: undefined,
  };
}

function axisScales() {
  const grid = cssVar("--border");
  const text = cssVar("--text-faint");
  return {
    x: { grid: { color: grid, drawBorder: false }, ticks: { color: text } },
    y: { grid: { color: grid, drawBorder: false }, ticks: { color: text }, beginAtZero: true },
  };
}

/**
 * Create (or replace) a chart on a canvas once it is visible.
 * @param {string} canvasId @param {object} config Chart.js config
 * @returns {Promise<any>} the chart instance
 */
export async function lazyChart(canvasId, config) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;
  await new Promise((res) => {
    if (!("IntersectionObserver" in window)) return res();
    const io = new IntersectionObserver((entries, obs) => {
      if (entries.some((e) => e.isIntersecting)) { obs.disconnect(); res(); }
    }, { rootMargin: "120px" });
    io.observe(canvas);
  });
  const Chart = await ensureChartJs();
  if (registry.has(canvasId)) registry.get(canvasId).destroy();

  const merged = { ...config, options: deepMerge(defaultsFor(config.type), config.options || {}) };
  const chart = new Chart(canvas.getContext("2d"), merged);
  registry.set(canvasId, chart);
  return chart;
}

/** Provide sensible per-type default options. */
function defaultsFor(type) {
  const base = baseOptions();
  if (type === "doughnut" || type === "pie") {
    return { ...base, cutout: type === "doughnut" ? "68%" : 0 };
  }
  return { ...base, scales: axisScales() };
}

/** Shallow-ish recursive merge (arrays replaced). */
function deepMerge(a, b) {
  const out = { ...a };
  for (const k of Object.keys(b)) {
    out[k] = b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) ? deepMerge(a[k] || {}, b[k]) : b[k];
  }
  return out;
}

/** Destroy every live chart (used on theme change / navigation). */
export function destroyAll() { registry.forEach((c) => c.destroy()); registry.clear(); }
