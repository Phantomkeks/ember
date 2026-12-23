import {
  analyzeProgression,
  exerciseProgress,
  exerciseHistory,
  progressionReport,
  progressionTarget,
  startingWeights,
} from "./progression.js";
import { lineChart, setsChart } from "./progress-chart.js";
import { RestTimer, restTimerMarkup, formatRest } from "./rest-timer.js";
import { routineSection, planNotes } from "./session.js";
import { nutritionSection } from "./nutrition.js";
import { exerciseIllustration } from "./exercise-illustrations.js";
import "./styles.css";
import {
  PLANS,
  PLATES,
  SMALL_STEPS,
  localDate,
  newWorkout,
  newExercise,
  newKettlebellWorkout,
  prepareWorkout,
  setCount,
  sortedWorkouts,
  supersetInfo,
  supersetLabel,
  validateBackup,
  uid,
  WORKOUT_LIMITS,
} from "./data.js";
import {
  records,
  saveWorkout,
  removeWorkout,
  purgeDeviceDeletions,
  getDraft,
  saveDraft,
} from "./storage.js";
import {
  validateConfig,
  makeClient,
  accountScope,
  synchronize,
} from "./cloud.js";

const icons = {
  barbell: '<path d="M6 5v14M18 5v14M3 8v8M21 8v8M6 12h12"/>',
  home: '<path d="m3 10 9-7 9 7v10H3Z"/><path d="M9 20v-7h6v7"/>',
  history: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/><path d="M12 7v5l3 2"/>',
  plan: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 10h6M9 14h6M9 18h4"/>',
  progression: '<path d="M4 20h16M5 15l5-5 4 3 6-9M16 4h4v4"/>',
  settings:
    '<path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  back: '<path d="M19 12H5m5-5-5 5 5 5"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
  cloud: '<path d="M6 18a4 4 0 0 1-.6-8A7 7 0 0 1 19 9a4.5 4.5 0 0 1 0 9H6Z"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
};
const icon = (name, className = "") =>
  `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.barbell}</svg>`;
const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
const dateText = (value) =>
  new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const app = document.querySelector("#app");
let config;
try {
  config = JSON.parse(localStorage.getItem("ember-cloud") || "null");
} catch {
  config = null;
}
if (
  !config &&
  import.meta.env.VITE_SUPABASE_URL &&
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
)
  config = {
    url: import.meta.env.VITE_SUPABASE_URL,
    key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  };
const state = {
  view: "home",
  config,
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
};
state.openNotes = new Map();
const restTimer = new RestTimer((name) => {
  // The editor shows completion itself; elsewhere a toast signals the end of rest.
  if (state.view !== "editor")
    toast((name ? name + ": " : "") + "Rest complete.");
});
let authSubscription,
  draftTimer,
  toastTimer,
  activeSync,
  sessionVersion = 0,
  busy = false;

