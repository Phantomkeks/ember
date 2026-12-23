import "./styles.css";
import {
  PLANS,
  WORKOUT_LIMITS,
  createBackup,
  localDate,
  newExercise,
  newKettlebellWorkout,
  newWorkout,
  prepareWorkout,
  repeatWorkout,
  suggestedRest,
  uid,
  validateBackup,
} from "./data.js";
import {
  accountScope,
  makeClient,
  synchronize,
  validateConfig,
} from "./cloud.js";
import { escape, icon, plural } from "./html.js";
import { applyStartingWeights } from "./progression.js";
import { RestTimer } from "./rest-timer.js";
import { planNotes } from "./session.js";
import { cloudStatus, connectionLabel, pendingCount, state } from "./state.js";
import {
  getDraft,
  purgeDeviceDeletions,
  records,
  removeWorkout,
  saveDraft,
  saveWorkout,
} from "./storage.js";
import { confirmAction, toast } from "./ui.js";
import { detailPage } from "./views/detail.js";
import {
  editorPage,
  exerciseCard,
  rirSelected,
  setCountText,
} from "./views/editor.js";
import { historyPage, historyResults } from "./views/history.js";
import { homePage } from "./views/home.js";
import { planPage, planProgressBody } from "./views/plan.js";
import { progressionPage } from "./views/progression.js";
import { settingsPage } from "./views/settings.js";

const app = document.querySelector("#app");
const pages = {
  home: homePage,
  history: historyPage,
  progression: progressionPage,
  plan: planPage,
  settings: settingsPage,
  editor: editorPage,
  detail: detailPage,
};
const restTimer = new RestTimer((name) => {
  // The editor shows completion itself; elsewhere a toast signals the end of rest.
  if (state.view !== "editor")
    toast((name ? name + ": " : "") + "Rest complete.");
});
let authSubscription,
  draftTimer,
  activeSync,
  sessionVersion = 0,
  busy = false;

// ---------------------------------------------------------------------------
// Rendering

function refreshStatus() {
  const status = document.querySelector("#connection-label");
  if (status) status.textContent = connectionLabel();
  const cloud = document.querySelector("#cloud-status");
  if (cloud) cloud.textContent = cloudStatus();
}

const NAV_ITEMS = [
  ["home", "Today"],
  ["history", "History"],
  ["plan", "Plan"],
  ["progression", "Progression"],
  ["settings", "Settings"],
];

function navigation() {
  // While logging, the save bar is the only bottom bar; Back leaves the editor.
  if (state.view === "editor") return "";
  const items = NAV_ITEMS.map(([view, label]) => {
    const current = state.view === view;
    const active = current || (view === "history" && state.view === "detail");
    return `<button data-action="navigate" data-view="${view}" class="nav-item ${active ? "active" : ""}" ${current ? 'aria-current="page"' : ""}>${icon(view)}<span>${label}</span></button>`;
  }).join("");
  return `<nav class="bottom-nav" aria-label="Main navigation">${items}</nav>`;
}

function header() {
  return `<header class="app-header"><button class="brand" data-action="navigate" data-view="home" aria-label="Ember home"><span class="brand-mark">${icon("barbell")}</span><span class="brand-name">ember<span>WORKOUT JOURNAL</span></span></button><button class="connection" data-action="navigate" data-view="settings"><span class="status-dot ${state.user && !state.syncError ? "connected" : ""}"></span><span id="connection-label">${connectionLabel()}</span></button></header>`;
}

function render() {
  app
    .querySelectorAll(".exercise-notes")
    .forEach((element) =>
      state.openNotes.set(element.dataset.exerciseId, element.open),
    );
  const page = (pages[state.view] || homePage)();
  app.innerHTML = `${header()}<main id="main" class="main ${state.view === "editor" ? "editor-main" : ""}">${page}</main>${navigation()}`;
  if (state.view === "editor" && state.draft) {
    restTimer.mount(state.scope, state.draft.id);
    document.querySelectorAll(".exercise-name-input").forEach(fitName);
  } else restTimer.unmount();
}

function show(view) {
  state.view = view;
  render();
  window.scrollTo(0, 0);
}

