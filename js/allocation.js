/**
 * allocation.js — the allocation engine. Assets fund goals many-to-many;
 * total allocated from an asset can never exceed its value.
 */
import { load, update } from "./storage.js";
import { pageHead, emptyState, openModal, toast, statCard } from "./ui.js";
import { palette } from "./charts.js";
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
  const d = load(), cur = d.settings.currency;
  if (!d.assets.length || !d.goals.length) {
    mount.innerHTML = pageHead("Allocation", "Map your assets to your goals.");
    mount.append(emptyState({ icon: "fa-diagram-project", title: "Add assets and goals first",
      message: "You need at least one asset and one goal to start allocating.",
      action: U.el("a", { class: "btn primary", href: d.assets.length ? "goals.html" : "assets.html" }, d.assets.length ? "Add a goal" : "Add an asset") }));
    return;
  }
  const allocated = U.netWorth(d) - U.totalUnallocated(d);
  mount.innerHTML = pageHead("Allocation", "Assign each asset toward one or more goals. Money never moves.") + `
    <div class="grid cols-3" style="margin-bottom:18px">
      ${statCard({ label: "Total Assets", value: U.formatCurrency(U.netWorth(d), cur, true), icon: "fa-vault", tone: "primary" })}
      ${statCard({ label: "Allocated", value: U.formatCurrency(allocated, cur, true), icon: "fa-diagram-project", tone: "success" })}
      ${statCard({ label: "Unallocated", value: U.formatCurrency(U.totalUnallocated(d), cur, true), icon: "fa-circle-notch", tone: "warning" })}
    </div>
    <div class="grid cols-2" id="assetCards"></div>`;
  const box = mount.querySelector("#assetCards");
  d.assets.forEach((a) => box.append(assetCard(d, a, cur)));
}

/** Card summarizing one asset's allocations with a stacked bar. */
function assetCard(d, a, cur) {
  const pal = palette();
  const allocs = d.allocations.filter((x) => x.assetId === a.id);
  const remaining = U.remainingForAsset(d, a.id);
  const colorFor = (goalId) => pal[d.goals.findIndex((g) => g.id === goalId) % pal.length];
  const segs = allocs.map((x) => `<span style="width:${(x.amount / a.value) * 100}%;background:${colorFor(x.goalId)}"></span>`).join("")
    + (remaining > 0 ? `<span style="width:${(remaining / a.value) * 100}%;background:var(--surface-3)"></span>` : "");
  const legend = allocs.map((x) => {
    const g = d.goals.find((gg) => gg.id === x.goalId);
    return `<span class="lg"><span class="sw" style="background:${colorFor(x.goalId)}"></span>${U.escapeHtml(g ? g.name : "—")} · ${U.formatCurrency(x.amount, cur, true)}</span>`;
  }).join("") || `<span class="faint">Nothing allocated yet.</span>`;

  const card = U.el("div", { class: "card" });
  card.innerHTML = `
    <div class="row between"><div><div style="font-weight:750">${U.escapeHtml(a.name)}</div>
      <div class="muted" style="font-size:.82rem">${a.type} · ${U.formatCurrency(a.value, cur, true)}</div></div>
      <button class="btn sm primary" data-alloc><i class="fa-solid fa-sliders"></i> Allocate</button></div>
    <div class="alloc-bar" style="margin-top:14px">${segs}</div>
    <div class="alloc-legend">${legend}</div>
    <div class="row between" style="margin-top:12px;font-size:.85rem">
      <span class="muted">Unallocated</span>
      <span class="badge ${remaining > 0 ? "warning" : "success"}">${U.formatCurrency(remaining, cur, true)}</span></div>`;
  card.querySelector("[data-alloc]").onclick = () => openAllocator(a);
  return card;
}

/** Modal to edit how much of an asset funds each goal. */
function openAllocator(asset) {
  const d = load(), cur = d.settings.currency;
  const current = Object.fromEntries(d.allocations.filter((x) => x.assetId === asset.id).map((x) => [x.goalId, x.amount]));
  const form = U.el("div", {});
  form.innerHTML = `<div class="row between" style="margin-bottom:6px">
      <span class="muted">Asset value</span><b>${U.formatCurrency(asset.value, cur, true)}</b></div>
    <div class="row between" style="margin-bottom:14px">
      <span class="muted">Remaining</span><b id="remain" class="tabular">—</b></div>` +
    d.goals.map((g) => `
      <div class="field" style="margin-bottom:12px">
        <label class="row between"><span><i class="fa-solid ${g.icon || "fa-flag"}" style="color:${g.color}"></i> ${U.escapeHtml(g.name)}</span>
          <span class="faint" style="font-size:.78rem">${U.formatCurrency(U.allocatedForGoal(d, g.id), cur, true)} funded</span></label>
        <div class="input-group"><span class="prefix">${U.currencySymbol(cur)}</span>
          <input class="input alloc-in" type="number" min="0" step="any" inputmode="decimal" data-goal="${g.id}" value="${current[g.id] || 0}"></div>
      </div>`).join("");

  const remainEl = form.querySelector("#remain");
  const inputs = [...form.querySelectorAll(".alloc-in")];
  const recompute = () => {
    const total = inputs.reduce((s, i) => s + (+i.value || 0), 0);
    const rem = asset.value - total;
    remainEl.textContent = U.formatCurrency(rem, cur);
    remainEl.style.color = rem < 0 ? "var(--danger)" : rem === 0 ? "var(--success)" : "var(--text)";
    save.disabled = rem < 0;
  };
  const save = U.el("button", { class: "btn primary" }, "Save allocation");
  const cancel = U.el("button", { class: "btn ghost" }, "Cancel");
  inputs.forEach((i) => i.addEventListener("input", recompute));

  const modal = openModal({ title: `Allocate “${asset.name}”`, body: form, footer: [cancel, save] });
  recompute();
  cancel.onclick = modal.close;
  save.onclick = () => {
    const entries = inputs.map((i) => [i.dataset.goal, Math.max(0, +i.value || 0)]).filter(([, amt]) => amt > 0);
    const total = entries.reduce((s, [, amt]) => s + amt, 0);
    if (total > asset.value) { toast({ message: "Allocation exceeds asset value.", type: "error" }); return; }
    update((data) => {
      data.allocations = data.allocations.filter((x) => x.assetId !== asset.id);
      entries.forEach(([goalId, amount]) => data.allocations.push({ id: U.uid("al"), assetId: asset.id, goalId, amount }));
      return { type: "allocate", message: `Reallocated “${asset.name}” (${U.formatCurrency(total, cur, true)})` };
    });
    modal.close();
    toast({ message: "Allocation saved.", type: "success" });
  };
}