function toast(message, error = false) {
  const element = document.querySelector("#toast");
  element.textContent = message;
  element.className = `visible${error ? " error" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(
    () => {
      element.className = "";
    },
    error ? 6500 : 3500,
  );
}

function confirmAction(title, message, label = "Continue") {
  const dialog = document.querySelector("#confirm-dialog");
  document.querySelector("#confirm-title").textContent = title;
  document.querySelector("#confirm-message").textContent = message;
  document.querySelector("#confirm-accept").textContent = label;
  return new Promise((resolve) => {
    const close = (answer) => {
      dialog.close();
      clean();
      resolve(answer);
    };
    const cancel = (event) => {
      event.preventDefault();
      close(false);
    };
    const yes = () => close(true),
      no = () => close(false);
    const clean = () => {
      document
        .querySelector("#confirm-accept")
        .removeEventListener("click", yes);
      document
        .querySelector("#confirm-cancel")
        .removeEventListener("click", no);
      dialog.removeEventListener("cancel", cancel);
    };
    document.querySelector("#confirm-accept").addEventListener("click", yes);
    document.querySelector("#confirm-cancel").addEventListener("click", no);
    dialog.addEventListener("cancel", cancel);
    dialog.showModal();
    document.querySelector("#confirm-cancel").focus();
  });
}

function connectionLabel() {
  if (!state.user) return "On this device";
  if (!navigator.onLine) return "Offline";
  if (state.sync === "syncing") return "Syncing";
  if (state.syncError) return "Sync needs attention";
  if (state.rows.some((row) => row.dirty)) return "Pending sync";
  return "Cloud connected";
}

function refreshStatus() {
  const status = document.querySelector("#connection-label");
  if (status) status.textContent = connectionLabel();
  const cloud = document.querySelector("#cloud-status");
  if (cloud)
    cloud.textContent =
      state.syncError ||
      (state.user
        ? `${connectionLabel()} · ${state.rows.filter((row) => row.dirty).length} pending changes`
        : "Workouts are saved on this device. Connect an account to sync.");
}

function navigation() {
  // While logging, the save bar is the only bottom bar; Back leaves the editor.
  if (state.view === "editor") return "";
  return `<nav class="bottom-nav" aria-label="Main navigation">${[
    ["home", "home", "Today"],
    ["history", "history", "History"],
    ["plan", "plan", "Plan"],
    ["progression", "progression", "Progression"],
    ["settings", "settings", "Settings"],
  ]
    .map(
      ([view, name, label]) =>
        `<button data-action="navigate" data-view="${view}" class="nav-item ${state.view === view || (view === "history" && state.view === "detail") ? "active" : ""}" ${state.view === view ? 'aria-current="page"' : ""}>${icon(name)}<span>${label}</span></button>`,
    )
    .join("")}</nav>`;
}

function render() {
  app
    .querySelectorAll(".exercise-notes")
    .forEach((element) =>
      state.openNotes.set(element.dataset.exerciseId, element.open),
    );
  app.innerHTML = `<header class="app-header"><button class="brand" data-action="navigate" data-view="home" aria-label="Ember home"><span class="brand-mark">${icon("barbell")}</span><span class="brand-name">ember<span>WORKOUT JOURNAL</span></span></button><button class="connection" data-action="navigate" data-view="settings"><span class="status-dot ${state.user && !state.syncError ? "connected" : ""}"></span><span id="connection-label">${connectionLabel()}</span></button></header><main id="main" class="main ${state.view === "editor" ? "editor-main" : ""}">${(
    {
      home: homePage,
      history: historyPage,
      progression: progressionPage,
      plan: planPage,
      settings: settingsPage,
      editor: editorPage,
      detail: detailPage,
    }[state.view] || homePage
  )()}</main>${navigation()}`;
  if (state.view === "editor" && state.draft) {
    restTimer.mount(state.scope, state.draft.id);
    document.querySelectorAll(".exercise-name-input").forEach(fitName);
  } else restTimer.unmount();
}

// Exercise names wrap onto extra lines instead of being cut off.
function fitName(element) {
  element.style.height = "auto";
  // scrollHeight excludes the border, which border-box sizing includes.
  element.style.height =
    element.scrollHeight + element.offsetHeight - element.clientHeight + "px";
}

function workoutRow(workout) {
  return `<button class="workout-row" data-action="detail" data-id="${escape(workout.id)}"><span class="workout-letter ${workout.template === "B" ? "letter-b" : ""}">${escape(workout.template || "•")}</span><span class="row-info"><strong>${escape(workout.name)}</strong><span>${escape(dateText(workout.workout_date))} <span class="dot-separator">·</span> ${plural(workout.exercises.length, "exercise")} <span class="dot-separator">·</span> ${plural(setCount(workout), "set")}</span></span>${icon("chevron")}</button>`;
}

function homePage() {
  const sorted = sortedWorkouts(state.workouts);
  const last = sorted.find((item) => item.template);
  const next = last?.template === "A" ? "B" : "A";
  const monday = new Date();
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const thisWeek = state.workouts.filter(
    (workout) =>
      workout.workout_date >= localDate(monday) &&
      workout.workout_date <= localDate(),
  );
  return `<section class="page-intro"><p class="eyebrow">${escape(
    new Date().toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
    }),
  )}</p><h1>Make every<br>set count<span class="orange">.</span></h1></section>
    <div class="home-grid"><section class="routine-section"><div class="section-heading"><h2>Your next session</h2></div>
    ${state.draft ? `<button class="resume-banner" data-action="resume"><span>${icon("clock")} Continue ${escape(state.draft.name || "your workout")}<small>Your draft is saved on this device</small></span>${icon("arrow")}</button>` : ""}
    <div class="template-grid">${["A", "B"].map((key) => `<button class="template-card ${key === next ? "recommended" : ""}" data-action="start" data-template="${key}"><span class="template-top"><span class="micro-label">${key === next ? "UP NEXT" : "ALTERNATE"}</span>${icon("arrow")}</span><span class="template-letter">${key}</span><span class="template-title">${PLANS[key].subtitle}</span><span class="template-meta">${PLANS[key].exercises.length} exercises · ${PLANS[key].exercises.reduce((total, item) => total + item.sets, 0)} sets</span><span class="template-cta">Start Workout ${key} ${icon("plus")}</span></button>`).join("")}</div>
    <button class="button full-width kettlebell-button" data-action="start-kettlebell">${icon("plus")} Short Kettlebell Workout · 16 kg</button>
    <button class="button secondary full-width custom-button" data-action="start">${icon("plus")} Create a custom workout</button></section>
    <section class="journal-section"><div class="stats-grid"><div class="stat"><span class="micro-label">THIS WEEK</span><strong>${thisWeek.length}<span>/ 3</span></strong><span>workouts</span></div><div class="stat"><span class="micro-label">TOTAL LOGGED</span><strong>${state.workouts.length}</strong><span>workouts</span></div><div class="stat"><span class="micro-label">WEEK SETS</span><strong>${thisWeek.reduce((total, item) => total + setCount(item), 0)}</strong><span>working sets</span></div></div><div class="section-heading"><h2>Recent workouts</h2><button class="text-button" data-action="navigate" data-view="history">View all ${icon("arrow")}</button></div>${sorted.length ? `<div class="workout-list">${sorted.slice(0, 4).map(workoutRow).join("")}</div>` : `<div class="empty-state"><span class="empty-icon">${icon("barbell")}</span><h3>Your story starts here.</h3><p>Start a workout and log your first set.<br>We’ll keep the history for you.</p></div>`}</section></div>`;
}

function historyPage() {
  return `<section class="page-intro compact"><h1>Workout history<span class="orange">.</span></h1></section><div class="history-tools"><label class="search-box">${icon("search")}<input id="history-search" type="search" placeholder="Search workouts or exercises" aria-label="Search workouts or exercises" value="${escape(state.search)}"></label><div class="segmented filter-control" role="group" aria-label="Filter workouts">${[
    ["all", "All"],
    ["A", "A"],
    ["B", "B"],
    ["custom", "Custom"],
  ]
    .map(
      ([key, label]) =>
        `<button data-action="filter" data-filter="${key}" class="${state.filter === key ? "selected" : ""}" aria-pressed="${state.filter === key}">${label}</button>`,
    )
    .join(
      "",
    )}</div></div><div id="history-results">${historyResults()}</div><button class="button primary history-add" data-action="start">${icon("plus")} New workout</button>`;
}

function historyResults() {
  const query = state.search.trim().toLowerCase();
  const matches = sortedWorkouts(state.workouts).filter(
    (workout) =>
      (state.filter === "all" ||
        (workout.template || "custom") === state.filter) &&
      (!query ||
        workout.name.toLowerCase().includes(query) ||
        workout.exercises.some((item) =>
          item.name.toLowerCase().includes(query),
        )),
  );
  return matches.length
    ? `<p class="helper result-count">${plural(matches.length, "workout")}</p><div class="workout-list">${matches.map(workoutRow).join("")}</div>`
    : `<div class="empty-state"><span class="empty-icon">${icon("history")}</span><h3>${state.workouts.length ? "No matching workouts." : "A fresh start."}</h3><p>${state.workouts.length ? "Try a different search or filter." : "Your saved workouts will appear here."}</p></div>`;
}

function progressionPage() {
  const report = progressionReport(state.workouts);
  // Exercises that need a change come first, then the order of the workout.
  const urgent = [
    "increase",
    "consider",
    "reduce",
    "stalled",
    "variation",
    "band",
  ];
  const position = (entry) => {
    const index = (PLANS[entry.template]?.exercises || []).findIndex(
      (item) => item.name.toLowerCase() === entry.name.toLowerCase(),
    );
    return index < 0 ? 999 : index;
  };
  const cards = report
    .filter(
      (entry) =>
        state.progressionFilter === "all" ||
        (entry.template || "custom") === state.progressionFilter,
    )
    .sort(
      (a, b) =>
        urgent.includes(b.analysis.status) -
          urgent.includes(a.analysis.status) ||
        (a.template || "~").localeCompare(b.template || "~") ||
        position(a) - position(b) ||
        a.name.localeCompare(b.name),
    );
  const filters = [
    ["all", "All"],
    ["A", "A"],
    ["B", "B"],
    ["custom", "Custom"],
  ]
    .map(
      ([key, label]) =>
        '<button data-action="progression-filter" data-filter="' +
        key +
        '" class="' +
        (state.progressionFilter === key ? "selected" : "") +
        '" aria-pressed="' +
        (state.progressionFilter === key) +
        '">' +
        label +
        "</button>",
    )
    .join("");
  return (
    '<section class="page-intro compact"><h1>Progression<span class="orange">.</span></h1></section><details class="panel reference-card progression-guide"><summary>How progressive overload works</summary><div><p><strong>Build reps.</strong> Keep your resistance and planned sets steady. Aim for one more total rep across your sets, within the target range and with controlled technique.</p><p><strong>Increase resistance.</strong> Reach the upper rep target on every set in two consecutive sessions on different days at the same resistance. In both, finish the last set with at least 1 rep in reserve (RIR): you could do at least one more controlled rep. Then try the smallest suitable weight increase, a stronger band or a harder variation.</p><p><strong>Repeat the cycle.</strong> Start near the lower end of your rep range and build up again. Keep your planned set count. Consider an extra set only if progress has stalled across several sessions, recovery is good and you want more training volume. Change one thing at a time.</p><p><strong>Example: 3 × 8–12.</strong> Reach 12 reps on all three sets, repeat at the same resistance on another day, then increase resistance and build from about 8 reps per set.</p></div></details><div class="segmented progression-filters" role="group" aria-label="Filter progression">' +
    filters +
    "</div>" +
    (cards.length
      ? '<div class="progression-grid">' +
        cards.map(progressionCard).join("") +
        "</div>"
      : '<section class="panel empty-state"><span class="empty-icon">' +
        icon("history") +
        "</span><h2>" +
        (report.length
          ? "No exercises for this filter."
          : "Start your progression history.") +
        "</h2><p>" +
        (report.length
          ? "Choose another filter to see your exercise recommendations."
          : "Save a workout with your actual reps to get a target for next time.") +
        "</p>" +
        (report.length
          ? ""
          : '<p class="helper progression-explanation">Progressive overload means gradually increasing the challenge as you get stronger. Build reps first, then increase resistance.</p>') +
        "</section>")
  );
}

function progressCharts(name, progress) {
  return (
    '<div class="progress-charts">' +
    [setsChart, lineChart]
      .map((chart) => chart(progress.series, { ...progress, name, dateText }))
      .join("") +
    "</div>"
  );
}

const CHART_RANGES = [
  ["recent", "Last 12", 12],
  ["all", "All", Infinity],
];

// The part of a Plan progress section that the range toggle redraws in place, so the
// open sections around it stay open.
function planProgressBody(item, template) {
  const limit = CHART_RANGES.find(([key]) => key === state.chartRange)[2];
  const progress = exerciseProgress(state.workouts, item, template, limit);
  const count = progress.total;
  return (
    '<div class="plan-progress-body">' +
    (count > CHART_RANGES[0][2]
      ? '<div class="segmented chart-range" role="group" aria-label="Sessions shown">' +
        CHART_RANGES.map(
          ([key, label]) =>
            '<button data-action="chart-range" data-range="' +
            key +
            '" class="' +
            (state.chartRange === key ? "selected" : "") +
            '" aria-pressed="' +
            (state.chartRange === key) +
            '">' +
            label +
            "</button>",
        ).join("") +
        "</div>"
      : "") +
    (count >= 2
      ? progressCharts(item.name, progress)
      : '<p class="helper">' +
        (count
          ? "Log one more session to see a chart."
          : "Log 2 sessions to see a chart.") +
        "</p>") +
    "</div>"
  );
}

// Collapsed by default so the Plan page reads the same until you ask for the chart.
function planProgress(item, template, index) {
  const count = exerciseProgress(state.workouts, item, template).total;
  return (
    '<details class="plan-progress" data-template="' +
    template +
    '" data-index="' +
    index +
    '"><summary>' +
    icon("progression") +
    '<span class="plan-progress-title">Progress chart</span><span class="plan-progress-count">' +
    (count ? plural(count, "session") : "No sessions yet") +
    "</span>" +
    icon("chevron", "plan-progress-chevron") +
    "</summary>" +
    planProgressBody(item, template) +
    "</details>"
  );
}

// One compact card per exercise: status and latest result up front, the full
// advice and history one tap away.
function progressionCard(entry) {
  const advice = entry.analysis;
  const resistance = (exercise) => {
    const weights = [...new Set(exercise.sets.map((set) => set.weight))];
    return exercise.equipment === "band" || /\bband\b/i.test(exercise.name)
      ? "Band"
      : weights.length === 1 && weights[0] === 0
        ? "Bodyweight"
        : weights.join(" / ") + " kg";
  };
  const reps = (exercise) =>
    exercise.sets
      .map((set) => set.reps + (exercise.unilateral ? "/" + set.rightReps : ""))
      .join(" · ");
  const latest = advice.history[0]?.exercise;
  const recent = advice.history
    .map(({ workout, exercise }) => {
      const rir =
        exercise.rir !== "" && exercise.rir != null
          ? " · RIR " + exercise.rir
          : "";
      return (
        '<li><button data-action="detail" data-id="' +
        escape(workout.id) +
        '"><span>' +
        escape(dateText(workout.workout_date)) +
        "</span><strong>" +
        escape(resistance(exercise)) +
        "</strong><small>" +
        escape(reps(exercise) + " reps" + rir) +
        "</small></button></li>"
      );
    })
    .join("");
  const tone =
    advice.status === "increase"
      ? "ready"
      : ["reduce", "stalled"].includes(advice.status)
        ? "caution"
        : "";
  return (
    '<section class="panel progression-card ' +
    tone +
    '" aria-label="' +
    escape(entry.name + " progression") +
    '"><div class="progression-row"><div><span class="micro-label">' +
    escape(entry.template ? "WORKOUT " + entry.template : "CUSTOM") +
    (advice.bounds
      ? " · " +
        advice.planned +
        " × " +
        advice.bounds.lower +
        "–" +
        advice.bounds.upper
      : "") +
    "</span><h2>" +
    escape(entry.name) +
    '</h2></div><p class="progression-latest">' +
    (latest
      ? "<strong>" +
        escape(resistance(latest)) +
        "</strong><small>" +
        escape(reps(latest)) +
        "</small>"
      : "") +
    '</p></div><h3 class="progression-status">' +
    escape(advice.title) +
    "</h3>" +
    '<details class="progression-more"><summary>Details</summary><div class="progression-advice"><p>' +
    escape(advice.message) +
    "</p>" +
    (advice.steps.length
      ? '<ul class="progression-steps">' +
        advice.steps.map((step) => "<li>" + escape(step) + "</li>").join("") +
        "</ul>"
      : "") +
    '</div><p class="micro-label recent-progress-label">RECENT RESULTS</p><ol class="progression-results">' +
    recent +
    "</ol></details></section>"
  );
}

function editorPage() {
  const draft = state.draft;
  if (!draft) {
    state.view = "home";
    return homePage();
  }
  return `<div class="editor-heading"><button class="text-button back-button" data-action="navigate" data-view="home">${icon("back")} Back</button><span class="draft-status sr-only" id="draft-status" role="status">Draft saved on this device</span></div><form id="workout-form" novalidate><section class="workout-basics"><p class="eyebrow">${draft.template ? `PLAN ${draft.template}` : "CUSTOM"}</p><div class="basics-row"><label class="workout-title"><span class="sr-only">Workout name</span><input name="workout-name" data-field="name" value="${escape(draft.name)}" placeholder="Workout name" maxlength="160" required autocomplete="off"></label><label class="workout-day"><span class="sr-only">Day</span><input name="workout-date" type="date" data-field="workout_date" value="${escape(draft.workout_date)}" required></label></div></section>${restTimerMarkup}${routineSection("warmup", draft, true)}<p class="helper logging-helper">Blank sets are skipped. Kg per dumbbell; 0 kg for bodyweight or bands.</p><div class="exercise-list">${draft.exercises.map(exerciseCard).join("")}</div><button type="button" class="button secondary full-width add-exercise" data-action="add-exercise">${icon("plus")} Add exercise</button>${routineSection("cardio", draft, true)}${routineSection("cooldown", draft, true)}<p id="form-error" class="form-message error-text" role="alert"></p><div class="save-bar"><div><strong id="draft-set-count">${plural(setCount(draft), "set")} logged</strong></div><button type="submit" class="button primary">${icon("check")} Save workout</button></div></form><button class="text-button danger discard-button" data-action="discard">Discard draft</button>`;
}

function planExercise(item, pair, key, index) {
  return `<details class="plan-exercise${pair ? ` superset superset-${pair.position === 1 ? "first" : "second"}` : ""}"><summary><span>${pair ? `<span class="superset-label">${escape(supersetLabel(pair))}</span>` : ""}<strong>${escape(item.name)}</strong><small>${escape(item.range)} reps · ${item.equipment === "band" ? "Band resistance" : item.weight === 0 ? "Bodyweight" : `${item.weight} kg`}</small></span><span class="plan-set-count">${item.sets}</span></summary>${exerciseIllustration(item.name, key)}<p>${escape(item.note)}</p><p class="helper">${item.superset && item.rest < item.pairRest ? `Superset: go straight to ${escape(item.superset)}` : `${item.superset ? "Superset: rest" : "Suggested rest:"} ${formatRest(item.rest)}${item.unilateral ? " after both sides" : ""}`}.</p>${planProgress(item, key, index)}</details>`;
}

function exerciseCard(item, index) {
  const pair = supersetInfo(state.draft.exercises, index, state.draft.template);
  const source = PLANS[state.draft.template]?.exercises.find(
    (entry) => entry.name === item.name,
  );
  const suggestedRest = Number(item.suggestedRest) || source?.rest || 90;
  const label = escape(item.name || `Exercise ${index + 1}`);
  const rir = item.rir === "" || item.rir == null ? null : Number(item.rir);
  // Reps left on the last set; progression needs it before suggesting more weight.
  const rirChoices = [0, 1, 2, 3]
    .map(
      (value) =>
        `<button type="button" class="rir-choice" data-action="rir" data-index="${index}" data-value="${value}" aria-pressed="${rir !== null && (value === 3 ? rir >= 3 : rir === value)}">${value === 3 ? "3+" : value}</button>`,
    )
    .join("");
  // Same matching as progression: same plan, sides and equipment, not after this session's date.
  const previous = item.name.trim()
    ? exerciseHistory(state.workouts, item, state.draft.template, {
        excludeId: state.draft.id,
        beforeDate: state.draft.workout_date,
      })[0]?.exercise
    : null;
  const prefix = `exercise-${index}`;
  const advice = item.name.trim()
    ? analyzeProgression(
        state.workouts,
        progressionTarget(item, state.draft.template),
        state.draft.template,
        { excludeId: state.draft.id, beforeDate: state.draft.workout_date },
      )
    : null;
  // "Build reps" is the normal case and needs no extra line.
  const target =
    advice && !["new", "unknown", "build"].includes(advice.status)
      ? `<details class="next-target"><summary>Next: ${escape(advice.title)}</summary><p>${escape(advice.message)}</p>${advice.steps.map((step) => `<p>${escape(step)}</p>`).join("")}</details>`
      : "";
  return `<section class="panel exercise-card${pair ? ` superset superset-${pair.position === 1 ? "first" : "second"}` : ""}" data-exercise-card="${index}">${pair ? `<p class="superset-label">${escape(supersetLabel(pair))}</p>` : ""}<div class="exercise-card-top"><span class="exercise-number">${String(index + 1).padStart(2, "0")}</span><label class="exercise-name-label"><span class="sr-only">Exercise ${index + 1} name</span><textarea class="exercise-name-input" rows="1" data-exercise="${index}" data-field="name" placeholder="Exercise name" maxlength="160" autocomplete="off" enterkeyhint="done" required>${escape(item.name)}</textarea></label><button type="button" class="icon-button muted" data-action="remove-exercise" data-index="${index}" aria-label="Remove exercise ${index + 1}">${icon("trash")}</button></div>${item.range || previous ? `<p class="exercise-meta">${item.range ? `<span>${escape(item.range)} reps</span>` : ""}${previous ? `<span class="previous-result">Last time ${escape(previous.sets.map((set) => `${set.reps}${previous.unilateral ? "/" + set.rightReps : ""} × ${set.weight} kg`).join(" · "))}</span>` : ""}</p>` : ""}${target}${planNotes(item, state.draft.template)}<div class="set-table ${item.unilateral ? "unilateral" : ""}"><div class="set-table-header"><span>SET</span><span>KG</span><span>${item.unilateral ? "LEFT" : "REPS"}</span>${item.unilateral ? "<span>RIGHT</span>" : ""}<span></span></div>${item.sets.map((set, setIndex) => `<div class="set-row"><span class="set-number">${setIndex + 1}</span><input aria-label="${escape(item.name || `Exercise ${index + 1}`)} set ${setIndex + 1} weight" type="text" inputmode="decimal" autocomplete="off" placeholder="0" data-exercise="${index}" data-set="${setIndex}" data-field="weight" value="${escape(set.weight)}"><input aria-label="${escape(item.name || `Exercise ${index + 1}`)} set ${setIndex + 1} ${item.unilateral ? "left reps" : "reps"}" type="number" inputmode="numeric" min="1" max="1000" step="1" placeholder="${escape(item.range?.split(" / ")[0] || "Reps")}" data-exercise="${index}" data-set="${setIndex}" data-field="reps" value="${escape(set.reps)}">${item.unilateral ? `<input aria-label="${escape(item.name || `Exercise ${index + 1}`)} set ${setIndex + 1} right reps" type="number" inputmode="numeric" min="1" max="1000" step="1" placeholder="Reps" data-exercise="${index}" data-set="${setIndex}" data-field="rightReps" value="${escape(set.rightReps)}">` : ""}${setIndex === item.sets.length - 1 && item.sets.length > 1 ? `<button type="button" class="icon-button remove-set" data-action="remove-set" data-index="${index}" data-set="${setIndex}" aria-label="Remove set ${setIndex + 1} from exercise ${index + 1}">×</button>` : "<span></span>"}</div>`).join("")}</div><div class="rir-row" role="group" aria-label="${label} reps left on last set"><span class="micro-label">REPS LEFT</span><div class="rir-choices">${rirChoices}</div></div><div class="card-actions"><button type="button" class="text-button add-set" data-action="add-set" data-index="${index}">${icon("plus")} Add set</button><button type="button" class="text-button exercise-rest" data-action="rest-start" data-index="${index}" aria-label="${pair?.position === 1 ? `Start switch to ${escape(pair.partner)}` : `Start rest for ${escape(item.name || `Exercise ${index + 1}`)}`}">${icon("clock")} ${pair?.position === 1 ? "Switch" : "Rest"} ${formatRest(suggestedRest)}</button></div><details class="exercise-notes" data-exercise-id="${escape(item.id)}" ${(state.openNotes.get(item.id) ?? Boolean(item.comment)) ? "open" : ""}><summary>Notes & details</summary><div class="notes-content"><label>Exercise comment<textarea id="${prefix}-comment" data-exercise="${index}" data-field="comment" rows="2" maxlength="10000" placeholder="Variation, technique, assisted reps…">${escape(item.comment)}</textarea></label>${source ? "" : `<label>Target rep range <span class="optional">optional</span><input data-exercise="${index}" data-field="range" value="${escape(item.range)}" maxlength="40" placeholder="e.g. 8–12"></label><label class="checkbox-label"><input type="checkbox" data-exercise="${index}" data-field="unilateral" ${item.unilateral ? "checked" : ""}> Log left and right reps separately</label>`}</div></details></section>`;
}

function detailPage() {
  const workout = state.workouts.find((item) => item.id === state.detailId);
  if (!workout) return "<p>Workout not found.</p>";
  return `<button class="text-button back-button" data-action="navigate" data-view="history">${icon("back")} History</button><section class="page-intro compact"><p class="eyebrow">${escape(dateText(workout.workout_date))}</p><h1>${escape(workout.name)}<span class="orange">.</span></h1><p class="intro-copy">${plural(workout.exercises.length, "exercise")} · ${plural(setCount(workout), "working set")}</p></section><div class="detail-actions"><button class="button primary" data-action="repeat">${icon("plus")} Repeat workout</button><button class="button secondary" data-action="edit">Edit</button></div>${workout.comment ? `<section class="panel saved-notes"><p class="micro-label">WORKOUT NOTES</p><p class="preserve-lines">${escape(workout.comment)}</p></section>` : ""}${routineSection("warmup", workout)}<div class="saved-exercises">${workout.exercises.map((item, index) => `<section class="panel saved-exercise"><h2><span class="orange">${String(index + 1).padStart(2, "0")}</span> ${escape(item.name)}</h2>${planNotes(item, workout.template)}<div class="saved-sets">${item.sets.map((set, setIndex) => `<div><span>Set ${setIndex + 1}</span><strong>${escape(set.reps)}${item.unilateral ? ` L / ${escape(set.rightReps)} R` : ""} <span>reps</span></strong><strong>${item.equipment === "band" ? "Band resistance" : set.weight === 0 ? "Bodyweight" : `${escape(set.weight)} <span>kg</span>`}</strong></div>`).join("")}</div>${item.rir !== "" || item.rest !== "" ? `<p class="saved-metrics">${item.rir !== "" ? `Last-set RIR: ${escape(item.rir)}` : ""}${item.rir !== "" && item.rest !== "" ? " · " : ""}${item.rest !== "" ? `Rest: ${formatRest(item.rest)}` : ""}</p>` : ""}${item.comment ? `<p class="preserve-lines exercise-saved-comment">${escape(item.comment)}</p>` : ""}</section>`).join("")}</div>${routineSection("cardio", workout)}${routineSection("cooldown", workout)}<button class="text-button danger delete-workout" data-action="delete">${icon("trash")} Delete workout</button>`;
}

function planPage() {
  return `<section class="page-intro compact"><h1>A plan to<br>grow with<span class="orange">.</span></h1></section><section class="panel schedule-panel"><div><h2>Three days. Keep alternating.</h2><p>Train Monday, Wednesday and Friday, with at least one rest day between strength sessions.</p></div><div class="schedule"><span></span><span>MON</span><span>WED</span><span>FRI</span><span>Week 1</span><strong>A</strong><strong>B</strong><strong>A</strong><span>Week 2</span><strong>B</strong><strong>A</strong><strong>B</strong></div></section><div class="plan-grid">${["A", "B"].map((key) => `<section class="panel plan-card"><div class="plan-card-heading"><span class="workout-letter ${key === "B" ? "letter-b" : ""}">${key}</span><div><h2>Workout ${key}</h2><p>${PLANS[key].subtitle}</p></div></div><div class="plan-table-header"><span>EXERCISE</span><span>SETS</span></div>${PLANS[key].exercises.map((item, index, list) => planExercise(item, supersetInfo(list, index, key), key, index)).join("")}</section>`).join("")}</div><div class="plan-reference">${routineSection("warmup", null)}${routineSection("cardio", null)}${routineSection("cooldown", null)}${nutritionSection()}<details class="panel reference-card"><summary>Reference</summary><div><h3>Effort, rest & progression</h3><p>Keep most working sets at 1–3 reps in reserve (RIR); start new movements near 3 RIR. Use controlled technique and take enough rest to maintain performance.</p><p>When every set reaches the top of its rep range with at least 1 RIR on the last set, repeat that result at the next appearance. Then increase by the smallest balanced increment and rebuild from the lower end.</p><p>The smallest balanced increase with your plates is 2.5 kg per dumbbell. Lateral raises, rear-delt flies, curls and triceps extensions use 1.25 kg steps instead: one extra 1.25 kg plate on one end. Progress reps first if a jump is too large. Arm and shoulder exercises can extend toward 20–25 controlled reps.</p><p>Use the same load and reps on both sides for unilateral exercises. Tap the reps left on your last set under each exercise.</p><h3>Dumbbell plate guide</h3><p>Each unloaded dumbbell is 2.4 kg including its collars. Loads are per dumbbell. Match the plates on both ends and, for a pair, all four ends.</p><div class="plate-table"><div><strong>Per dumbbell</strong><strong>Plates on each end (kg)</strong></div>${PLATES.map(([weight, plates]) => `<div><span>${weight} kg</span><span>${plates}</span></div>`).join("")}</div><p>Small steps for isolation lifts: one end carries an extra 1.25 kg plate. Put it on the same end of both dumbbells.</p><div class="plate-table"><div><strong>Per dumbbell</strong><strong>Plates: heavier end | other end (kg)</strong></div>${SMALL_STEPS.map(([weight, plates]) => `<div><span>${weight} kg</span><span>${plates}</span></div>`).join("")}</div><p class="helper">Inventory: 4 × 1.25 kg, 4 × 2.5 kg, 8 × 5 kg.</p></div></details></div>`;
}

function settingsPage() {
  return `<section class="page-intro compact"><h1>Make it yours<span class="orange">.</span></h1></section><div class="settings-grid"><section class="panel settings-card"><div class="settings-title">${icon("cloud")}<h2>Cloud & account</h2></div><p id="cloud-status" class="helper ${state.syncError ? "error-text" : ""}">${escape(state.syncError || (state.user ? `${connectionLabel()} · ${state.rows.filter((row) => row.dirty).length} pending changes` : "Workouts are saved on this device. Connect an account to sync."))}</p>${state.user ? `<div class="account-card"><span class="account-avatar">${escape((state.user.email || "U")[0].toUpperCase())}</span><div><strong>Signed in</strong><span>${escape(state.user.email)}</span></div></div><div class="settings-buttons"><button class="button primary" data-action="sync">${icon("cloud")} Sync now</button><button class="button secondary" data-action="signout">Sign out</button></div><button class="text-button copy-device-button" data-action="copy-device">Copy device workouts to this account ${icon("arrow")}</button><p class="helper">Account workouts and unsigned device workouts are kept separately.</p>` : state.client ? `<div class="segmented auth-tabs" role="group" aria-label="Account action"><button data-action="auth-mode" data-mode="signin" class="${state.authMode === "signin" ? "selected" : ""}">Sign in</button><button data-action="auth-mode" data-mode="signup" class="${state.authMode === "signup" ? "selected" : ""}">Create account</button></div><form id="auth-form"><label>Email<input type="email" name="email" autocomplete="email" required placeholder="you@example.com"></label><label>Password<input type="password" name="password" autocomplete="${state.authMode === "signin" ? "current-password" : "new-password"}" minlength="8" required placeholder="At least 8 characters"></label><button class="button primary full-width" type="submit">${state.authMode === "signin" ? "Sign in" : "Create account"}</button><p id="auth-message" class="form-message" role="status"></p></form>` : '<p class="settings-description">Add your Supabase project below, then sign in to keep your workouts backed up and available on your other devices.</p>'}${state.user ? "" : `<details class="connection-settings ${state.config ? "configured" : ""}" ${state.config ? "" : "open"}><summary>${state.config ? "Change connection" : "Supabase connection"}</summary><form id="config-form"><label>Project URL<input name="url" type="url" placeholder="https://your-project.supabase.co" value="${escape(state.config?.url || "")}" required></label><label>Publishable key / public anon key<input name="key" type="password" autocomplete="off" placeholder="sb_publishable_…" value="${escape(state.config?.key || "")}" required></label><p class="helper">Find these in Supabase → Project Settings → API. Run the included database schema first. Use a browser-safe key; never a secret or service_role key.</p><button type="submit" class="button secondary full-width">Save connection</button><p id="config-message" class="form-message" role="status"></p></form></details>`}</section><div><section class="panel settings-card"><div class="settings-title">${icon("download")}<h2>Keep a backup</h2></div><p class="settings-description">Export your saved workouts as JSON. Import an Ember backup to restore them. Existing entries with the same ID are kept.</p><div class="settings-buttons"><button class="button secondary" data-action="export">Export JSON</button><button class="button secondary" data-action="import">Import JSON</button></div><input type="file" id="import-file" accept=".json,application/json" hidden><p class="helper">${state.workouts.length} saved workout${state.workouts.length === 1 ? "" : "s"} in ${state.user ? "this account" : "device storage"}.</p></section><section class="panel settings-card"><div class="settings-title">${icon("barbell")}<h2>Ember on your phone</h2></div><p class="settings-description">Add Ember to your home screen for quick access and offline workout logging.</p>${state.installPrompt ? '<button class="button primary" data-action="install">Install Ember</button>' : '<p class="helper install-instructions"><strong>iPhone:</strong> Open in Safari → Share → Add to Home Screen.<br><strong>Android:</strong> Browser menu → Install app / Add to Home screen.</p>'}</section></div></div>`;
}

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
  state.view = "editor";
  render();
  window.scrollTo(0, 0);
}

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

async function runSync() {
  if (!state.client || !state.user || !navigator.onLine) {
    refreshStatus();
    return;
  }
  if (activeSync) {
    await activeSync;
    if (state.rows.some((row) => row.dirty) && !state.syncError)
      return runSync();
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
      if (["home", "detail", "progression"].includes(state.view)) {
        // A background sync must not collapse what the user has expanded.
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
  })();
  try {
    await activeSync;
  } finally {
    activeSync = null;
  }
  if (
    !failed &&
    state.user &&
    (state.scope !== scope || state.rows.some((row) => row.dirty))
  )
    void runSync();
}

async function handleAction(button) {
  const action = button.dataset.action;
  if (action === "progression-filter") {
    state.progressionFilter = button.dataset.filter;
    render();
    return;
  }
  if (action === "rest-start") {
    const item = state.draft.exercises[Number(button.dataset.index)];
    const seconds =
      Number(item.suggestedRest) ||
      PLANS[state.draft.template]?.exercises.find(
        (source) => source.name === item.name,
      )?.rest ||
      90;
    if (!restTimer.start(seconds, item.name))
      toast("Rest must be whole seconds from 1 to 3600.", true);
    return;
  }
  if (action === "rir") {
    const item = state.draft.exercises[Number(button.dataset.index)];
    const value = Number(button.dataset.value);
    const current =
      item.rir === "" || item.rir == null ? null : Number(item.rir);
    const selected =
      current !== null && (value === 3 ? current >= 3 : current === value);
    item.rir = selected ? "" : value;
    button.parentElement.querySelectorAll(".rir-choice").forEach((choice) => {
      choice.setAttribute(
        "aria-pressed",
        String(!selected && choice === button),
      );
    });
    scheduleDraft();
    return;
  }
  if (action === "rest-toggle") {
    restTimer.toggle();
    return;
  }
  if (action === "rest-reset") {
    restTimer.reset();
    return;
  }
  if (action === "navigate" && button.dataset.view === state.view) return;
  if (action === "navigate") {
    await flushDraft();
    state.view = button.dataset.view;
    render();
    window.scrollTo(0, 0);
  }
  if (action === "start-kettlebell") {
    const draft = newKettlebellWorkout();
    // Repeat last kettlebell loads, or the next load once an increase is due.
    for (const item of draft.exercises) {
      const weights = startingWeights(state.workouts, item, null);
      if (weights)
        item.sets.forEach((set, index) => {
          set.weight = weights[index];
        });
    }
    await beginWorkout(draft);
  }
  if (action === "start") {
    const template = button.dataset.template || null;
    const draft = newWorkout(template);
    if (template)
      for (const item of draft.exercises) {
        const weights = startingWeights(state.workouts, item, template);
        if (weights)
          item.sets.forEach((set, index) => {
            set.weight = weights[index];
          });
      }
    await beginWorkout(draft);
  }
  if (action === "resume") {
    state.view = "editor";
    render();
    window.scrollTo(0, 0);
  }
  if (action === "chart-range") {
    state.chartRange = button.dataset.range;
    const section = button.closest(".plan-progress");
    const template = section.dataset.template;
    section.querySelector(".plan-progress-body").outerHTML = planProgressBody(
      PLANS[template].exercises[Number(section.dataset.index)],
      template,
    );
  }
  if (action === "filter") {
    state.filter = button.dataset.filter;
    render();
  }
  if (action === "detail") {
    state.detailId = button.dataset.id;
    state.view = "detail";
    render();
    window.scrollTo(0, 0);
  }
  if (action === "add-exercise") {
    if (state.draft.exercises.length >= WORKOUT_LIMITS.exercises) {
      toast(
        "A workout can contain up to " +
          WORKOUT_LIMITS.exercises +
          " exercises.",
        true,
      );
      return;
    }
    state.draft.exercises.push(newExercise());
    await flushDraft();
    render();
    document
      .querySelector(
        `[data-exercise="${state.draft.exercises.length - 1}"][data-field="name"]`,
      )
      .focus();
  }
  if (action === "remove-exercise") {
    const item = state.draft.exercises[Number(button.dataset.index)];
    if (
      !(await confirmAction(
        "Remove exercise?",
        `Remove ${item.name || "this exercise"} and its sets from the draft?`,
        "Remove",
      ))
    )
      return;
    state.draft.exercises.splice(Number(button.dataset.index), 1);
    await flushDraft();
    render();
  }
  if (action === "add-set") {
    const item = state.draft.exercises[Number(button.dataset.index)];
    if (item.sets.length >= WORKOUT_LIMITS.sets) {
      toast(
        "An exercise can contain up to " + WORKOUT_LIMITS.sets + " sets.",
        true,
      );
      return;
    }
    item.sets.push({
      id: uid(),
      reps: "",
      rightReps: "",
      weight: item.sets.at(-1)?.weight ?? "",
    });
    item.plannedSets = item.sets.length;
    await flushDraft();
    render();
  }
  if (action === "remove-set") {
    state.draft.exercises[Number(button.dataset.index)].sets.splice(
      Number(button.dataset.set),
      1,
    );
    const item = state.draft.exercises[Number(button.dataset.index)];
    item.plannedSets = item.sets.length;
    await flushDraft();
    render();
  }
  if (action === "discard") {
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
  }
  if (action === "edit" || action === "repeat") {
    const workout = structuredClone(
      state.workouts.find((item) => item.id === state.detailId),
    );
    if (action === "repeat") {
      workout.id = uid();
      workout.workout_date = localDate();
      workout.comment = "";
      delete workout.session;
      delete workout.created_at;
      delete workout.updated_at;
      workout.exercises.forEach((item) => {
        item.id = uid();
        item.comment = "";
        item.rir = "";
        item.rest = "";
        item.sets.forEach((set) => {
          set.id = uid();
          set.reps = "";
          set.rightReps = "";
        });
      });
    }
    await beginWorkout(workout);
  }
  if (action === "delete") {
    const item = state.workouts.find((item) => item.id === state.detailId);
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
  }
  if (action === "auth-mode") {
    state.authMode = button.dataset.mode;
    render();
  }
  if (action === "sync") {
    if (!navigator.onLine)
      toast("You’re offline. Workouts will sync when you reconnect.");
    else {
      void runSync();
      toast("Sync requested.");
    }
  }
  if (action === "signout") {
    const { error } = await state.client.auth.signOut({ scope: "local" });
    if (error) throw error;
    await applySession(null);
    toast("Signed out. Account workouts remain in their own cache.");
  }
  if (action === "copy-device") {
    const scope = state.scope;
    const device = (await records("device")).filter((row) => !row.deleted);
    const existing = new Set(state.workouts.map((item) => item.id));
    const additions = device.filter((row) => !existing.has(row.id));
    if (!additions.length) {
      toast("There are no new device workouts to copy.");
      return;
    }
    if (
      !(await confirmAction(
        "Copy device workouts?",
        `Add ${additions.length} workout${additions.length === 1 ? "" : "s"} to ${state.user.email}? Originals stay in device storage.`,
        "Copy workouts",
      ))
    )
      return;
    for (const row of additions)
      await saveWorkout(scope, {
        ...row.payload,
        updated_at: new Date().toISOString(),
      });
    await loadWorkouts(scope);
    if (state.scope === scope) {
      render();
      toast("Workouts copied.");
      void runSync();
    }
  }
  if (action === "export") {
    const backup = {
      format: "ember-workouts",
      version: 1,
      exported_at: new Date().toISOString(),
      workouts: sortedWorkouts(state.workouts),
    };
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
  if (action === "import") document.querySelector("#import-file").click();
  if (action === "install" && state.installPrompt) {
    await state.installPrompt.prompt();
    await state.installPrompt.userChoice;
    state.installPrompt = null;
    render();
  }
}

app.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button || busy) return;
  busy = true;
  try {
    await handleAction(button);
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
  if (state.draft && element.dataset.session && element.type !== "checkbox") {
    state.draft.session ||= {};
    state.draft.session[element.dataset.session] = element.value;
    scheduleDraft();
    return;
  }
  if (!state.draft || !element.dataset.field || element.type === "checkbox")
    return;
  if (element.classList.contains("exercise-name-input")) {
    // Names are single-line values; pasted line breaks become spaces.
    if (/[\r\n]/.test(element.value))
      element.value = element.value.replace(/[\r\n]+/g, " ");
    fitName(element);
  }
  const { exercise, set, field } = element.dataset;
  if (field === "weight" && element.value.includes(","))
    element.value = element.value.replaceAll(",", ".");
  if (exercise !== undefined && set !== undefined)
    state.draft.exercises[Number(exercise)].sets[Number(set)][field] =
      element.value;
  else if (exercise !== undefined) {
    const item = state.draft.exercises[Number(exercise)];
    if (field === "name" && item.name !== element.value) item.guidance = "";
    item[field] = element.value;
    if (field === "name") {
      const card = element.closest(".exercise-card");
      const current = card.querySelector(".guidance");
      const notes = planNotes(item, state.draft.template);
      if (current) current.outerHTML = notes;
      else
        card
          .querySelector(".exercise-card-top")
          .insertAdjacentHTML("afterend", notes);
    }
  } else state.draft[field] = element.value;
  const count = document.querySelector("#draft-set-count");
  if (count)
    count.textContent = `${plural(setCount(state.draft), "set")} logged`;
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
      await flushDraft();
      render();
    }
    if (element.id === "import-file" && element.files[0]) {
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
      const workouts = validateBackup(data);
      const existing = new Set(state.workouts.map((item) => item.id));
      const additions = workouts.filter((item) => !existing.has(item.id));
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
      for (const workout of additions) await saveWorkout(scope, workout);
      await loadWorkouts(scope);
      if (state.scope === scope) {
        render();
        toast("Backup imported.");
        void runSync();
      }
    }
  } catch (error) {
    toast(error.message, true);
    if (element.type === "file") element.value = "";
  }
});
app.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  const form = event.target,
    submit = form.querySelector('[type="submit"]');
  if (submit) submit.disabled = true;
  try {
    if (form.id === "workout-form") {
      const workout = prepareWorkout(state.draft);
      await saveWorkout(state.scope, workout);
      restTimer.clear();
      state.draft = null;
      await flushDraft();
      await loadWorkouts();
      state.detailId = workout.id;
      state.view = "detail";
      render();
      window.scrollTo(0, 0);
      toast("Workout saved. Nice work.");
      void runSync();
    }
    if (form.id === "config-form") {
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
    }
    if (form.id === "auth-form") {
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
      } else {
        const message = document.querySelector("#auth-message");
        if (message)
          message.textContent =
            "Check your email to confirm your account, then return here and sign in.";
      }
    }
  } catch (error) {
    const target = document.querySelector(
      form.id === "workout-form"
        ? "#form-error"
        : form.id === "config-form"
          ? "#config-message"
          : "#auth-message",
    );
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
