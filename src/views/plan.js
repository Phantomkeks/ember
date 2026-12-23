import {
  PLANS,
  PLATES,
  SMALL_STEPS,
  supersetInfo,
  supersetLabel,
} from "../data.js";
import { exerciseIllustration } from "../exercise-illustrations.js";
import { html, escape, icon, plural, dateText, segmented } from "../html.js";
import { nutritionSection } from "../nutrition.js";
import { lineChart, setsChart } from "../progress-chart.js";
import { exerciseProgress } from "../progression.js";
import { formatRest } from "../rest-timer.js";
import { routineSection } from "../session.js";
import { state } from "../state.js";

export const CHART_RANGES = [
  ["recent", "Last 12", 12],
  ["all", "All", Infinity],
];

export const supersetClass = (pair) =>
  pair ? ` superset superset-${pair.position === 1 ? "first" : "second"}` : "";

function progressCharts(name, progress) {
  const options = { ...progress, name, dateText };
  return `<div class="progress-charts">${setsChart(progress.series, options)}${lineChart(progress.series, options)}</div>`;
}

// The part of a Plan progress section that the range toggle redraws in place, so the
// open sections around it stay open.
export function planProgressBody(item, template) {
  const limit = CHART_RANGES.find(([key]) => key === state.chartRange)[2];
  const progress = exerciseProgress(state.workouts, item, template, limit);
  const count = progress.total;
  const toggle =
    count > CHART_RANGES[0][2]
      ? segmented(CHART_RANGES, state.chartRange, {
          action: "chart-range",
          name: "range",
          label: "Sessions shown",
          className: "chart-range",
        })
      : "";
  const charts =
    count >= 2
      ? progressCharts(item.name, progress)
      : `<p class="helper">${count ? "Log one more session to see a chart." : "Log 2 sessions to see a chart."}</p>`;
  return `<div class="plan-progress-body">${toggle}${charts}</div>`;
}

// Collapsed by default so the Plan page reads the same until you ask for the chart.
function planProgress(item, template, index) {
  const count = exerciseProgress(state.workouts, item, template).total;
  return html`<details class="plan-progress" data-template="${template}" data-index="${index}">
    <summary>
      ${icon("progression")}
      <span class="plan-progress-title">Progress chart</span>
      <span class="plan-progress-count">${count ? plural(count, "session") : "No sessions yet"}</span>
      ${icon("chevron", "plan-progress-chevron")}
    </summary>
    ${planProgressBody(item, template)}
  </details>`;
}

function loadText(item) {
  if (item.equipment === "band") return "Band resistance";
  return item.weight === 0 ? "Bodyweight" : `${item.weight} kg`;
}

function restText(item) {
  if (item.superset && item.rest < item.pairRest)
    return `Superset: go straight to ${escape(item.superset)}`;
  const prefix = item.superset ? "Superset: rest" : "Suggested rest:";
  return `${prefix} ${formatRest(item.rest)}${item.unilateral ? " after both sides" : ""}`;
}

function planExercise(item, pair, key, index) {
  const label = pair
    ? `<span class="superset-label">${escape(supersetLabel(pair))}</span>`
    : "";
  return html`<details class="plan-exercise${supersetClass(pair)}">
    <summary>
      <span>${label}<strong>${escape(item.name)}</strong><small>${escape(item.range)} reps · ${loadText(item)}</small></span>
      <span class="plan-set-count">${item.sets}</span>
    </summary>
    ${exerciseIllustration(item.name, key)}
    <p>${escape(item.note)}</p>
    <p class="helper">${restText(item)}.</p>
    ${planProgress(item, key, index)}
  </details>`;
}

function planCard(key) {
  const plan = PLANS[key];
  const exercises = plan.exercises
    .map((item, index, list) =>
      planExercise(item, supersetInfo(list, index, key), key, index),
    )
    .join("");
  return html`<section class="panel plan-card">
    <div class="plan-card-heading">
      <span class="workout-letter ${key === "B" ? "letter-b" : ""}">${key}</span>
      <div><h2>Workout ${key}</h2><p>${plan.subtitle}</p></div>
    </div>
    <div class="plan-table-header"><span>EXERCISE</span><span>SETS</span></div>
    ${exercises}
  </section>`;
}

const SCHEDULE = html`<section class="panel schedule-panel">
  <div>
    <h2>Three days. Keep alternating.</h2>
    <p>Train Monday, Wednesday and Friday, with at least one rest day between strength sessions.</p>
  </div>
  <div class="schedule">
    <span></span><span>MON</span><span>WED</span><span>FRI</span>
    <span>Week 1</span><strong>A</strong><strong>B</strong><strong>A</strong>
    <span>Week 2</span><strong>B</strong><strong>A</strong><strong>B</strong>
  </div>
</section>`;

const plateTable = (heading, rows) => html`<div class="plate-table">
  <div><strong>Per dumbbell</strong><strong>${heading}</strong></div>
  ${rows.map(([weight, plates]) => `<div><span>${weight} kg</span><span>${plates}</span></div>`).join("")}
</div>`;

const REFERENCE = html`<details class="panel reference-card">
  <summary>Reference</summary>
  <div>
    <h3>Effort, rest & progression</h3>
    <p>Keep most working sets at 1–3 reps in reserve (RIR); start new movements near 3 RIR. Use controlled technique and take enough rest to maintain performance.</p>
    <p>When every set reaches the top of its rep range with at least 1 RIR on the last set, repeat that result at the next appearance. Then increase by the smallest balanced increment and rebuild from the lower end.</p>
    <p>The smallest balanced increase with your plates is 2.5 kg per dumbbell. Lateral raises, rear-delt flies, curls and triceps extensions use 1.25 kg steps instead: one extra 1.25 kg plate on one end. Progress reps first if a jump is too large. Arm and shoulder exercises can extend toward 20–25 controlled reps.</p>
    <p>Use the same load and reps on both sides for unilateral exercises. Tap the reps left on your last set under each exercise.</p>
    <h3>Dumbbell plate guide</h3>
    <p>Each unloaded dumbbell is 2.4 kg including its collars. Loads are per dumbbell. Match the plates on both ends and, for a pair, all four ends.</p>
    ${plateTable("Plates on each end (kg)", PLATES)}
    <p>Small steps for isolation lifts: one end carries an extra 1.25 kg plate. Put it on the same end of both dumbbells.</p>
    ${plateTable("Plates: heavier end | other end (kg)", SMALL_STEPS)}
    <p class="helper">Inventory: 4 × 1.25 kg, 4 × 2.5 kg, 8 × 5 kg.</p>
  </div>
</details>`;

export function planPage() {
  return html`<section class="page-intro compact"><h1>A plan to<br>grow with<span class="orange">.</span></h1></section>
    ${SCHEDULE}
    <div class="plan-grid">${["A", "B"].map(planCard).join("")}</div>
    <div class="plan-reference">
      ${routineSection("warmup", null)}
      ${routineSection("cardio", null)}
      ${routineSection("cooldown", null)}
      ${nutritionSection()}
      ${REFERENCE}
    </div>`;
}
