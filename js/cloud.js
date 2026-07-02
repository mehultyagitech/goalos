/**
 * cloud.js — optional Supabase cloud sync layered on top of LocalStorage.
 * Config (project URL + anon key + sync key) is stored on the device only.
 * Sync is last-write-wins per profile row. If unconfigured, every export is
 * a no-op so the app stays fully offline-first.
 */
import { getCurrentUser, load, importData } from "./storage.js";

const CFG_KEY = "goalos_cloud";
const TABLE = "goalos_sync";
const SDK = "https://esm.sh/@supabase/supabase-js@2";
let clientPromise = null;

/** @returns {{url?:string,key?:string,syncKey?:string,auto?:boolean}} device cloud config */
export function getConfig() {
  try { return JSON.parse(localStorage.getItem(CFG_KEY)) || {}; } catch { return {}; }
}
/** Persist cloud config on this device. @param {object} cfg */
export function setConfig(cfg) {
  localStorage.setItem(CFG_KEY, JSON.stringify({ ...getConfig(), ...cfg }));
  clientPromise = null;
}
/** Remove cloud config and drop the cached client. */
export function clearConfig() { localStorage.removeItem(CFG_KEY); clientPromise = null; }
/** @returns {boolean} whether URL + key are present */
export function isConfigured() { const c = getConfig(); return !!(c.url && c.key); }

/** Lazily create (and cache) the Supabase client. @returns {Promise<any>} */
async function client() {
  const { url, key } = getConfig();
  if (!url || !key) throw new Error("Cloud sync is not configured.");
  if (!clientPromise) {
    clientPromise = import(/* @vite-ignore */ SDK)
      .then((m) => m.createClient(url, key, { auth: { persistSession: false } }))
      .catch((e) => { clientPromise = null; throw new Error("Could not load Supabase SDK: " + e.message); });
  }
  return clientPromise;
}

/** Row id namespaces data by sync key + profile so profiles never collide. */
function rowId(profile) { return `${(getConfig().syncKey || "default").trim()}:${profile}`; }

/* Last-synced timestamp is tracked per profile OUTSIDE the data document so
   writing it never triggers a `data:changed` event (and thus no sync loop). */
const stampKey = (u) => `goalos_cloud_at_${u}`;
/** @returns {string} last-synced updated_at for the active profile */
export function localStamp() { return localStorage.getItem(stampKey(getCurrentUser())) || ""; }
/** @param {string} ts */
export function setLocalStamp(ts) { localStorage.setItem(stampKey(getCurrentUser()), ts || ""); }

/** Verify the connection and that the table is reachable. @returns {Promise<true>} */
export async function testConnection() {
  const c = await client();
  const { error } = await c.from(TABLE).select("id").limit(1);
  if (error) throw new Error(error.message);
  return true;
}

/**
 * Upsert the active (or given) profile's data to the cloud.
 * @param {object} [data] @returns {Promise<string>} the updated_at timestamp
 */
export async function push(data = load()) {
  const c = await client();
  const updated_at = new Date().toISOString();
  const { error } = await c.from(TABLE)
    .upsert({ id: rowId(getCurrentUser()), data, updated_at }, { onConflict: "id" });
  if (error) throw new Error(error.message);
  setLocalStamp(updated_at);
  return updated_at;
}

/**
 * Fetch the active profile's cloud row.
 * @returns {Promise<?{data:object,updated_at:string}>}
 */
export async function fetchRemote() {
  const c = await client();
  const { data, error } = await c.from(TABLE)
    .select("data,updated_at").eq("id", rowId(getCurrentUser())).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

/**
 * Pull cloud data and adopt it locally (replaces local data).
 * @returns {Promise<boolean>} true if data was applied
 */
export async function pull() {
  const remote = await fetchRemote();
  if (!remote || !remote.data) return false;
  applyRemote(remote);
  return true;
}

/** Adopt a fetched remote row into local storage and record its timestamp. */
export function applyRemote(remote) {
  importData(JSON.stringify(remote.data));
  setLocalStamp(remote.updated_at);
}

/** SQL the user runs once in Supabase to create the sync table + policy. */
export const SETUP_SQL = `create table if not exists ${TABLE} (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table ${TABLE} enable row level security;
create policy "goalos anon access" on ${TABLE}
  for all using (true) with check (true);`;
