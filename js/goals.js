/**
 * goals.js — Goals CRUD: cards with progress rings, search, sort, filter,
 * create/edit modal, and undo-able delete.
 */
import { load, update } from "./storage.js";
import { pageHead, emptyState, openModal, confirmDialog, toast, progressRing } from "./ui.js";
import * as U from "./utils.js";

const COLORS = ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#a855f7", "#ec4899", "#14b8a6"];
const ICONS = ["fa-house", "fa-car", "fa-plane", "fa-graduation-cap", "fa-umbrella-beach", "fa-shield-heart", "fa-ring", "fa-baby", "fa-heart-pulse", "fa-piggy-bank", "fa-laptop", "fa-gift"];
const PRIORITIES = ["High", "Medium", "Low"];

const state = { q: "", sort: "deadline", filter: "all" };
let mount;

/** @param {HTMLElement} view */
export default function init(view) {
  mount = view;
  render();
  document.addEventListener("data:changed", render);
  return { onSearch: (q) => { state.q = q.toLowerCase(); renderGrid(); }, onNew: () => openForm(), refresh: render };
}

/** Full page render (head + controls + grid). */
function render() {
  const d = load();
  mount.innerHTML = pageHead("Goals", `${d.goals.length} goals · ${U.formatCurrency(U.sum(d.goals, (g) => g.target), d.settings.currency, true)} targeted`,
    `<button class="btn primary" id="addGoal"><i class="fa-solid fa-plus"></i> New goal</button>`) + `
    <div class="card" style="margin-bottom:16px"><div class="row wrap between">
      <div class="row wrap" id="filters">
        ${PRIORITIES.concat("all").map((p) => `<button class="chip ${state.filter === (p === "all" ? "all" : p) ? "active" : ""}" data-filter="${p === "all" ? "all" : p}">${p === "all" ? "All" : p}</button>`).reverse().join("")}
      </div>
      <label class="row"><span class="muted" style="font-size:.85rem">Sort</span>
        <select class="select" id="sort" style="width:auto">
          <option value="deadline">Deadline</option><option value="progress">Progress</option>
          <option value="target">Target</option><option value="name">Name</option>
        </select></label>
    </div></div>
    <div class="grid cols-3" id="goalGrid"></div>`;

  mount.querySelector("#addGoal").onclick = () => openForm();
  mount.querySelector("#sort").value = state.sort;
  mount.querySelector("#sort").onchange = (e) => { state.sort = e.target.value; renderGrid(); };
  U.delegate(mount.querySelector("#filters"), "click", ".chip", (_e, t) => { state.filter = t.dataset.filter; render(); });
  renderGrid();
}

/** Filter + sort the goal list per current state. */
function visibleGoals(d) {
  let list = d.goals.filter((g) => g.name.toLowerCase().includes(state.q) || (g.notes || "").toLowerCase().includes(state.q));
  if (state.filter !== "all") list = list.filter((g) => g.priority === state.filter);
  const by = {
    deadline: (a, b) => new Date(a.deadline || "2100") - new Date(b.deadline || "2100"),
    progress: (a, b) => U.goalProgress(d, b.id) - U.goalProgress(d, a.id),
    target: (a, b) => b.target - a.target,
    name: (a, b) => a.name.localeCompare(b.name),
  };
  return list.sort(by[state.sort]);
}

/** Render the goal cards grid. */
function renderGrid() {
  const d = load();
  const grid = mount.querySelector("#goalGrid");
  const list = visibleGoals(d);
  grid.innerHTML = "";
  if (!list.length) {
    const add = U.el("button", { class: "btn primary", onclick: () => openForm() }, "Create your first goal");
    grid.append(emptyState({ icon: "fa-bullseye", title: state.q || state.filter !== "all" ? "No matching goals" : "No goals yet", message: "Set a target and track your progress.", action: add }));
    grid.style.gridTemplateColumns = "1fr";
    return;
  }
  grid.style.gridTemplateColumns = "";
  list.forEach((g) => grid.append(card(d, g)));
}

/** Build a single goal card element. */
function card(d, g) {
  const ratio = U.goalProgress(d, g.id);
  const saved = U.allocatedForGoal(d, g.id);
  const days = U.daysUntil(g.deadline);
  const done = ratio >= 1;
  const status = done ? `<span class="badge success dot">Completed</span>`
    : days != null && days < 0 ? `<span class="badge danger dot">Overdue</span>`
    : `<span class="badge primary dot">In progress</span>`;
  const c = U.el("div", { class: "card hover" });
  c.innerHTML = `
    <div class="row between" style="align-items:flex-start">
      <div class="row"><div class="ico i-primary" style="background:${g.color}22;color:${g.color};width:44px;height:44px;border-radius:12px;display:grid;place-items:center;font-size:1.1rem">
        <i class="fa-solid ${g.icon || "fa-flag"}"></i></div>
        <div><div style="font-weight:750">${U.escapeHtml(g.name)}</div>
        <div class="muted" style="font-size:.82rem">${g.priority} priority · ${U.formatDate(g.deadline)}</div></div></div>
      <div class="row"><button class="btn ghost icon sm" data-edit title="Edit"><i class="fa-solid fa-pen"></i></button>
        <button class="btn ghost icon sm" data-del title="Delete"><i class="fa-solid fa-trash"></i></button></div>
    </div>
    <div class="row between" style="margin-top:16px">
      <div><div class="value tabular" style="font-size:1.15rem;font-weight:800">${U.formatCurrency(saved, d.settings.currency, true)}</div>
        <div class="muted" style="font-size:.8rem">of ${U.formatCurrency(g.target, d.settings.currency, true)}</div>
        <div style="margin-top:10px">${status}</div></div>
      <div class="ring-slot"></div>
    </div>`;
  c.querySelector(".ring-slot").replaceWith(progressRing(ratio, g.color));
  c.querySelector("[data-edit]").onclick = () => openForm(g);
  c.querySelector("[data-del]").onclick = () => removeGoal(g);
  return c;
}

