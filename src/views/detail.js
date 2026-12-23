import { setCount } from "../data.js";
import { html, dateText, escape, icon, plural } from "../html.js";
import { formatRest } from "../rest-timer.js";
import { planNotes, routineSection } from "../session.js";
import { state } from "../state.js";

function savedSet(item, set, setIndex) {
  const reps = `${escape(set.reps)}${item.unilateral ? ` L / ${escape(set.rightReps)} R` : ""} <span>reps</span>`;
  const load =
    item.equipment === "band"
      ? "Band resistance"
      : set.weight === 0
        ? "Bodyweight"
        : `${escape(set.weight)} <span>kg</span>`;
  return `<div><span>Set ${setIndex + 1}</span><strong>${reps}</strong><strong>${load}</strong></div>`;
}

function savedMetrics(item) {
  const metrics = [
    item.rir !== "" ? `Last-set RIR: ${escape(item.rir)}` : "",
    item.rest !== "" ? `Rest: ${formatRest(item.rest)}` : "",
  ].filter(Boolean);
  return metrics.length
    ? `<p class="saved-metrics">${metrics.join(" · ")}</p>`
    : "";
}

function savedExercise(item, index, template) {
  const sets = item.sets
    .map((set, setIndex) => savedSet(item, set, setIndex))
    .join("");
  return html`<section class="panel saved-exercise">
    <h2><span class="orange">${String(index + 1).padStart(2, "0")}</span> ${escape(item.name)}</h2>
    ${planNotes(item, template)}
    <div class="saved-sets">${sets}</div>
    ${savedMetrics(item)}
    ${item.comment ? `<p class="preserve-lines exercise-saved-comment">${escape(item.comment)}</p>` : ""}
  </section>`;
}

export function detailPage() {
  const workout = state.workouts.find((item) => item.id === state.detailId);
  if (!workout) return "<p>Workout not found.</p>";
  const notes = workout.comment
    ? `<section class="panel saved-notes"><p class="micro-label">WORKOUT NOTES</p><p class="preserve-lines">${escape(workout.comment)}</p></section>`
    : "";
  const exercises = workout.exercises
    .map((item, index) => savedExercise(item, index, workout.template))
    .join("");
  return html`<button class="text-button back-button" data-action="navigate" data-view="history">${icon("back")} History</button>
    <section class="page-intro compact">
      <p class="eyebrow">${escape(dateText(workout.workout_date))}</p>
      <h1>${escape(workout.name)}<span class="orange">.</span></h1>
      <p class="intro-copy">${plural(workout.exercises.length, "exercise")} · ${plural(setCount(workout), "working set")}</p>
    </section>
    <div class="detail-actions">
      <button class="button primary" data-action="repeat">${icon("plus")} Repeat workout</button>
      <button class="button secondary" data-action="edit">Edit</button>
    </div>
    ${notes}
    ${routineSection("warmup", workout)}
    <div class="saved-exercises">${exercises}</div>
    ${routineSection("cardio", workout)}
    ${routineSection("cooldown", workout)}
    <button class="text-button danger delete-workout" data-action="delete">${icon("trash")} Delete workout</button>`;
}
