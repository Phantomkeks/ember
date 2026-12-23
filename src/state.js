// App state shared by main.js and the views.

function savedConfig() {
  try {
    const stored = JSON.parse(localStorage.getItem("ember-cloud") || "null");
    if (stored) return stored;
  } catch {
    // An unreadable connection falls back to the build defaults below.
  }
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
    import.meta.env;
  return url && key ? { url, key } : null;
}

export const state = {
  view: "home",
  config: savedConfig(),
  client: null,
  user: null,
  scope: "device",
  workouts: [],
  rows: [],
  draft: null,
  detailId: null,
  filter: "all",
  progressionFilter: "all",
  chartRange: "recent",
  search: "",
  authMode: "signin",
  sync: "idle",
  syncError: "",
  installPrompt: null,
  openNotes: new Map(),
};

export const pendingCount = () => state.rows.filter((row) => row.dirty).length;

export function connectionLabel() {
  if (!state.user) return "On this device";
  if (!navigator.onLine) return "Offline";
  if (state.sync === "syncing") return "Syncing";
  if (state.syncError) return "Sync needs attention";
  if (pendingCount()) return "Pending sync";
  return "Cloud connected";
}

export function cloudStatus() {
  if (state.syncError) return state.syncError;
  return state.user
    ? `${connectionLabel()} · ${pendingCount()} pending changes`
    : "Workouts are saved on this device. Connect an account to sync.";
}
