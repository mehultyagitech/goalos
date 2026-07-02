/**
 * login.js — user selection screen. No auth server; picks a namespaced
 * profile and seeds sample data on first entry.
 */
import { USERS, setCurrentUser, getCurrentUser, load } from "./storage.js";
import { applyTheme, cycleTheme } from "./theme.js";
import { toast } from "./ui.js";

const initials = (name) => name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

/** Render the login UI into #login. */
function render() {
  applyTheme();
  const root = document.getElementById("login");
  const tiles = USERS.map((u) => `
    <button class="user-tile" data-user="${u.id}" aria-label="Continue as ${u.name}">
      <div class="avatar" style="background:linear-gradient(135deg, ${u.color}, var(--info))">${initials(u.name)}</div>
      <div class="nm">${u.name}</div><div class="rl">${u.role}</div>
    </button>`).join("");

  root.innerHTML = `
    <button class="btn ghost icon theme-mini" id="themeMini" title="Toggle theme" aria-label="Toggle theme"><i class="fa-solid fa-circle-half-stroke"></i></button>
    <div class="login-card card glass">
      <div class="brand"><div class="logo"><i class="fa-solid fa-compass-drafting"></i></div>
        <div class="name">Goal<span>OS</span></div></div>
      <p class="tagline">Your personal finance goal operating system.<br>Choose a profile to continue.</p>
      <div class="user-pick">${tiles}</div>
      <p class="login-foot"><i class="fa-solid fa-lock"></i> Data stays on this device — nothing is uploaded.</p>
    </div>`;

  document.getElementById("themeMini").addEventListener("click", cycleTheme);
  root.querySelectorAll(".user-tile").forEach((btn) =>
    btn.addEventListener("click", () => choose(btn.dataset.user)));
}

/** Select a user, seed if needed, and enter the app. */
function choose(userId) {
  setCurrentUser(userId);
  load(); // triggers first-run seeding
  toast({ message: "Signing in…", type: "success", timeout: 900 });
  setTimeout(() => location.href = "dashboard.html", 350);
}

// If already signed in, skip straight to the dashboard.
if (getCurrentUser()) location.replace("dashboard.html");
else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
else render();