// Exercise names wrap onto extra lines instead of being cut off.
function fitName(element) {
  element.style.height = "auto";
  // scrollHeight excludes the border, which border-box sizing includes.
  element.style.height =
    element.scrollHeight + element.offsetHeight - element.clientHeight + "px";
}

// ---------------------------------------------------------------------------
// Workouts and drafts

async function loadWorkouts(scope = state.scope) {
  const rows = await records(scope);
  if (scope !== state.scope) return;
  state.rows = rows;
  state.workouts = rows.filter((row) => !row.deleted).map((row) => row.payload);
  refreshStatus();
}

async function flushDraft() {
  clearTimeout(draftTimer);
  const scope = state.scope,
    draft = state.draft ? structuredClone(state.draft) : null;
  await saveDraft(scope, draft);
  const status = document.querySelector("#draft-status");
  if (status) status.textContent = "Draft saved on this device";
}

function scheduleDraft() {
  const status = document.querySelector("#draft-status");
  if (status) status.textContent = "Saving draft…";
  clearTimeout(draftTimer);
  draftTimer = setTimeout(
    () => flushDraft().catch((error) => toast(error.message, true)),
    250,
  );
}

async function beginWorkout(draft) {
  if (
    state.draft &&
    !(await confirmAction(
      "Replace your draft?",
      "Your current unsaved session will be replaced. Saved workouts stay in your history.",
      "Replace draft",
    ))
  )
    return;
  clearTimeout(draftTimer);
  restTimer.clear();
  state.draft = draft;
  await flushDraft();
  show("editor");
}

// Saves the draft and redraws the editor after a structural change.
async function redrawDraft() {
  await flushDraft();
  render();
}

// Saves the draft and redraws one exercise card after a change that only affects it.
// The rest of the editor stays in place, so scroll position, typed values elsewhere and
// expanded sections are untouched, and only this exercise's history is analysed again.
async function redrawCard(index) {
  await flushDraft();
  const card = app.querySelector(`[data-exercise-card="${index}"]`);
  if (!card) return render();
  const focused = card.contains(document.activeElement)
    ? document.activeElement
    : null;
  const open = [...card.querySelectorAll("details")].map(
    (element) => element.open,
  );
  card.outerHTML = exerciseCard(state.draft.exercises[index], index);
  const next = app.querySelector(`[data-exercise-card="${index}"]`);
  const details = next.querySelectorAll("details");
  if (details.length === open.length)
    details.forEach((element, position) => {
      element.open = open[position];
    });
  fitName(next.querySelector(".exercise-name-input"));
  const count = document.querySelector("#draft-set-count");
  if (count) count.textContent = setCountText(state.draft);
  // Focus returns to the same control, e.g. "Add set" for repeated taps. A removed
  // "×" moves to the new last set, or falls back to "Add set".
  if (focused) {
    const { action, field } = focused.dataset;
    const target =
      (action && next.querySelector(`[data-action="${action}"]`)) ||
      (field === "unilateral" &&
        next.querySelector(`[data-field="${field}"]`)) ||
      next.querySelector('[data-action="add-set"]');
    target?.focus({ preventScroll: true });
  }
}

// Adds workouts to a scope, then syncs them if that scope is still the current one.
async function addWorkouts(scope, workouts, message) {
  for (const workout of workouts) await saveWorkout(scope, workout);
  await loadWorkouts(scope);
  if (state.scope !== scope) return;
  render();
  toast(message);
  void runSync();
}

const currentWorkout = () =>
  state.workouts.find((item) => item.id === state.detailId);

const draftExercise = (button) =>
  state.draft.exercises[Number(button.dataset.index)];

// ---------------------------------------------------------------------------
// Account and sync

async function applySession(session) {
  const version = ++sessionVersion;
  const user = session?.user || null;
  const scope = accountScope(state.config, user);
  if (scope !== state.scope) {
    await flushDraft();
    if (version !== sessionVersion) return;
    state.user = user;
    state.scope = scope;
    state.syncError = "";
    state.sync = "idle";
    const draft = await getDraft(scope);
    if (version !== sessionVersion) return;
    state.draft = draft;
    await loadWorkouts(scope);
    state.view = "home";
    render();
  } else {
    state.user = user;
    refreshStatus();
  }
  if (user) void runSync();
}