/** Open the create/edit modal. @param {object} [goal] */
function openForm(goal = null) {
  const d = load();
  const g = goal || { name: "", target: 100000, deadline: "", priority: "Medium", color: COLORS[0], icon: ICONS[0], monthly: 5000, notes: "" };
  const form = U.el("form", { class: "form-grid", id: "goalForm" });
  form.innerHTML = `
    <div class="field full"><label>Goal name</label><input class="input" name="name" required maxlength="60" value="${U.escapeHtml(g.name)}" placeholder="e.g. Dream House"></div>
    <div class="field"><label>Target amount (${d.settings.currency})</label><input class="input" name="target" type="number" min="1" step="any" inputmode="decimal" required value="${g.target}"></div>
    <div class="field"><label>Monthly contribution</label><input class="input" name="monthly" type="number" min="0" step="any" inputmode="decimal" value="${g.monthly}"></div>
    <div class="field"><label>Deadline</label><input class="input" name="deadline" type="date" value="${(g.deadline || "").slice(0, 10)}"></div>
    <div class="field"><label>Priority</label><select class="select" name="priority">${PRIORITIES.map((p) => `<option ${p === g.priority ? "selected" : ""}>${p}</option>`).join("")}</select></div>
    <div class="field full"><label>Color</label><div class="swatches" data-color>${COLORS.map((c) => `<span class="swatch ${c === g.color ? "sel" : ""}" data-c="${c}" style="background:${c}"></span>`).join("")}</div></div>
    <div class="field full"><label>Icon</label><div class="icon-picker" data-icon>${ICONS.map((ic) => `<span class="icon-opt ${ic === g.icon ? "sel" : ""}" data-i="${ic}"><i class="fa-solid ${ic}"></i></span>`).join("")}</div></div>
    <div class="field full"><label>Notes</label><textarea class="input" name="notes" maxlength="240" placeholder="Optional details…">${U.escapeHtml(g.notes || "")}</textarea></div>`;

  let color = g.color, icon = g.icon;
  U.delegate(form.querySelector("[data-color]"), "click", ".swatch", (_e, t) => {
    color = t.dataset.c; form.querySelectorAll(".swatch").forEach((s) => s.classList.toggle("sel", s === t));
  });
  U.delegate(form.querySelector("[data-icon]"), "click", ".icon-opt", (_e, t) => {
    icon = t.dataset.i; form.querySelectorAll(".icon-opt").forEach((s) => s.classList.toggle("sel", s === t));
  });

  const save = U.el("button", { class: "btn primary", type: "submit", form: "goalForm" }, goal ? "Save changes" : "Create goal");
  const cancel = U.el("button", { class: "btn ghost" }, "Cancel");
  const modal = openModal({ title: goal ? "Edit goal" : "New goal", body: form, footer: [cancel, save] });
  cancel.onclick = modal.close;
  form.onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const patch = { name: fd.get("name").trim(), target: +fd.get("target"), monthly: +fd.get("monthly"),
      deadline: fd.get("deadline") ? new Date(fd.get("deadline")).toISOString() : "", priority: fd.get("priority"),
      color, icon, notes: fd.get("notes").trim() };
    if (!patch.name || patch.target <= 0) { toast({ message: "Enter a name and a positive target.", type: "warning" }); return; }
    update((data) => {
      if (goal) { Object.assign(data.goals.find((x) => x.id === goal.id), patch); return { type: "update", message: `Updated goal “${patch.name}”` }; }
      data.goals.push({ id: U.uid("gl"), createdAt: new Date().toISOString(), ...patch });
      return { type: "create", message: `Created goal “${patch.name}”` };
    });
    modal.close();
    toast({ message: goal ? "Goal updated." : "Goal created.", type: "success" });
  };
}

/** Delete a goal (and its allocations) with an undo affordance. */
async function removeGoal(g) {
  if (!await confirmDialog({ title: "Delete goal?", message: `“${g.name}” and its allocations will be removed.`, confirmLabel: "Delete", danger: true })) return;
  const removedAllocs = load().allocations.filter((a) => a.goalId === g.id);
  update((d) => {
    d.goals = d.goals.filter((x) => x.id !== g.id);
    d.allocations = d.allocations.filter((a) => a.goalId !== g.id);
    return { type: "delete", message: `Deleted goal “${g.name}”` };
  });
  toast({ title: "Goal deleted", message: g.name, type: "warning", timeout: 6000, actionLabel: "Undo",
    onAction: () => update((d) => { d.goals.push(g); d.allocations.push(...removedAllocs); return { type: "create", message: `Restored goal “${g.name}”` }; }) });
}
