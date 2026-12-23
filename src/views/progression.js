import { PLANS } from "../data.js";
import { progressionReport } from "../progression.js";
import {
  TEMPLATE_FILTERS,
  dateText,
  escape,
  html,
  icon,
  segmented,
} from "../html.js";
import { state } from "../state.js";

// Statuses that ask for a change; their cards come first.
const URGENT = [
  "increase",
  "consider",
  "reduce",
  "stalled",
  "variation",
  "band",
];

const GUIDE = html`<details class="panel reference-card progression-guide">
  <summary>How progressive overload works</summary>
  <div>
    <p><strong>Build reps.</strong> Keep your resistance and planned sets steady. Aim for one more total rep across your sets, within the target range and with controlled technique.</p>
    <p><strong>Increase resistance.</strong> Reach the upper rep target on every set in two consecutive sessions on different days at the same resistance. In both, finish the last set with at least 1 rep in reserve (RIR): you could do at least one more controlled rep. Then try the smallest suitable weight increase, a stronger band or a harder variation.</p>
    <p><strong>Repeat the cycle.</strong> Start near the lower end of your rep range and build up again. Keep your planned set count. Consider an extra set only if progress has stalled across several sessions, recovery is good and you want more training volume. Change one thing at a time.</p>
    <p><strong>Example: 3 × 8–12.</strong> Reach 12 reps on all three sets, repeat at the same resistance on another day, then increase resistance and build from about 8 reps per set.</p>
  </div>
</details>`;

// Position in the workout plan; custom exercises go last.
function planPosition(entry) {
  const index = (PLANS[entry.template]?.exercises || []).findIndex(
    (item) => item.name.toLowerCase() === entry.name.toLowerCase(),
  );
  return index < 0 ? 999 : index;
}

const byUrgencyAndPlan = (a, b) =>
  URGENT.includes(b.analysis.status) - URGENT.includes(a.analysis.status) ||
  (a.template || "~").localeCompare(b.template || "~") ||
  planPosition(a) - planPosition(b) ||
  a.name.localeCompare(b.name);

function resistance(exercise) {
  if (exercise.equipment === "band" || /\bband\b/i.test(exercise.name))
    return "Band";
  const weights = [...new Set(exercise.sets.map((set) => set.weight))];
  return weights.length === 1 && weights[0] === 0
    ? "Bodyweight"
    : `${weights.join(" / ")} kg`;
}

const reps = (exercise) =>
  exercise.sets
    .map((set) => set.reps + (exercise.unilateral ? `/${set.rightReps}` : ""))
    .join(" · ");

function resultItem({ workout, exercise }) {
  const rir =
    exercise.rir !== "" && exercise.rir != null ? ` · RIR ${exercise.rir}` : "";
  return html`<li><button data-action="detail" data-id="${escape(workout.id)}">
    <span>${escape(dateText(workout.workout_date))}</span>
    <strong>${escape(resistance(exercise))}</strong>
    <small>${escape(`${reps(exercise)} reps${rir}`)}</small>
  </button></li>`;
}

function cardTone(status) {
  if (status === "increase") return "ready";
  return ["reduce", "stalled"].includes(status) ? "caution" : "";
}

// One compact card per exercise: status and latest result up front, the full
// advice and history one tap away.
function progressionCard(entry) {
  const advice = entry.analysis;
  const latest = advice.history[0]?.exercise;
  const label =
    (entry.template ? `WORKOUT ${entry.template}` : "CUSTOM") +
    (advice.bounds
      ? ` · ${advice.planned} × ${advice.bounds.lower}–${advice.bounds.upper}`
      : "");
  const latestResult = latest
    ? `<strong>${escape(resistance(latest))}</strong><small>${escape(reps(latest))}</small>`
    : "";
  const steps = advice.steps.length
    ? `<ul class="progression-steps">${advice.steps.map((step) => `<li>${escape(step)}</li>`).join("")}</ul>`
    : "";
  return html`<section class="panel progression-card ${cardTone(advice.status)}" aria-label="${escape(`${entry.name} progression`)}">
    <div class="progression-row">
      <div><span class="micro-label">${escape(label)}</span><h2>${escape(entry.name)}</h2></div>
      <p class="progression-latest">${latestResult}</p>
    </div>
    <h3 class="progression-status">${escape(advice.title)}</h3>
    <details class="progression-more">
      <summary>Details</summary>
      <div class="progression-advice"><p>${escape(advice.message)}</p>${steps}</div>
      <p class="micro-label recent-progress-label">RECENT RESULTS</p>
      <ol class="progression-results">${advice.history.map(resultItem).join("")}</ol>
    </details>
  </section>`;
}

function emptyState(hasExercises) {
  if (hasExercises)
    return html`<section class="panel empty-state">
      <span class="empty-icon">${icon("history")}</span>
      <h2>No exercises for this filter.</h2>
      <p>Choose another filter to see your exercise recommendations.</p>
    </section>`;
  return html`<section class="panel empty-state">
    <span class="empty-icon">${icon("history")}</span>
    <h2>Start your progression history.</h2>
    <p>Save a workout with your actual reps to get a target for next time.</p>
    <p class="helper progression-explanation">Progressive overload means gradually increasing the challenge as you get stronger. Build reps first, then increase resistance.</p>
  </section>`;
}

export function progressionPage() {
  const report = progressionReport(state.workouts);
  const cards = report
    .filter(
      (entry) =>
        state.progressionFilter === "all" ||
        (entry.template || "custom") === state.progressionFilter,
    )
    .sort(byUrgencyAndPlan);
  const filters = segmented(TEMPLATE_FILTERS, state.progressionFilter, {
    action: "progression-filter",
    name: "filter",
    label: "Filter progression",
    className: "progression-filters",
  });
  const body = cards.length
    ? `<div class="progression-grid">${cards.map(progressionCard).join("")}</div>`
    : emptyState(report.length > 0);
  return `<section class="page-intro compact"><h1>Progression<span class="orange">.</span></h1></section>${GUIDE}${filters}${body}`;
}