async function connect() {
  authSubscription?.unsubscribe();
  if (state.client) await state.client.auth.stopAutoRefresh();
  state.client = state.config
    ? makeClient(validateConfig(state.config.url, state.config.key))
    : null;
  if (!state.client) return;
  const { data, error } = await state.client.auth.getSession();
  if (error)
    toast(
      "Could not restore your sign-in. Your local workouts are still saved.",
      true,
    );
  await applySession(data?.session || null);
  const { data: subscription } = state.client.auth.onAuthStateChange(
    (_event, session) => {
      setTimeout(() => {
        void applySession(session).catch((error) => toast(error.message, true));
      }, 0);
    },
  );
  authSubscription = subscription.subscription;
}

function readableSyncError(error) {
  if (error.code === "PGRST205" || error.code === "42P01")
    return "Create the workouts table by running supabase/schema.sql in your project’s SQL Editor, then sync again.";
  if (error.code === "42501")
    return "Supabase rejected access. Check the included database schema and sign in again.";
  if (!navigator.onLine)
    return "You’re offline. Your changes are saved on this device and will sync when you reconnect.";
  return `Sync paused: ${error.message || "Could not reach Supabase."} Your changes are saved on this device.`;
}

// Redraws after a background sync without collapsing what the user has expanded.
function refreshAfterSync() {
  if (["home", "detail", "progression"].includes(state.view)) {
    const open = [...app.querySelectorAll("main details")].map(
      (element) => element.open,
    );
    render();
    const details = app.querySelectorAll("main details");
    if (details.length === open.length)
      details.forEach((element, index) => {
        element.open = open[index];
      });
  }
  if (state.view === "history")
    document.querySelector("#history-results").innerHTML = historyResults();
}

async function runSync() {
  if (!state.client || !state.user || !navigator.onLine) {
    refreshStatus();
    return;
  }
  if (activeSync) {
    await activeSync;
    if (pendingCount() && !state.syncError) return runSync();
    return;
  }
  const { client, scope, user } = state;
  state.sync = "syncing";
  state.syncError = "";
  refreshStatus();
  let failed = false;
  activeSync = (async () => {
    try {
      await synchronize(client, scope, user.id);
    } catch (error) {
      failed = true;
      if (state.scope === scope) state.syncError = readableSyncError(error);
    }
    if (state.scope === scope) {
      await loadWorkouts(scope);
      state.sync = failed ? "error" : "idle";
      refreshStatus();
      refreshAfterSync();
    }
  })();
  try {
    await activeSync;
  } finally {
    activeSync = null;
  }
  if (!failed && state.user && (state.scope !== scope || pendingCount()))
    void runSync();
}

// ---------------------------------------------------------------------------
// Click actions, keyed by data-action

async function startWorkout(draft) {
  // Repeat the last loads, or the next load once an increase is due.
  await beginWorkout(applyStartingWeights(state.workouts, draft));
}

