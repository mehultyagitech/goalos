/**
 * cloud-ui.js — Settings card for optional Supabase cloud sync.
 * Renders config fields + actions and delegates all logic to cloud.js.
 */
import * as cloud from "./cloud.js";
import { toast, confirmDialog, openModal } from "./ui.js";
import { escapeHtml, el } from "./utils.js";

/** Render + wire the cloud-sync card into a container. @param {HTMLElement} box */
export function mountCloud(box) {
  const c = cloud.getConfig();
  const on = cloud.isConfigured();
  box.className = "card";
  box.style.gridColumn = "1 / -1";
  box.innerHTML = `
    <div class="card-head"><h3><i class="fa-solid fa-cloud"></i> Cloud Sync <span class="muted" style="font-weight:500;font-size:.9rem">· Supabase</span></h3>
      <span class="spacer"></span>
      <span class="badge ${on ? "success" : ""} dot">${on ? "Configured" : "Not configured"}</span>
      <button class="btn ghost sm" id="cloudHelp"><i class="fa-solid fa-circle-question"></i> Setup guide</button></div>
    <p class="muted" style="margin-top:0">Sync this profile across devices. Your keys stay on this device; data syncs last-write-wins.</p>
    <div class="form-grid">
      <div class="field full"><label>Project URL</label>
        <input class="input" id="cUrl" placeholder="https://xxxx.supabase.co" value="${escapeHtml(c.url || "")}"></div>
      <div class="field full"><label>Anon public key</label>
        <input class="input" id="cKey" type="password" placeholder="eyJhbGci…" value="${escapeHtml(c.key || "")}"></div>
      <div class="field"><label>Sync key <span class="faint">(shared secret / namespace)</span></label>
        <input class="input" id="cSync" placeholder="e.g. drivelah-2026" value="${escapeHtml(c.syncKey || "")}"></div>
      <div class="field"><label>Auto-sync</label>
        <label class="chip ${c.auto ? "active" : ""}" id="cAutoChip" style="width:fit-content">
          <input type="checkbox" id="cAuto" ${c.auto ? "checked" : ""} style="accent-color:var(--primary)"> Sync automatically</label></div>
    </div>
    <div class="row wrap" style="gap:10px;margin-top:8px">
      <button class="btn primary" id="cSave"><i class="fa-solid fa-plug-circle-check"></i> Save & test</button>
      <button class="btn" id="cPush" ${on ? "" : "disabled"}><i class="fa-solid fa-cloud-arrow-up"></i> Push now</button>
      <button class="btn" id="cPull" ${on ? "" : "disabled"}><i class="fa-solid fa-cloud-arrow-down"></i> Pull now</button>
      <span class="spacer"></span>
      <button class="btn ghost" id="cClear" ${on ? "" : "disabled"}><i class="fa-solid fa-link-slash"></i> Disconnect</button>
    </div>`;
  wire(box);
}

/** Attach handlers. */
function wire(box) {
  const $ = (id) => box.querySelector(id);
  $("#cAuto").addEventListener("change", (e) => $("#cAutoChip").classList.toggle("active", e.target.checked));
  $("#cloudHelp").onclick = showGuide;

  $("#cSave").onclick = async () => {
    const url = $("#cUrl").value.trim(), key = $("#cKey").value.trim();
    if (!url || !key) { toast({ message: "Project URL and anon key are required.", type: "warning" }); return; }
    cloud.setConfig({ url, key, syncKey: $("#cSync").value.trim(), auto: $("#cAuto").checked });
    const btn = $("#cSave"); btn.disabled = true; btn.innerHTML = `<span class="spinner"></span> Testing…`;
    try {
      await cloud.testConnection();
      toast({ title: "Connected", message: "Supabase is reachable and the table is ready.", type: "success" });
    } catch (e) {
      toast({ title: "Connection failed", message: e.message, type: "error", timeout: 6000 });
    } finally { mountCloud(box); }
  };

  $("#cPush").onclick = () => run($("#cPush"), () => cloud.push(), "Pushed to cloud.");
  $("#cPull").onclick = async () => {
    if (!await confirmDialog({ title: "Pull from cloud?", message: "This replaces this profile's local data with the cloud copy." })) return;
    run($("#cPull"), async () => { if (!await cloud.pull()) throw new Error("No cloud data found for this profile."); }, "Pulled from cloud.");
  };
  $("#cClear").onclick = async () => {
    if (!await confirmDialog({ title: "Disconnect cloud sync?", message: "Keys are removed from this device. Your local and cloud data stay intact." })) return;
    cloud.clearConfig(); toast({ message: "Cloud sync disconnected.", type: "success" }); mountCloud(box);
  };
}

/** Run an async cloud action with button spinner + toast. */
async function run(btn, fn, okMsg) {
  const html = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spinner"></span>`;
  try { await fn(); toast({ message: okMsg, type: "success" }); }
  catch (e) { toast({ title: "Sync error", message: e.message, type: "error", timeout: 6000 }); }
  finally { btn.disabled = false; btn.innerHTML = html; }
}

/** Modal: one-time Supabase setup instructions + SQL. */
function showGuide() {
  const body = el("div", {});
  body.innerHTML = `
    <ol class="muted" style="padding-left:18px;line-height:1.8;margin-top:0">
      <li>Create a free project at <a href="https://supabase.com" target="_blank" rel="noopener">supabase.com</a>.</li>
      <li>In <b>Project Settings → API</b>, copy the <b>Project URL</b> and the <b>anon public</b> key.</li>
      <li>Open <b>SQL Editor</b> and run the snippet below once to create the sync table.</li>
      <li>Paste the URL + key here, set a shared <b>Sync key</b> (any phrase — use the same on every device), and click <b>Save &amp; test</b>.</li>
    </ol>
    <div class="field"><label>One-time SQL</label>
      <textarea class="input mono" id="sqlBox" rows="8" readonly style="font-size:.8rem">${escapeHtml(cloud.SETUP_SQL)}</textarea></div>
    <p class="faint" style="font-size:.8rem;margin:0"><i class="fa-solid fa-shield-halved"></i> The anon key is safe to embed in a browser app. For stronger privacy, use a hard-to-guess Sync key.</p>`;
  const copy = el("button", { class: "btn" }, [el("i", { class: "fa-solid fa-copy" }), " Copy SQL"]);
  copy.onclick = () => { navigator.clipboard?.writeText(cloud.SETUP_SQL); toast({ message: "SQL copied.", type: "success", timeout: 1400 }); };
  const done = el("button", { class: "btn primary" }, "Got it");
  const m = openModal({ title: "Connect Supabase", body, footer: [copy, done] });
  done.onclick = m.close;
}
