/**
 * storage.js — LocalStorage persistence, schema versioning, migrations,
 * per-user namespacing, import/export/backup. No UI here.
 */
import { uid, clone } from "./utils.js";

export const SCHEMA_VERSION = 2;
const AUTH_KEY = "goalos_current_user";
const BACKUP_SUFFIX = "_backup";

/** Predefined users — no auth server, no signup. */
export const USERS = [
  { id: "mehul", name: "Mehul", role: "Owner", color: "#4f46e5" },
  { id: "hashika", name: "Hashika", role: "Owner", color: "#0ea5e9" },
];

/** @param {string} userId @returns {string} namespaced storage key */
export const keyFor = (userId) => `goalos_${userId}`;

/** @returns {?string} currently selected user id */
export function getCurrentUser() { return localStorage.getItem(AUTH_KEY); }
/** @param {string} userId */
export function setCurrentUser(userId) { localStorage.setItem(AUTH_KEY, userId); }
/** Clear the active session (does not delete data). */
export function logout() { localStorage.removeItem(AUTH_KEY); }
/** @returns {?object} the active user record */
export function activeUser() { return USERS.find((u) => u.id === getCurrentUser()) || null; }

/** Build a fresh, empty-but-valid dataset. */
function emptyData(userId) {
  return {
    version: SCHEMA_VERSION,
    user: userId,
    settings: { theme: "system", currency: "INR" },
    goals: [], assets: [], allocations: [], activity: [],
    createdAt: new Date().toISOString(),
  };
}

/**
 * Migrate an older dataset up to SCHEMA_VERSION.
 * @param {object} data @returns {object}
 */
function migrate(data) {
  let d = clone(data);
  if (!d.version || d.version < 2) {
    // v1 -> v2: introduce activity log, settings.currency default, ids on allocations
    d.settings = Object.assign({ theme: "system", currency: "INR" }, d.settings || {});
    d.activity = d.activity || [];
    (d.allocations || []).forEach((a) => { if (!a.id) a.id = uid("al"); });
    d.version = 2;
  }
  // future migrations chain here (if d.version < 3 ...)
  d.version = SCHEMA_VERSION;
  return d;
}

/**
 * Load the active user's dataset, seeding sample data on first run.
 * @returns {object}
 */
export function load() {
  const userId = getCurrentUser();
  if (!userId) throw new Error("No active user");
  const raw = localStorage.getItem(keyFor(userId));
  if (!raw) {
    const seeded = seedFor(userId);
    persist(userId, seeded);
    return seeded;
  }
  try {
    const parsed = JSON.parse(raw);
    const migrated = migrate(parsed);
    if (migrated.version !== parsed.version) persist(userId, migrated);
    return migrated;
  } catch {
    const fresh = emptyData(userId);
    persist(userId, fresh);
    return fresh;
  }
}

/** Low-level write. */
function persist(userId, data) { localStorage.setItem(keyFor(userId), JSON.stringify(data)); }

/** Save the active user's dataset (autosave entry point). */
export function save(data) {
  const userId = getCurrentUser();
  data.user = userId; data.version = SCHEMA_VERSION;
  persist(userId, data);
  document.dispatchEvent(new CustomEvent("data:changed", { detail: data }));
}

/**
 * Apply a mutator to the dataset and persist. Also logs activity if returned.
 * @param {(data:object)=>(void|{type:string,message:string})} mutator
 * @returns {object} updated data
 */
export function update(mutator) {
  const data = load();
  const note = mutator(data);
  if (note && note.message) pushActivity(data, note.type, note.message);
  save(data);
  return data;
}

/** Append an activity entry (kept to latest 60). */
export function pushActivity(data, type, message) {
  data.activity.unshift({ id: uid("ac"), type, message, ts: Date.now() });
  data.activity = data.activity.slice(0, 60);
}

/** Serialize the active dataset to a JSON string. */
export function exportData() { return JSON.stringify(load(), null, 2); }