function downloadBackup() {
  const backup = createBackup(state.workouts);
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `ember-workouts-${localDate()}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  toast("Backup exported.");
}

const actions = {
  async navigate(button) {
    if (button.dataset.view === state.view) return;
    await flushDraft();
    show(button.dataset.view);
  },
  filter(button) {
    state.filter = button.dataset.filter;
    render();
  },
  "progression-filter"(button) {
    state.progressionFilter = button.dataset.filter;
    render();
  },
  "chart-range"(button) {
    state.chartRange = button.dataset.range;
    const section = button.closest(".plan-progress");
    const { template, index } = section.dataset;
    section.querySelector(".plan-progress-body").outerHTML = planProgressBody(
      PLANS[template].exercises[Number(index)],
      template,
    );
  },
  detail(button) {
    state.detailId = button.dataset.id;
    show("detail");
  },

  start: (button) => startWorkout(newWorkout(button.dataset.template || null)),
  "start-kettlebell": () => startWorkout(newKettlebellWorkout()),
  resume: () => show("editor"),
  edit: () => beginWorkout(structuredClone(currentWorkout())),
  repeat: () => beginWorkout(repeatWorkout(currentWorkout())),

  "rest-start"(button) {
    const item = draftExercise(button);
    if (!restTimer.start(suggestedRest(item, state.draft.template), item.name))
      toast("Rest must be whole seconds from 1 to 3600.", true);
  },
  "rest-toggle": () => restTimer.toggle(),
  "rest-reset": () => restTimer.reset(),
  rir(button) {
    const item = draftExercise(button);
    const value = Number(button.dataset.value);
    const current =
      item.rir === "" || item.rir == null ? null : Number(item.rir);
    const selected = rirSelected(current, value);
    item.rir = selected ? "" : value;
    button.parentElement.querySelectorAll(".rir-choice").forEach((choice) => {
      choice.setAttribute(
        "aria-pressed",
        String(!selected && choice === button),
      );
    });
    scheduleDraft();
  },
  async "add-exercise"() {
    if (state.draft.exercises.length >= WORKOUT_LIMITS.exercises) {
      toast(
        `A workout can contain up to ${WORKOUT_LIMITS.exercises} exercises.`,
        true,
      );
      return;
    }
    state.draft.exercises.push(newExercise());
    await redrawDraft();
    document
      .querySelector(
        `[data-exercise="${state.draft.exercises.length - 1}"][data-field="name"]`,
      )
      .focus();
  },
  async "remove-exercise"(button) {
    const item = draftExercise(button);
    if (
      !(await confirmAction(
        "Remove exercise?",
        `Remove ${item.name || "this exercise"} and its sets from the draft?`,
        "Remove",
      ))
    )
      return;
    state.draft.exercises.splice(Number(button.dataset.index), 1);
    await redrawDraft();
  },
  async "add-set"(button) {
    const item = draftExercise(button);
    if (item.sets.length >= WORKOUT_LIMITS.sets) {
      toast(`An exercise can contain up to ${WORKOUT_LIMITS.sets} sets.`, true);
      return;
    }
    item.sets.push({
      id: uid(),
      reps: "",
      rightReps: "",
      weight: item.sets.at(-1)?.weight ?? "",
    });
    item.plannedSets = item.sets.length;
    await redrawCard(Number(button.dataset.index));
  },
  async "remove-set"(button) {
    const item = draftExercise(button);
    item.sets.splice(Number(button.dataset.set), 1);
    item.plannedSets = item.sets.length;
    await redrawCard(Number(button.dataset.index));
  },
  async discard() {
    if (
      !(await confirmAction(
        "Discard draft?",
        "This removes the session you have not saved yet.",
        "Discard",
      ))
    )
      return;
    restTimer.clear();
    state.draft = null;
    await flushDraft();
    state.view = "home";
    render();
  },
  async delete() {
    const item = currentWorkout();
    if (
      !(await confirmAction(
        "Delete workout?",
        `Delete ${item.name} from your history${state.user ? " and your account" : ""}?`,
        "Delete",
      ))
    )
      return;
    // Device workouts never sync, so they need no deletion marker.
    if (state.scope === "device") await removeWorkout(state.scope, item.id);
    else
      await saveWorkout(
        state.scope,
        { ...item, updated_at: new Date().toISOString() },
        true,
      );
    await loadWorkouts();
    state.view = "history";
    render();
    toast("Workout deleted.");
    void runSync();
  },

  "auth-mode"(button) {
    state.authMode = button.dataset.mode;
    render();
  },
  sync() {
    if (!navigator.onLine) {
      toast("You’re offline. Workouts will sync when you reconnect.");
      return;
    }
    void runSync();
    toast("Sync requested.");
  },
  async signout() {
    const { error } = await state.client.auth.signOut({ scope: "local" });
    if (error) throw error;
    await applySession(null);
    toast("Signed out. Account workouts remain in their own cache.");
  },
  async "copy-device"() {
    const scope = state.scope;
    const existing = new Set(state.workouts.map((item) => item.id));
    const additions = (await records("device")).filter(
      (row) => !row.deleted && !existing.has(row.id),
    );
    if (!additions.length) {
      toast("There are no new device workouts to copy.");
      return;
    }
    if (
      !(await confirmAction(
        "Copy device workouts?",
        `Add ${plural(additions.length, "workout")} to ${state.user.email}? Originals stay in device storage.`,
        "Copy workouts",
      ))
    )
      return;
    const updatedAt = () => new Date().toISOString();
    await addWorkouts(
      scope,
      additions.map((row) => ({ ...row.payload, updated_at: updatedAt() })),
      "Workouts copied.",
    );
  },
  export: downloadBackup,
  import: () => document.querySelector("#import-file").click(),
  async install() {
    if (!state.installPrompt) return;
    await state.installPrompt.prompt();
    await state.installPrompt.userChoice;
    state.installPrompt = null;
    render();
  },
};

// ---------------------------------------------------------------------------
// Form submissions, keyed by form id

const forms = {
  "workout-form": {
    message: "#form-error",
    async submit() {
      const workout = prepareWorkout(state.draft);
      await saveWorkout(state.scope, workout);
      restTimer.clear();
      state.draft = null;
      await flushDraft();
      await loadWorkouts();
      state.detailId = workout.id;
      show("detail");
      toast("Workout saved. Nice work.");
      void runSync();
    },
  },
  "config-form": {
    message: "#config-message",
    async submit(form) {
      const values = new FormData(form);
      const next = validateConfig(
        values.get("url").trim(),
        values.get("key").trim(),
      );
      localStorage.setItem("ember-cloud", JSON.stringify(next));
      state.config = next;
      await connect();
      render();
      toast("Connection saved. Sign in to sync your workouts.");
    },
  },
  "auth-form": {
    message: "#auth-message",
    async submit(form) {
      const values = new FormData(form);
      const credentials = {
        email: values.get("email").trim(),
        password: values.get("password"),
      };
      const result =
        state.authMode === "signup"
          ? await state.client.auth.signUp({
              ...credentials,
              options: {
                emailRedirectTo: new URL(
                  import.meta.env.BASE_URL,
                  location.href,
                ).href,
              },
            })
          : await state.client.auth.signInWithPassword(credentials);
      if (result.error) throw result.error;
      if (result.data.session) {
        await applySession(result.data.session);
        toast("You’re signed in.");
        return;
      }
      const message = document.querySelector("#auth-message");
      if (message)
        message.textContent =
          "Check your email to confirm your account, then return here and sign in.";
    },
  },
};

async function importBackup(element) {
  const file = element.files[0];
  const scope = state.scope;
  if (file.size > 15 * 1024 * 1024)
    throw new Error("Choose a backup smaller than 15 MB.");
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error("The file is not valid JSON.");
  }
  const existing = new Set(state.workouts.map((item) => item.id));
  const additions = validateBackup(data).filter(
    (item) => !existing.has(item.id),
  );
  if (!additions.length) {
    toast("All of these workouts are already in your journal.");
    element.value = "";
    return;
  }
  if (
    !(await confirmAction(
      "Import workouts?",
      `Add ${plural(additions.length, "workout")}? Existing entries will be kept.`,
      "Import",
    ))
  ) {
    element.value = "";
    return;
  }
  await addWorkouts(scope, additions, "Backup imported.");
}

// Copies a typed value into the draft and updates the parts of the editor that depend on it.
function updateDraftField(element) {
  if (element.classList.contains("exercise-name-input")) {
    // Names are single-line values; pasted line breaks become spaces.
    if (/[\r\n]/.test(element.value))
      element.value = element.value.replace(/[\r\n]+/g, " ");
    fitName(element);
  }
  const { exercise, set, field } = element.dataset;
  if (field === "weight" && element.value.includes(","))
    element.value = element.value.replaceAll(",", ".");
  if (exercise === undefined) state.draft[field] = element.value;
  else if (set !== undefined)
    state.draft.exercises[Number(exercise)].sets[Number(set)][field] =
      element.value;
  else {
    const item = state.draft.exercises[Number(exercise)];
    if (field === "name" && item.name !== element.value) item.guidance = "";
    item[field] = element.value;
    if (field === "name") refreshPlanNotes(element, item);
  }
  const count = document.querySelector("#draft-set-count");
  if (count) count.textContent = setCountText(state.draft);
}

function refreshPlanNotes(element, item) {
  const card = element.closest(".exercise-card");
  const current = card.querySelector(".guidance");
  const notes = planNotes(item, state.draft.template);
  if (current) current.outerHTML = notes;
  else
    card
      .querySelector(".exercise-card-top")
      .insertAdjacentHTML("afterend", notes);
}

// ---------------------------------------------------------------------------
// Events

app.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button || busy) return;
  const action = actions[button.dataset.action];
  if (!action) return;
  busy = true;
  try {
    await action(button);
  } catch (error) {
    toast(error.message || "Something went wrong. Please try again.", true);
  } finally {
    busy = false;
  }
});
app.addEventListener("keydown", (event) => {
  // Enter finishes a field instead of saving the workout; only Save submits.
  // Notes textareas keep Enter for line breaks; exercise names are single-line.
  if (
    event.key === "Enter" &&
    event.target.matches(
      "#workout-form input, #workout-form .exercise-name-input",
    )
  ) {
    event.preventDefault();
    event.target.blur();
  }
});
window.addEventListener("resize", () =>
  document.querySelectorAll(".exercise-name-input").forEach(fitName),
);
app.addEventListener("input", (event) => {
  const element = event.target;
  if (element.id === "history-search") {
    state.search = element.value;
    document.querySelector("#history-results").innerHTML = historyResults();
    return;
  }
  if (!state.draft || element.type === "checkbox") return;
  if (element.dataset.session) {
    state.draft.session ||= {};
    state.draft.session[element.dataset.session] = element.value;
  } else if (element.dataset.field) updateDraftField(element);
  else return;
  scheduleDraft();
});
app.addEventListener("change", async (event) => {
  const element = event.target;
  try {
    if (state.draft && element.type === "checkbox" && element.dataset.session) {
      state.draft.session ||= {};
      state.draft.session[element.dataset.session] = element.checked;
      scheduleDraft();
    }
    if (element.type === "checkbox" && element.dataset.field === "unilateral") {
      const item = state.draft.exercises[Number(element.dataset.exercise)];
      item.unilateral = element.checked;
      if (!item.unilateral)
        item.sets.forEach((set) => {
          set.rightReps = "";
        });
      await redrawCard(Number(element.dataset.exercise));
    }
    if (element.id === "import-file" && element.files[0])
      await importBackup(element);
  } catch (error) {
    toast(error.message, true);
    if (element.type === "file") element.value = "";
  }
});
app.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const handler = forms[form.id];
  if (busy || !handler) return;
  busy = true;
  const submit = form.querySelector('[type="submit"]');
  if (submit) submit.disabled = true;
  try {
    await handler.submit(form);
  } catch (error) {
    const target = document.querySelector(handler.message);
    if (target) {
      target.textContent = error.message;
      target.classList.add("error-text");
      target.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } else toast(error.message, true);
  } finally {
    busy = false;
    if (submit?.isConnected) submit.disabled = false;
  }
});
window.addEventListener("online", () => {
  refreshStatus();
  void runSync();
});
window.addEventListener("offline", refreshStatus);
window.addEventListener("focus", () => {
  if (state.user) void runSync();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && state.draft)
    void flushDraft().catch((error) => toast(error.message, true));
  if (document.visibilityState === "visible") {
    restTimer.tick();
    restTimer.requestWakeLock();
    if (state.user) void runSync();
  }
});
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  state.installPrompt = event;
  if (state.view === "settings") render();
});
window.addEventListener("appinstalled", () => {
  state.installPrompt = null;
  toast("Ember added to your home screen.");
});

async function init() {
  app.innerHTML = '<div class="loading">Opening your journal…</div>';
  try {
    await purgeDeviceDeletions();
    await loadWorkouts();
    state.draft = await getDraft(state.scope);
    render();
    if (state.config) {
      try {
        await connect();
      } catch (error) {
        state.client = null;
        toast(error.message, true);
      }
    }
    if ("serviceWorker" in navigator && import.meta.env.PROD) {
      navigator.serviceWorker
        .register(`${import.meta.env.BASE_URL}sw.js`, {
          scope: import.meta.env.BASE_URL,
        })
        .catch(() =>
          toast(
            "Offline installation is unavailable. You can still save workouts on this device.",
            true,
          ),
        );
    }
  } catch (error) {
    app.innerHTML = `<main class="main"><h1>Storage unavailable</h1><p>${escape(error.message)}</p><p>Open Ember in a browser that allows website storage, then reload.</p></main>`;
  }
}

void init();
