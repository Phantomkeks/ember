import { PLANS, CARDIO_GUIDANCE, exerciseGuidance } from "./data.js";
import { MOVEMENT_SAFETY } from "./exercise-guidance.js";
import { exerciseIllustration } from "./exercise-illustrations.js";
import { escape, html } from "./html.js";
const routines = {
  warmup: [
    ["Arm Circles & Horizontal Swings", "10 reps each"],
    ["Jumping Jacks", "50 reps"],
    ["Bodyweight Squats", "15 reps"],
    ["Glute Bridges", "15 reps"],
    ["Knee Circles", "5 reps each direction"],
    ["Shoulder circles", "10 reps"],
    ["Band Pull-Aparts", "2 × 15–20 with a light band, before pressing"],
    [
      "First main lift · 2 light sets",
      "Empty/light before working weight — especially on cold days before heavy lifts.",
    ],
    [
      "Kettlebell swings",
      "Optional · 2 × 10 at 16 kg, resting 60–90 seconds, after warming up and before your first main lift.",
    ],
  ],
  cooldown: [
    ["Child's Pose with Lat Reach"],
    ["Butterfly Sit"],
    ["Lying Needle-Eye Stretch"],
    ["The Hurdle Seat"],
    ["Reverse Plank Hold"],
  ],
};

export function planNotes(item, template = null) {
  const guidance = exerciseGuidance(item, template);
  return guidance
    ? `<details class="guidance"><summary>Plan notes</summary>${exerciseIllustration(item.name, template)}<p>${escape(guidance)}</p><p>${MOVEMENT_SAFETY}</p></details>`
    : "";
}

function routineItem(name, prescription = "", template = null) {
  return `<li><div><strong>${escape(name)}</strong>${prescription ? `<small>${escape(prescription)}</small>` : ""}${planNotes({ name }, template)}</div></li>`;
}

const TITLES = {
  warmup: "Warm-Up",
  cardio: "Cardio after workout",
  cooldown: "Cooldown",
};

const routineList = (items, template) =>
  `<ul class="routine-list">${items.map(([name, text]) => routineItem(name, text, template)).join("")}</ul>`;

function cardioPlans() {
  return `<div class="cardio-grid">${Object.entries(PLANS)
    .map(
      ([key, plan]) =>
        `<div><h3>After Workout ${key}</h3><ol>${plan.cardio.map((name) => routineItem(name, "", key)).join("")}</ol></div>`,
    )
    .join("")}</div>`;
}

function cardioFields(session) {
  return html`<div class="detail-fields">
      <label>Rounds<input type="number" min="0" max="100" step="1" data-session="rounds" value="${escape(session.rounds)}" placeholder="Optional"></label>
      <label>Effort (1–10)<input type="number" min="1" max="10" step="1" data-session="effort" value="${escape(session.effort)}" placeholder="Optional"></label>
    </div>
    <label>Cardio notes<textarea rows="2" maxlength="10000" data-session="notes" placeholder="Activity, substitutions, timing…">${escape(session.notes)}</textarea></label>`;
}

function cardioSummary(session) {
  const rounds =
    session.rounds !== "" && session.rounds != null
      ? `${escape(session.rounds)} rounds`
      : "No rounds recorded";
  const effort = session.effort
    ? ` · Effort: ${escape(session.effort)}/10`
    : "";
  const notes = session.notes
    ? `<p class="preserve-lines">${escape(session.notes)}</p>`
    : "";
  return `<p>${rounds}${effort}</p>${notes}`;
}

function cardioBody(workout, editing) {
  const session = workout?.session || {};
  const template = workout?.template;
  const plans = !workout
    ? cardioPlans()
    : PLANS[template]
      ? routineList(
          PLANS[template].cardio.map((name) => [name, ""]),
          template,
        )
      : "<p>Record your chosen cardio activity below.</p>";
  const guidance = CARDIO_GUIDANCE.map((text) => `<p>${escape(text)}</p>`).join(
    "",
  );
  const record = editing
    ? cardioFields(session)
    : workout
      ? cardioSummary(session)
      : "";
  return plans + guidance + record;
}

export function routineSection(kind, workout, editing = false) {
  const body =
    kind === "cardio"
      ? cardioBody(workout, editing)
      : routineList(routines[kind], workout?.template);
  const optional =
    editing && kind !== "cooldown"
      ? ' <span class="optional">optional</span>'
      : "";
  return `<details class="panel reference-card session-card"><summary>${TITLES[kind]}${optional}</summary><div>${body}</div></details>`;
}
