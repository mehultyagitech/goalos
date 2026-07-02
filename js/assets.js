/**
 * assets.js — Assets CRUD in a responsive, sortable table with search,
 * type filter, create/edit modal and undo-able delete.
 */
import { load, update } from "./storage.js";
import { pageHead, emptyState, openModal, confirmDialog, toast, statCard } from "./ui.js";
import * as U from "./utils.js";

const TYPES = ["Savings Account", "Cash", "FD", "RD", "Mutual Fund", "Stocks", "Gold", "PPF", "EPF", "NPS", "Crypto", "Property"];
const TYPE_ICON = { "Savings Account": "fa-building-columns", Cash: "fa-money-bill", FD: "fa-lock", RD: "fa-repeat", "Mutual Fund": "fa-chart-line", Stocks: "fa-arrow-trend-up", Gold: "fa-coins", PPF: "fa-landmark", EPF: "fa-briefcase", NPS: "fa-umbrella", Crypto: "fa-bitcoin-sign", Property: "fa-building" };

const state = { q: "", sort: "value", dir: -1, filter: "all" };
let mount;

/** @param {HTMLElement} view */
export default function init(view) {
  mount = view;
  render();
  document.addEventListener("data:changed", render);
  return { onSearch: (q) => { state.q = q.toLowerCase(); renderTable(); }, onNew: () => openForm(), refresh: render };
}

function render() {
  const d = load();
  const cur = d.settings.currency;
  const types = ["all", ...new Set(d.assets.map((a) => a.type))];
  mount.innerHTML = pageHead("Assets", "Everything you own, tracked in one place.",
    `<button class="btn primary" id="addAsset"><i class="fa-solid fa-plus"></i> New asset</button>`) + `
    <div class="grid cols-3" style="margin-bottom:16px">
      ${statCard({ label: "Total Value", value: U.formatCurrency(U.netWorth(d), cur, true), icon: "fa-vault", tone: "primary" })}
      ${statCard({ label: "Allocated", value: U.formatCurrency(U.netWorth(d) - U.totalUnallocated(d), cur, true), icon: "fa-diagram-project", tone: "success" })}
      ${statCard({ label: "Unallocated", value: U.formatCurrency(U.totalUnallocated(d), cur, true), icon: "fa-circle-notch", tone: "warning" })}
    </div>
    <div class="card" style="margin-bottom:16px"><div class="row wrap" id="typeFilters">
      ${types.map((t) => `<button class="chip ${state.filter === t ? "active" : ""}" data-t="${t}">${t === "all" ? "All types" : t}</button>`).join("")}
    </div></div>
    <div id="assetTable"></div>`;
  mount.querySelector("#addAsset").onclick = () => openForm();
  U.delegate(mount.querySelector("#typeFilters"), "click", ".chip", (_e, t) => { state.filter = t.dataset.t; render(); });
  renderTable();
}

function visible(d) {
  let list = d.assets.filter((a) => (a.name + " " + a.type + " " + (a.institution || "")).toLowerCase().includes(state.q));
  if (state.filter !== "all") list = list.filter((a) => a.type === state.filter);
  const val = (a) => ({ name: a.name.toLowerCase(), type: a.type, value: a.value, expectedReturn: a.expectedReturn || 0, remaining: U.remainingForAsset(d, a.id) }[state.sort]);
  return list.sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * state.dir);
}

function renderTable() {
  const d = load(), cur = d.settings.currency;
  const box = mount.querySelector("#assetTable");
  const list = visible(d);
  if (!list.length) {
    box.innerHTML = "";
    box.append(emptyState({ icon: "fa-wallet", title: state.q || state.filter !== "all" ? "No matching assets" : "No assets yet", message: "Add savings, funds, gold and more.", action: U.el("button", { class: "btn primary", onclick: () => openForm() }, "Add an asset") }));
    return;
  }
  const th = (key, label, cls = "") => `<th data-sort="${key}" class="${cls}">${label} ${state.sort === key ? `<span class="arw">${state.dir < 0 ? "▼" : "▲"}</span>` : ""}</th>`;
  box.innerHTML = `<div class="table-wrap"><table class="data"><thead><tr>
    ${th("name", "Asset")}${th("type", "Type")}${th("value", "Value", "num")}
    ${th("expectedReturn", "Return", "num")}${th("remaining", "Unallocated", "num")}<th></th></tr></thead>
    <tbody>${list.map((a) => row(d, a, cur)).join("")}</tbody></table></div>`;
  U.delegate(box.querySelector("thead"), "click", "th[data-sort]", (_e, t) => {
    const k = t.dataset.sort; state.dir = state.sort === k ? -state.dir : -1; state.sort = k; renderTable();
  });
  U.delegate(box.querySelector("tbody"), "click", "[data-edit]", (_e, t) => openForm(d.assets.find((a) => a.id === t.dataset.edit)));
  U.delegate(box.querySelector("tbody"), "click", "[data-del]", (_e, t) => removeAsset(d.assets.find((a) => a.id === t.dataset.del)));
}

