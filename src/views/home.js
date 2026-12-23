import { PLANS, localDate, setCount, sortedWorkouts } from "../data.js";
import { escape, html, icon } from "../html.js";
import { state } from "../state.js";
import { workoutRow } from "./history.js";

const WEEKLY_GOAL = 3;

function weekWorkouts() {
  const monday = new Date();
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return state.workouts.filter(
    (workout) =>
      workout.workout_date >= localDate(monday) &&
      workout.workout_date <= localDate(),
  );
}

function resumeBanner() {
  if (!state.draft) return "";
  return `<button class="resume-banner" data-action="resume"><span>${icon("clock")} Continue ${escape(state.draft.name || "your workout")}<small>Your draft is saved on this device</small></span>${icon("arrow")}</button>`;
}

function templateCard(key, recommended) {
  const plan = PLANS[key];
  const sets = plan.exercises.reduce((total, item) => total + item.sets, 0);
  return html`<button class="template-card ${recommended ? "recommended" : ""}" data-action="start" data-template="${key}">
    <span class="template-top"><span class="micro-label">${recommended ? "UP NEXT" : "ALTERNATE"}</span>${icon("arrow")}</span>
    <span class="template-letter">${key}</span>
    <span class="template-title">${plan.subtitle}</span>
    <span class="template-meta">${plan.exercises.length} exercises · ${sets} sets</span>
    <span class="template-cta">Start Workout ${key} ${icon("plus")}</span>
  </button>`;
}

const stat = (label, value, unit) =>
  `<div class="stat"><span class="micro-label">${label}</span><strong>${value}</strong><span>${unit}</span></div>`;

function recentWorkouts(sorted) {
  if (!sorted.length)
    return `<div class="empty-state"><span class="empty-icon">${icon("barbell")}</span><h3>Your story starts here.</h3><p>Start a workout and log your first set.<br>We’ll keep the history for you.</p></div>`;
  return `<div class="workout-list">${sorted.slice(0, 4).map(workoutRow).join("")}</div>`;
}

export function homePage() {
  const sorted = sortedWorkouts(state.workouts);
  const next =
    sorted.find((item) => item.template)?.template === "A" ? "B" : "A";
  const thisWeek = weekWorkouts();
  const weekSets = thisWeek.reduce((total, item) => total + setCount(item), 0);
  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  return html`<section class="page-intro"><p class="eyebrow">${escape(today)}</p><h1>Make every<br>set count<span class="orange">.</span></h1></section>
    <div class="home-grid">
      <section class="routine-section">
        <div class="section-heading"><h2>Your next session</h2></div>
        ${resumeBanner()}
        <div class="template-grid">${["A", "B"].map((key) => templateCard(key, key === next)).join("")}</div>
        <button class="button full-width kettlebell-button" data-action="start-kettlebell">${icon("plus")} Short Kettlebell Workout · 16 kg</button>
        <button class="button secondary full-width custom-button" data-action="start">${icon("plus")} Create a custom workout</button>
      </section>
      <section class="journal-section">
        <div class="stats-grid">
          ${stat("THIS WEEK", `${thisWeek.length}<span>/ ${WEEKLY_GOAL}</span>`, "workouts")}
          ${stat("TOTAL LOGGED", state.workouts.length, "workouts")}
          ${stat("WEEK SETS", weekSets, "working sets")}
        </div>
        <div class="section-heading"><h2>Recent workouts</h2><button class="text-button" data-action="navigate" data-view="history">View all ${icon("arrow")}</button></div>
        ${recentWorkouts(sorted)}
      </section>
    </div>`;
}
