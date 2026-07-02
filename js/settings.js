/**
 * settings.js — theme, currency, and data management
 * (export / import / backup / restore / reset).
 */
import { load, update, exportData, importData, resetData, backup, restore, hasBackup, activeUser } from "./storage.js";
import { pageHead, toast, confirmDialog } from "./ui.js";
import { setTheme, getThemePref } from "./theme.js";
import { mountCloud } from "./cloud-ui.js";
import * as U from "./utils.js";

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "SGD", "AUD", "JPY"];
const THEMES = [["light", "fa-sun", "Light"], ["dark", "fa-moon", "Dark"], ["system", "fa-desktop", "System"]];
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
  const u = activeUser();
  mount.innerHTML = pageHead("Settings", `Signed in as ${u ? u.name : ""} · data stays on this device.`) + `
    <div class="grid cols-2">
      <div class="card"><div class="card-head"><h3><i class="fa-solid fa-palette"></i> Appearance</h3></div>
        <div class="field"><label>Theme</label><div class="row wrap" id="themeRow">
          ${THEMES.map(([v, ic, l]) => `<button class="chip ${getThemePref() === v ? "active" : ""}" data-theme="${v}"><i class="fa-solid ${ic}"></i> ${l}</button>`).join("")}
        </div></div>
        <div class="field" style="margin-bottom:0"><label>Currency</label>
          <select class="select" id="currency">${CURRENCIES.map((c) => `<option ${d.settings.currency === c ? "selected" : ""}>${c}</option>`).join("")}</select>
          <span class="hint">Preview: ${U.formatCurrency(1234567, d.settings.currency, true)}</span></div>
      </div>

      <div class="card"><div class="card-head"><h3><i class="fa-solid fa-database"></i> Data</h3></div>
        <p class="muted" style="margin-top:0">Back up or move your GoalOS data as a JSON file.</p>
        <div class="grid" style="gap:10px">
          <button class="btn" id="export"><i class="fa-solid fa-file-export"></i> Export data (JSON)</button>
          <button class="btn" id="import"><i class="fa-solid fa-file-import"></i> Import data (JSON)</button>
          <div class="row" style="gap:10px">
            <button class="btn" id="backup" style="flex:1"><i class="fa-solid fa-cloud-arrow-up"></i> Backup</button>
            <button class="btn" id="restore" style="flex:1" ${hasBackup() ? "" : "disabled"}><i class="fa-solid fa-cloud-arrow-down"></i> Restore</button>
          </div>
        </div>
      </div>

      <div class="card" id="cloudCard" style="grid-column:1/-1"></div>

      <div class="card" style="grid-column:1/-1;border-color:var(--danger)">
        <div class="card-head"><h3 style="color:var(--danger)"><i class="fa-solid fa-triangle-exclamation"></i> Danger zone</h3></div>
        <div class="row between wrap"><div><b>Reset to sample data</b>
          <div class="muted" style="font-size:.85rem">Replaces this profile's data with the starter plan.</div></div>
          <button class="btn danger" id="reset"><i class="fa-solid fa-rotate-left"></i> Reset ${u ? u.name : ""}'s data</button></div>
      </div>
    </div>
    <input type="file" id="fileInput" accept="application/json,.json" class="hidden">`;

  mountCloud(mount.querySelector("#cloudCard"));
  wire(d);
}

function wire(d) {
  U.delegate(mount.querySelector("#themeRow"), "click", ".chip", (_e, t) => {
    setTheme(t.dataset.theme);
    mount.querySelectorAll("#themeRow .chip").forEach((c) => c.classList.toggle("active", c === t));
    toast({ message: `Theme set to ${t.dataset.theme}.`, type: "success", timeout: 1400 });
  });
  mount.querySelector("#currency").onchange = (e) => {
    update((data) => { data.settings.currency = e.target.value; });
    toast({ message: "Currency updated.", type: "success" });
  };
  mount.querySelector("#export").onclick = () => downloadJson();
  const file = mount.querySelector("#fileInput");
  mount.querySelector("#import").onclick = () => file.click();
  file.onchange = () => readImport(file.files[0]);
  mount.querySelector("#backup").onclick = () => { backup(); toast({ message: "Backup saved on this device.", type: "success" }); render(); };
  mount.querySelector("#restore").onclick = async () => {
    if (!await confirmDialog({ title: "Restore backup?", message: "Current data will be replaced by the last backup." })) return;
    try { restore(); toast({ message: "Backup restored.", type: "success" }); } catch (e) { toast({ message: e.message, type: "error" }); }
  };
  mount.querySelector("#reset").onclick = async () => {
    if (!await confirmDialog({ title: "Reset all data?", message: "This profile will be reset to the sample plan. This cannot be undone.", confirmLabel: "Reset", danger: true })) return;
    resetData(); toast({ message: "Data reset to sample plan.", type: "success" });
  };
}

/** Trigger a JSON download of the active dataset. */
function downloadJson() {
  const blob = new Blob([exportData()], { type: "application/json" });
  const a = U.el("a", { href: URL.createObjectURL(blob), download: `goalos-${load().user}-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a); a.click(); a.remove();
  toast({ message: "Export downloaded.", type: "success" });
}

/** Read and import a selected JSON file. */
function readImport(fileObj) {
  if (!fileObj) return;
  const reader = new FileReader();
  reader.onload = () => {
    try { importData(reader.result); toast({ title: "Import complete", message: "Your data was replaced.", type: "success" }); }
    catch (e) { toast({ title: "Import failed", message: e.message, type: "error" }); }
  };
  reader.readAsText(fileObj);
}
