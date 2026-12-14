import { PLANS, CARDIO_GUIDANCE, exerciseGuidance } from "./data.js";
import { MOVEMENT_SAFETY } from "./exercise-guidance.js";
import { exerciseIllustration } from "./exercise-illustrations.js";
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
const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

export function planNotes(item, template = null) {
  const guidance = exerciseGuidance(item, template);
  return guidance
    ? `<details class="guidance"><summary>Plan notes</summary>${exerciseIllustration(item.name, template)}<p>${escape(guidance)}</p><p>${MOVEMENT_SAFETY}</p></details>`
    : "";
}

function routineItem(name, prescription = "", template = null) {
  return `<li><div><strong>${escape(name)}</strong>${prescription ? `<small>${escape(prescription)}</small>` : ""}${planNotes({ name }, template)}</div></li>`;
}

export function routineSection(kind, workout, editing = false) {
  const session = workout?.session || {};
  const title = {
    warmup: "Warm-Up",
    cardio: "Cardio after workout",
    cooldown: "Cooldown",
  }[kind];
  let body =
    (routines[kind]
      ? '<ul class="routine-list">' +
        routines[kind]
          .map(([name, text]) => routineItem(name, text, workout?.template))
          .join("") +
        "</ul>"
      : "") ||
    (PLANS[workout?.template]
      ? '<ul class="routine-list">' +
        PLANS[workout.template].cardio
          .map((name) => routineItem(name, "", workout.template))
          .join("") +
        "</ul>"
      : "<p>Record your chosen cardio activity below.</p>");
  if (kind === "cardio") {
    if (!workout) {
      body =
        '<div class="cardio-grid">' +
        Object.entries(PLANS)
          .map(
            ([key, plan]) =>
              "<div><h3>After Workout " +
              key +
              "</h3><ol>" +
              plan.cardio.map((name) => routineItem(name, "", key)).join("") +
              "</ol></div>",
          )
          .join("") +
        "</div>";
    }
    body += CARDIO_GUIDANCE.map((text) => "<p>" + escape(text) + "</p>").join(
      "",
    );
    if (editing)
      body +=
        '<div class="detail-fields"><label>Rounds<input type="number" min="0" max="100" step="1" data-session="rounds" value="' +
        escape(session.rounds) +
        '" placeholder="Optional"></label><label>Effort (1–10)<input type="number" min="1" max="10" step="1" data-session="effort" value="' +
        escape(session.effort) +
        '" placeholder="Optional"></label></div><label>Cardio notes<textarea rows="2" maxlength="10000" data-session="notes" placeholder="Activity, substitutions, timing…">' +
        escape(session.notes) +
        "</textarea></label>";
    else if (workout)
      body +=
        "<p>" +
        (session.rounds !== "" && session.rounds != null
          ? escape(session.rounds) + " rounds"
          : "No rounds recorded") +
        (session.effort ? " · Effort: " + escape(session.effort) + "/10" : "") +
        "</p>" +
        (session.notes
          ? '<p class="preserve-lines">' + escape(session.notes) + "</p>"
          : "");
  }
  return (
    '<details class="panel reference-card session-card"><summary>' +
    title +
    (editing && kind !== "cooldown"
      ? ' <span class="optional">optional</span>'
      : "") +
    "</summary><div>" +
    body +
    "</div></details>"
  );
}
