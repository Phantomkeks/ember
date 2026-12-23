import { setCount, sortedWorkouts } from "../data.js";
import {
  TEMPLATE_FILTERS,
  dateText,
  escape,
  html,
  icon,
  plural,
  segmented,
} from "../html.js";
import { state } from "../state.js";

export function workoutRow(workout) {
  return html`<button class="workout-row" data-action="detail" data-id="${escape(workout.id)}">
    <span class="workout-letter ${workout.template === "B" ? "letter-b" : ""}">${escape(workout.template || "•")}</span>
    <span class="row-info">
      <strong>${escape(workout.name)}</strong>
      <span>${escape(dateText(workout.workout_date))} <span class="dot-separator">·</span> ${plural(workout.exercises.length, "exercise")} <span class="dot-separator">·</span> ${plural(setCount(workout), "set")}</span>
    </span>
    ${icon("chevron")}
  </button>`;
}

function matches(workout, query) {
  const template = workout.template || "custom";
  if (state.filter !== "all" && template !== state.filter) return false;
  return (
    !query ||
    workout.name.toLowerCase().includes(query) ||
    workout.exercises.some((item) => item.name.toLowerCase().includes(query))
  );
}

export function historyResults() {
  const query = state.search.trim().toLowerCase();
  const results = sortedWorkouts(state.workouts).filter((workout) =>
    matches(workout, query),
  );
  if (results.length)
    return `<p class="helper result-count">${plural(results.length, "workout")}</p><div class="workout-list">${results.map(workoutRow).join("")}</div>`;
  const any = state.workouts.length > 0;
  return html`<div class="empty-state">
    <span class="empty-icon">${icon("history")}</span>
    <h3>${any ? "No matching workouts." : "A fresh start."}</h3>
    <p>${any ? "Try a different search or filter." : "Your saved workouts will appear here."}</p>
  </div>`;
}

export function historyPage() {
  const filters = segmented(TEMPLATE_FILTERS, state.filter, {
    action: "filter",
    name: "filter",
    label: "Filter workouts",
    className: "filter-control",
  });
  return html`<section class="page-intro compact"><h1>Workout history<span class="orange">.</span></h1></section>
    <div class="history-tools">
      <label class="search-box">${icon("search")}<input id="history-search" type="search" placeholder="Search workouts or exercises" aria-label="Search workouts or exercises" value="${escape(state.search)}"></label>
      ${filters}
    </div>
    <div id="history-results">${historyResults()}</div>
    <button class="button primary history-add" data-action="start">${icon("plus")} New workout</button>`;
}
