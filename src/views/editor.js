import {
  planEntry,
  setCount,
  suggestedRest,
  supersetInfo,
  supersetLabel,
} from "../data.js";
import { html, escape, icon, plural } from "../html.js";
import {
  analyzeProgression,
  exerciseHistory,
  progressionTarget,
} from "../progression.js";
import { formatRest, restTimerMarkup } from "../rest-timer.js";
import { planNotes, routineSection } from "../session.js";
import { state } from "../state.js";
import { homePage } from "./home.js";
import { supersetClass } from "./plan.js";

// Same matching as progression: same plan, sides and equipment, not after this session's date.
const historyOptions = () => ({
  excludeId: state.draft.id,
  beforeDate: state.draft.workout_date,
});

const exerciseLabel = (item, index) =>
  escape(item.name || `Exercise ${index + 1}`);

function previousResult(item) {
  if (!item.name.trim()) return "";
  const previous = exerciseHistory(
    state.workouts,
    item,
    state.draft.template,
    historyOptions(),
  )[0]?.exercise;
  if (!previous) return "";
  const sets = previous.sets
    .map(
      (set) =>
        `${set.reps}${previous.unilateral ? "/" + set.rightReps : ""} × ${set.weight} kg`,
    )
    .join(" · ");
  return `<span class="previous-result">Last time ${escape(sets)}</span>`;
}

function exerciseMeta(item) {
  const range = item.range ? `<span>${escape(item.range)} reps</span>` : "";
  const previous = previousResult(item);
  return range || previous
    ? `<p class="exercise-meta">${range}${previous}</p>`
    : "";
}

// "Build reps" is the normal case and needs no extra line.
function nextTarget(item) {
  if (!item.name.trim()) return "";
  const advice = analyzeProgression(
    state.workouts,
    progressionTarget(item, state.draft.template),
    state.draft.template,
    historyOptions(),
  );
  if (["new", "unknown", "build"].includes(advice.status)) return "";
  return html`<details class="next-target">
    <summary>Next: ${escape(advice.title)}</summary>
    <p>${escape(advice.message)}</p>
    ${advice.steps.map((step) => `<p>${escape(step)}</p>`).join("")}
  </details>`;
}

function repsInput(index, setIndex, field, value, label, placeholder) {
  return `<input aria-label="${label}" type="number" inputmode="numeric" min="1" max="1000" step="1" placeholder="${escape(placeholder)}" data-exercise="${index}" data-set="${setIndex}" data-field="${field}" value="${escape(value)}">`;
}

function setRow(item, index, setIndex) {
  const set = item.sets[setIndex];
  const prefix = `${exerciseLabel(item, index)} set ${setIndex + 1}`;
  const removable = setIndex === item.sets.length - 1 && item.sets.length > 1;
  const reps = repsInput(
    index,
    setIndex,
    "reps",
    set.reps,
    `${prefix} ${item.unilateral ? "left reps" : "reps"}`,
    item.range?.split(" / ")[0] || "Reps",
  );
  const rightReps = item.unilateral
    ? repsInput(
        index,
        setIndex,
        "rightReps",
        set.rightReps,
        `${prefix} right reps`,
        "Reps",
      )
    : "";
  const remove = removable
    ? `<button type="button" class="icon-button remove-set" data-action="remove-set" data-index="${index}" data-set="${setIndex}" aria-label="Remove set ${setIndex + 1} from exercise ${index + 1}">×</button>`
    : "<span></span>";
  return html`<div class="set-row">
    <span class="set-number">${setIndex + 1}</span>
    <input aria-label="${prefix} weight" type="text" inputmode="decimal" autocomplete="off" placeholder="0" data-exercise="${index}" data-set="${setIndex}" data-field="weight" value="${escape(set.weight)}">
    ${reps}${rightReps}${remove}
  </div>`;
}

function setTable(item, index) {
  const sides = item.unilateral
    ? "<span>LEFT</span><span>RIGHT</span>"
    : "<span>REPS</span>";
  return html`<div class="set-table ${item.unilateral ? "unilateral" : ""}">
    <div class="set-table-header"><span>SET</span><span>KG</span>${sides}<span></span></div>
    ${item.sets.map((_, setIndex) => setRow(item, index, setIndex)).join("")}
  </div>`;
}

export const rirSelected = (rir, value) =>
  rir !== null && (value === 3 ? rir >= 3 : rir === value);

// Reps left on the last set; progression needs it before suggesting more weight.
function rirRow(item, index) {
  const rir = item.rir === "" || item.rir == null ? null : Number(item.rir);
  const choices = [0, 1, 2, 3]
    .map(
      (value) =>
        `<button type="button" class="rir-choice" data-action="rir" data-index="${index}" data-value="${value}" aria-pressed="${rirSelected(rir, value)}">${value === 3 ? "3+" : value}</button>`,
    )
    .join("");
  return `<div class="rir-row" role="group" aria-label="${exerciseLabel(item, index)} reps left on last set"><span class="micro-label">REPS LEFT</span><div class="rir-choices">${choices}</div></div>`;
}

