import { PLANS, CARDIO_GUIDANCE } from "./data.js";
const routines = {
  warmup:
    '<ul class="routine-list"><li><div><strong>Arm Circles &amp; Horizontal Swings</strong><small>10 reps each</small></div></li><li><div><strong>Jumping Jacks</strong><small>50 reps</small></div></li><li><div><strong>Bodyweight Squats</strong><small>15 reps</small></div></li><li><div><strong>Glute Bridges</strong><small>15 reps</small></div></li><li><div><strong>Knee Circles</strong><small>5 reps each direction</small></div></li><li><div><strong>Shoulder circles</strong><small>10 reps</small></div></li><li><div><strong>First main lift \u00b7 2 light sets</strong><small>Empty/light before working weight \u2014 especially on cold days before heavy lifts.</small></div></li><li><div><strong>Kettlebell swings</strong><small>Optional \u00b7 2 \u00d7 10 at 16 kg, resting 60\u201390 seconds, after warming up and before squats.</small></div></li></ul>',
  cooldown:
    '<ul class="routine-list"><li><div><strong>Child\'s Pose with Lat Reach</strong></div></li><li><div><strong>Butterfly Sit</strong></div></li><li><div><strong>Lying Needle-Eye Stretch</strong></div></li><li><div><strong>The Hurdle Seat</strong></div></li><li><div><strong>Reverse Plank Hold</strong></div></li></ul>',
};
const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function routineSection(kind, workout, editing = false) {
  const session = workout?.session || {};
  const title = {
    warmup: "Warm-Up",
    cardio: "Cardio after workout",
    cooldown: "Cooldown",
  }[kind];
  let body =
    routines[kind] ||
    (PLANS[workout?.template]
      ? '<ul class="routine-list">' +
        PLANS[workout.template].cardio
          .map(
            (name) =>
              "<li><div><strong>" + escape(name) + "</strong></div></li>",
          )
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
              plan.cardio
                .map((name) => "<li>" + escape(name) + "</li>")
                .join("") +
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
  } else if (editing && kind !== "cooldown")
    body +=
      '<label class="checkbox-label"><input type="checkbox" data-session="' +
      kind +
      '" ' +
      (session[kind] ? "checked" : "") +
      "> Completed</label>";
  else if (workout && !editing && kind !== "cooldown")
    body += "<p>" + (session[kind] ? "Completed" : "Not recorded") + "</p>";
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