function row(d, a, cur) {
  const remain = U.remainingForAsset(d, a.id);
  const used = a.value ? 1 - remain / a.value : 0;
  return `<tr>
    <td><div class="row"><div class="ico i-primary" style="width:34px;height:34px;border-radius:9px;display:grid;place-items:center">
      <i class="fa-solid ${TYPE_ICON[a.type] || "fa-wallet"}"></i></div>
      <div><div style="font-weight:650">${U.escapeHtml(a.name)}</div><div class="faint" style="font-size:.78rem">${U.escapeHtml(a.institution || "—")}</div></div></div></td>
    <td><span class="badge">${a.type}</span></td>
    <td class="num" style="font-weight:700">${U.formatCurrency(a.value, cur, true)}</td>
    <td class="num">${a.expectedReturn ? a.expectedReturn + "%" : "—"}</td>
    <td class="num"><div>${U.formatCurrency(remain, cur, true)}</div>
      <div class="bar" style="width:90px;margin-left:auto;margin-top:4px"><span style="width:${Math.round(used * 100)}%"></span></div></td>
    <td class="num"><button class="btn ghost icon sm" data-edit="${a.id}" title="Edit"><i class="fa-solid fa-pen"></i></button>
      <button class="btn ghost icon sm" data-del="${a.id}" title="Delete"><i class="fa-solid fa-trash"></i></button></td></tr>`;
}

/** Create/edit modal. */
function openForm(asset = null) {
  const d = load();
  const a = asset || { name: "", type: TYPES[0], value: 100000, expectedReturn: 8, interestRate: 0, institution: "", notes: "" };
  const form = U.el("form", { class: "form-grid", id: "assetForm" });
  form.innerHTML = `
    <div class="field full"><label>Asset name</label><input class="input" name="name" required maxlength="60" value="${U.escapeHtml(a.name)}" placeholder="e.g. HDFC Savings"></div>
    <div class="field"><label>Type</label><select class="select" name="type">${TYPES.map((t) => `<option ${t === a.type ? "selected" : ""}>${t}</option>`).join("")}</select></div>
    <div class="field"><label>Current value (${d.settings.currency})</label><input class="input" name="value" type="number" min="0" step="any" inputmode="decimal" required value="${a.value}"></div>
    <div class="field"><label>Expected return (%)</label><input class="input" name="expectedReturn" type="number" min="0" step="any" inputmode="decimal" value="${a.expectedReturn || 0}"></div>
    <div class="field"><label>Interest rate (%)</label><input class="input" name="interestRate" type="number" min="0" step="any" inputmode="decimal" value="${a.interestRate || 0}"></div>
    <div class="field full"><label>Institution</label><input class="input" name="institution" maxlength="60" value="${U.escapeHtml(a.institution || "")}" placeholder="Bank, broker or issuer"></div>
    <div class="field full"><label>Notes</label><textarea class="input" name="notes" maxlength="240">${U.escapeHtml(a.notes || "")}</textarea></div>`;
  const save = U.el("button", { class: "btn primary", type: "submit", form: "assetForm" }, asset ? "Save changes" : "Add asset");
  const cancel = U.el("button", { class: "btn ghost" }, "Cancel");
  const modal = openModal({ title: asset ? "Edit asset" : "New asset", body: form, footer: [cancel, save] });
  cancel.onclick = modal.close;
  form.onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const patch = { name: fd.get("name").trim(), type: fd.get("type"), value: +fd.get("value"),
      expectedReturn: +fd.get("expectedReturn"), interestRate: +fd.get("interestRate"),
      institution: fd.get("institution").trim(), notes: fd.get("notes").trim() };
    if (!patch.name) { toast({ message: "Asset name is required.", type: "warning" }); return; }
    if (asset && patch.value < U.allocatedForAsset(d, asset.id)) {
      toast({ message: "Value can't be below what's already allocated. Unallocate first.", type: "error" }); return;
    }
    update((data) => {
      if (asset) { Object.assign(data.assets.find((x) => x.id === asset.id), patch); return { type: "update", message: `Updated asset “${patch.name}”` }; }
      data.assets.push({ id: U.uid("as"), createdAt: new Date().toISOString(), ...patch });
      return { type: "create", message: `Added asset “${patch.name}”` };
    });
    modal.close();
    toast({ message: asset ? "Asset updated." : "Asset added.", type: "success" });
  };
}

/** Delete with undo. */
async function removeAsset(a) {
  if (!await confirmDialog({ title: "Delete asset?", message: `“${a.name}” and its allocations will be removed.`, confirmLabel: "Delete", danger: true })) return;
  const removed = load().allocations.filter((x) => x.assetId === a.id);
  update((d) => { d.assets = d.assets.filter((x) => x.id !== a.id); d.allocations = d.allocations.filter((x) => x.assetId !== a.id); return { type: "delete", message: `Deleted asset “${a.name}”` }; });
  toast({ title: "Asset deleted", message: a.name, type: "warning", timeout: 6000, actionLabel: "Undo",
    onAction: () => update((d) => { d.assets.push(a); d.allocations.push(...removed); return { type: "create", message: `Restored asset “${a.name}”` }; }) });
}
