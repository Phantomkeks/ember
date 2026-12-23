import { html, escape, icon, plural, segmented } from "../html.js";
import { cloudStatus, state } from "../state.js";

const AUTH_MODES = [
  ["signin", "Sign in"],
  ["signup", "Create account"],
];

function accountCard() {
  return html`<div class="account-card">
      <span class="account-avatar">${escape((state.user.email || "U")[0].toUpperCase())}</span>
      <div><strong>Signed in</strong><span>${escape(state.user.email)}</span></div>
    </div>
    <div class="settings-buttons">
      <button class="button primary" data-action="sync">${icon("cloud")} Sync now</button>
      <button class="button secondary" data-action="signout">Sign out</button>
    </div>
    <button class="text-button copy-device-button" data-action="copy-device">Copy device workouts to this account ${icon("arrow")}</button>
    <p class="helper">Account workouts and unsigned device workouts are kept separately.</p>`;
}

function authForm() {
  const signin = state.authMode === "signin";
  const tabs = segmented(AUTH_MODES, state.authMode, {
    action: "auth-mode",
    name: "mode",
    label: "Account action",
    className: "auth-tabs",
  });
  return html`${tabs}
    <form id="auth-form">
      <label>Email<input type="email" name="email" autocomplete="email" required placeholder="you@example.com"></label>
      <label>Password<input type="password" name="password" autocomplete="${signin ? "current-password" : "new-password"}" minlength="8" required placeholder="At least 8 characters"></label>
      <button class="button primary full-width" type="submit">${signin ? "Sign in" : "Create account"}</button>
      <p id="auth-message" class="form-message" role="status"></p>
    </form>`;
}

function connectionForm() {
  const configured = Boolean(state.config);
  return html`<details class="connection-settings ${configured ? "configured" : ""}" ${configured ? "" : "open"}>
    <summary>${configured ? "Change connection" : "Supabase connection"}</summary>
    <form id="config-form">
      <label>Project URL<input name="url" type="url" placeholder="https://your-project.supabase.co" value="${escape(state.config?.url || "")}" required></label>
      <label>Publishable key / public anon key<input name="key" type="password" autocomplete="off" placeholder="sb_publishable_…" value="${escape(state.config?.key || "")}" required></label>
      <p class="helper">Find these in Supabase → Project Settings → API. Run the included database schema first. Use a browser-safe key; never a secret or service_role key.</p>
      <button type="submit" class="button secondary full-width">Save connection</button>
      <p id="config-message" class="form-message" role="status"></p>
    </form>
  </details>`;
}

function accountSection() {
  if (state.user) return accountCard();
  if (state.client) return authForm();
  return '<p class="settings-description">Add your Supabase project below, then sign in to keep your workouts backed up and available on your other devices.</p>';
}

function cloudCard() {
  return html`<section class="panel settings-card">
    <div class="settings-title">${icon("cloud")}<h2>Cloud & account</h2></div>
    <p id="cloud-status" class="helper ${state.syncError ? "error-text" : ""}">${escape(cloudStatus())}</p>
    ${accountSection()}
    ${state.user ? "" : connectionForm()}
  </section>`;
}

function backupCard() {
  const location = state.user ? "this account" : "device storage";
  return html`<section class="panel settings-card">
    <div class="settings-title">${icon("download")}<h2>Keep a backup</h2></div>
    <p class="settings-description">Export your saved workouts as JSON. Import an Ember backup to restore them. Existing entries with the same ID are kept.</p>
    <div class="settings-buttons">
      <button class="button secondary" data-action="export">Export JSON</button>
      <button class="button secondary" data-action="import">Import JSON</button>
    </div>
    <input type="file" id="import-file" accept=".json,application/json" hidden>
    <p class="helper">${plural(state.workouts.length, "saved workout")} in ${location}.</p>
  </section>`;
}

function installCard() {
  const install = state.installPrompt
    ? '<button class="button primary" data-action="install">Install Ember</button>'
    : '<p class="helper install-instructions"><strong>iPhone:</strong> Open in Safari → Share → Add to Home Screen.<br><strong>Android:</strong> Browser menu → Install app / Add to Home screen.</p>';
  return html`<section class="panel settings-card">
    <div class="settings-title">${icon("barbell")}<h2>Ember on your phone</h2></div>
    <p class="settings-description">Add Ember to your home screen for quick access and offline workout logging.</p>
    ${install}
  </section>`;
}

export function settingsPage() {
  return html`<section class="page-intro compact"><h1>Make it yours<span class="orange">.</span></h1></section>
    <div class="settings-grid">
      ${cloudCard()}
      <div>${backupCard()}${installCard()}</div>
    </div>`;
}