/**
 * Import a JSON string into the active user's namespace (validated + migrated).
 * @param {string} json @returns {object}
 */
export function importData(json) {
  const parsed = JSON.parse(json);
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.goals))
    throw new Error("Invalid GoalOS backup file");
  const data = migrate(parsed);
  save(data);
  return data;
}

/** Reset the active user to seeded sample data. */
export function resetData() {
  const seeded = seedFor(getCurrentUser());
  save(seeded);
  return seeded;
}

/** Snapshot current data into a backup slot. */
export function backup() {
  localStorage.setItem(keyFor(getCurrentUser()) + BACKUP_SUFFIX, JSON.stringify(load()));
  return true;
}
/** @returns {boolean} whether a backup snapshot exists */
export function hasBackup() { return !!localStorage.getItem(keyFor(getCurrentUser()) + BACKUP_SUFFIX); }
/** Restore from the backup slot, if present. */
export function restore() {
  const raw = localStorage.getItem(keyFor(getCurrentUser()) + BACKUP_SUFFIX);
  if (!raw) throw new Error("No backup found");
  return importData(raw);
}

/**
 * Build seeded sample data for a user (goals + assets + allocations).
 * @param {string} userId @returns {object}
 */
export function seedFor(userId) {
  const d = emptyData(userId);
  const iso = (y, m, day = 1) => new Date(y, m - 1, day).toISOString();
  const isHashika = userId === "hashika";
  const scale = isHashika ? 0.75 : 1;
  const S = (n) => Math.round(n * scale);

  const goals = [
    { name: "Dream House", target: S(8000000), deadline: iso(2030, 6), priority: "High", color: "#4f46e5", icon: "fa-house", monthly: S(45000), notes: "3BHK near the city center." },
    { name: "Retirement", target: S(20000000), deadline: iso(2045, 1), priority: "High", color: "#0ea5e9", icon: "fa-umbrella-beach", monthly: S(30000), notes: "Financial independence corpus." },
    { name: "Emergency Fund", target: S(600000), deadline: iso(2026, 12), priority: "High", color: "#10b981", icon: "fa-shield-heart", monthly: S(20000), notes: "6 months of expenses." },
    { name: "Vacation", target: S(300000), deadline: iso(2027, 3), priority: "Medium", color: "#f59e0b", icon: "fa-plane", monthly: S(10000), notes: "Two weeks in Japan." },
  ].map((g) => ({ id: uid("gl"), createdAt: d.createdAt, ...g }));

  const assets = [
    { name: "HDFC Savings", type: "Savings Account", value: S(450000), interestRate: 3.5, expectedReturn: 3.5, institution: "HDFC Bank", notes: "Primary account." },
    { name: "SBI Fixed Deposit", type: "FD", value: S(700000), interestRate: 7.1, expectedReturn: 7.1, institution: "SBI", notes: "Matures 2027." },
    { name: "Sovereign Gold", type: "Gold", value: S(520000), interestRate: 0, expectedReturn: 9, institution: "RBI SGB", notes: "24k equivalent." },
    { name: "Index Mutual Fund", type: "Mutual Fund", value: S(1350000), interestRate: 0, expectedReturn: 12, institution: "Nifty 50 Index", notes: "Monthly SIP." },
  ].map((a) => ({ id: uid("as"), createdAt: d.createdAt, ...a }));

  const A = (assetIdx, goalIdx, amount) => ({ id: uid("al"), assetId: assets[assetIdx].id, goalId: goals[goalIdx].id, amount: S(amount) });
  const allocations = [
    A(0, 2, 350000), A(0, 3, 90000),
    A(1, 0, 500000), A(1, 1, 180000),
    A(2, 0, 300000), A(2, 3, 120000),
    A(3, 0, 700000), A(3, 1, 600000),
  ];

  d.goals = goals; d.assets = assets; d.allocations = allocations;
  d.activity = [
    { id: uid("ac"), type: "seed", message: "Welcome to GoalOS — sample plan loaded.", ts: Date.now() },
  ];
  return d;
}