function cardActions(item, index, pair) {
  const switching = pair?.position === 1;
  const restLabel = switching
    ? `Start switch to ${escape(pair.partner)}`
    : `Start rest for ${exerciseLabel(item, index)}`;
  const rest = formatRest(suggestedRest(item, state.draft.template));
  return html`<div class="card-actions">
    <button type="button" class="text-button add-set" data-action="add-set" data-index="${index}">${icon("plus")} Add set</button>
    <button type="button" class="text-button exercise-rest" data-action="rest-start" data-index="${index}" aria-label="${restLabel}">${icon("clock")} ${switching ? "Switch" : "Rest"} ${rest}</button>
  </div>`;
}

// Plan exercises already define their rep range and sides.
function customFields(item, index) {
  return html`<label>Target rep range <span class="optional">optional</span><input data-exercise="${index}" data-field="range" value="${escape(item.range)}" maxlength="40" placeholder="e.g. 8–12"></label>
    <label class="checkbox-label"><input type="checkbox" data-exercise="${index}" data-field="unilateral" ${item.unilateral ? "checked" : ""}> Log left and right reps separately</label>`;
}

function exerciseNotes(item, index) {
  const open = state.openNotes.get(item.id) ?? Boolean(item.comment);
  const fromPlan = planEntry(item, state.draft.template);
  return html`<details class="exercise-notes" data-exercise-id="${escape(item.id)}" ${open ? "open" : ""}>
    <summary>Notes & details</summary>
    <div class="notes-content">
      <label>Exercise comment<textarea id="exercise-${index}-comment" data-exercise="${index}" data-field="comment" rows="2" maxlength="10000" placeholder="Variation, technique, assisted reps…">${escape(item.comment)}</textarea></label>
      ${fromPlan ? "" : customFields(item, index)}
    </div>
  </details>`;
}

export function exerciseCard(item, index) {
  const pair = supersetInfo(state.draft.exercises, index, state.draft.template);
  const superset = pair
    ? `<p class="superset-label">${escape(supersetLabel(pair))}</p>`
    : "";
  return html`<section class="panel exercise-card${supersetClass(pair)}" data-exercise-card="${index}">
    ${superset}
    <div class="exercise-card-top">
      <span class="exercise-number">${String(index + 1).padStart(2, "0")}</span>
      <label class="exercise-name-label"><span class="sr-only">Exercise ${index + 1} name</span><textarea class="exercise-name-input" rows="1" data-exercise="${index}" data-field="name" placeholder="Exercise name" maxlength="160" autocomplete="off" enterkeyhint="done" required>${escape(item.name)}</textarea></label>
      <button type="button" class="icon-button muted" data-action="remove-exercise" data-index="${index}" aria-label="Remove exercise ${index + 1}">${icon("trash")}</button>
    </div>
    ${exerciseMeta(item)}
    ${nextTarget(item)}
    ${planNotes(item, state.draft.template)}
    ${setTable(item, index)}
    ${rirRow(item, index)}
    ${cardActions(item, index, pair)}
    ${exerciseNotes(item, index)}
  </section>`;
}

export const setCountText = (draft) =>
  `${plural(setCount(draft), "set")} logged`;

export function editorPage() {
  const draft = state.draft;
  if (!draft) {
    state.view = "home";
    return homePage();
  }
  return html`<div class="editor-heading">
      <button class="text-button back-button" data-action="navigate" data-view="home">${icon("back")} Back</button>
      <span class="draft-status sr-only" id="draft-status" role="status">Draft saved on this device</span>
    </div>
    <form id="workout-form" novalidate>
      <section class="workout-basics">
        <p class="eyebrow">${draft.template ? `PLAN ${draft.template}` : "CUSTOM"}</p>
        <div class="basics-row">
          <label class="workout-title"><span class="sr-only">Workout name</span><input name="workout-name" data-field="name" value="${escape(draft.name)}" placeholder="Workout name" maxlength="160" required autocomplete="off"></label>
          <label class="workout-day"><span class="sr-only">Day</span><input name="workout-date" type="date" data-field="workout_date" value="${escape(draft.workout_date)}" required></label>
        </div>
      </section>
      ${restTimerMarkup}
      ${routineSection("warmup", draft, true)}
      <p class="helper logging-helper">Blank sets are skipped. Kg per dumbbell; 0 kg for bodyweight or bands.</p>
      <div class="exercise-list">${draft.exercises.map(exerciseCard).join("")}</div>
      <button type="button" class="button secondary full-width add-exercise" data-action="add-exercise">${icon("plus")} Add exercise</button>
      ${routineSection("cardio", draft, true)}
      ${routineSection("cooldown", draft, true)}
      <p id="form-error" class="form-message error-text" role="alert"></p>
      <div class="save-bar">
        <div><strong id="draft-set-count">${setCountText(draft)}</strong></div>
        <button type="submit" class="button primary">${icon("check")} Save workout</button>
      </div>
    </form>
    <button class="text-button danger discard-button" data-action="discard">Discard draft</button>`;
}
