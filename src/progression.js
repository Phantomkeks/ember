import { PLANS, PLATES, sortedWorkouts } from "./data.js";

const normalize = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
const isBand = (item) =>
  item.equipment === "band" || /\bband\b/i.test(item.name);
const filled = (value) =>
  value !== "" && value != null && Number.isFinite(Number(value));

export function repBounds(range) {
  const match = String(range || "").match(
    /^\s*(\d+)(?:\s*[–—-]\s*(\d+))?(?:\s*(?:\/.*|reps))?\s*$/i,
  );
  if (!match) return null;
  const lower = Number(match[1]),
    upper = Number(match[2] || match[1]);
  return lower > 0 && upper >= lower ? { lower, upper } : null;
}

export function exerciseHistory(workouts, target, template, options = {}) {
  return sortedWorkouts(workouts)
    .filter(
      (workout) =>
        workout.id !== options.excludeId &&
        (!options.beforeDate || workout.workout_date <= options.beforeDate) &&
        (workout.template || null) === (template || null),
    )
    .flatMap((workout) => {
      const exercise = workout.exercises.find(
        (item) =>
          normalize(item.name) === normalize(target.name) &&
          Boolean(item.unilateral) === Boolean(target.unilateral) &&
          isBand(item) === isBand(target),
      );
      return exercise ? [{ workout, exercise }] : [];
    });
}

function uniformWeight(exercise) {
  const weights = exercise.sets.map((set) =>
    filled(set.weight) ? Number(set.weight) : null,
  );
  return weights.length &&
    weights[0] !== null &&
    weights.every((weight) => weight === weights[0])
    ? weights[0]
    : null;
}

export function analyzeProgression(workouts, target, template, options = {}) {
  const history = exerciseHistory(workouts, target, template, options);
  const bounds = repBounds(target.range);
  const planned = Number(
    target.plannedSets || (typeof target.sets === "number" ? target.sets : 0),
  );
  const latest = history[0];
  const weight = latest ? uniformWeight(latest.exercise) : null;
  const base = {
    history: history.slice(0, 4),
    weight,
    targetWeight: null,
    bounds,
    planned,
    loadChanged:
      weight !== null &&
      history.some((entry) => {
        const previousLoad = uniformWeight(entry.exercise);
        return previousLoad !== null && previousLoad !== weight;
      }),
  };
  const result = (status, title, message) => {
    const steps = [];
    const resistance = isBand(target)
      ? "the same band and tension"
      : weight === 0
        ? "the same variation"
        : weight + " kg";
    const sides = target.unilateral ? " on both sides" : "";
    if (bounds && planned > 0 && weight !== null) {
      if (status === "increase" || status === "consider") {
        steps.push(
          (status === "consider"
            ? "Weight: if you had at least 2 reps left in both sessions, try "
            : "Weight: use ") +
            base.targetWeight +
            " kg (+" +
            Number((base.targetWeight - weight).toFixed(1)) +
            " kg). If the jump is too large for controlled reps, stay at " +
            weight +
            " kg.",
        );
        steps.push(
          "Reps: start near " +
            bounds.lower +
            " per set" +
            sides +
            ", then build back toward " +
            bounds.upper +
            " with controlled technique.",
        );
      } else if (status === "band") {
        steps.push(
          "Resistance: try a slightly stronger band or more tension. Record the band and setup in exercise notes.",
        );
        steps.push(
          "Reps: start near " +
            bounds.lower +
            " per set" +
            sides +
            ", then build back toward " +
            bounds.upper +
            " with controlled technique.",
        );
      } else if (status === "variation") {
        steps.push(
          "Variation: try a slightly harder version. Log it under a new exercise name to track it separately.",
        );
        steps.push(
          "Reps: start near the lower end of the new variation’s range and build up with controlled technique.",
        );
      } else if (status === "repeat") {
        steps.push("Resistance: keep " + resistance + ".");
        steps.push(
          "Reps: repeat " +
            bounds.upper +
            " on every set" +
            sides +
            " on another day. Finish the last set with at least 2 reps left.",
        );
      } else if (status === "build" || status === "rebuilding") {
        steps.push(
          "Reps: aim for one more total rep across your sets" +
            sides +
            ", within " +
            bounds.lower +
            "–" +
            bounds.upper +
            " and with controlled technique.",
        );
        steps.push("Resistance: keep " + resistance + ".");
      } else if (status === "hold") {
        steps.push(
          "Resistance: keep " +
            resistance +
            ". Complete every planned set with controlled technique and at least 2 reps left on the last set.",
        );
      }
      steps.push("Sets: keep " + planned + ".");
    }
    return { ...base, status, title, message, steps };
  };
  if (!latest)
    return result(
      "new",
      "Log your first session",
      "Save your working sets to see what to aim for next time.",
    );
  if (!bounds || !Number.isInteger(planned) || planned < 1)
    return result(
      "unknown",
      "Set a target",
      "Add a target rep range and planned set count to get a next-workout recommendation.",
    );
  if (weight === null)
    return result(
      "hold",
      "Compare the same load",
      "Your latest sets use different weights or have a missing weight. Use the same working weight for every set before increasing it.",
    );
  if (options.currentWeight != null && options.currentWeight !== weight)
    return result(
      "build",
      "Build at this weight",
      "You changed the weight. Build toward " +
        bounds.upper +
        " reps on all " +
        planned +
        " sets at this load.",
    );

  // A second session on the same calendar day is not another progression milestone.
  const previous = history.find(
    (entry) => entry.workout.workout_date < latest.workout.workout_date,
  );
  const atCeiling = (entry) => {
    const item = entry.exercise;
    const recordedBounds = repBounds(item.range);
    return (
      item.sets.length === planned &&
      (!item.plannedSets || item.plannedSets === planned) &&
      (!recordedBounds ||
        (recordedBounds.upper === bounds.upper &&
          recordedBounds.lower === bounds.lower)) &&
      uniformWeight(item) === weight &&
      item.sets.every(
        (set) =>
          filled(set.reps) &&
          Number(set.reps) >= bounds.upper &&
          (!item.unilateral ||
            (filled(set.rightReps) && Number(set.rightReps) >= bounds.upper)),
      )
    );
  };
  if (
    latest.exercise.sets.length !== planned ||
    (latest.exercise.plannedSets && latest.exercise.plannedSets !== planned)
  )
    return result(
      "hold",
      "Complete the planned sets",
      "Your latest session has a different set count from the " +
        planned +
        " planned sets. Complete the full target before increasing resistance.",
    );
  const previousWeight = previous ? uniformWeight(previous.exercise) : null;
  const higherWeight =
    !isBand(target) &&
    weight > 0 &&
    previousWeight !== null &&
    weight > previousWeight;
  if (!atCeiling(latest) && higherWeight)
    return result(
      "rebuilding",
      "Build reps at the new weight",
      "You increased from " +
        previousWeight +
        " to " +
        weight +
        " kg. A drop in reps is normal. Build back through " +
        bounds.lower +
        "–" +
        bounds.upper +
        " reps before increasing again. If you repeatedly fall below " +
        bounds.lower +
        " with controlled technique, reduce the weight.",
    );
  if (!atCeiling(latest))
    return result(
      "build",
      "Build reps",
      "Work toward " +
        bounds.upper +
        " reps on all " +
        planned +
        " sets" +
        (target.unilateral ? ", on both sides." : "."),
    );
  if (!previous || !atCeiling(previous))
    return result(
      "repeat",
      "Confirm the rep target",
      "You reached " +
        bounds.upper +
        " reps on all " +
        planned +
        " sets" +
        (target.unilateral ? " on both sides" : "") +
        " in your latest session. Repeat this once before increasing resistance.",
    );
  const lastTwo = [latest, previous];
  if (
    lastTwo.some(
      (entry) => filled(entry.exercise.rir) && Number(entry.exercise.rir) < 2,
    )
  )
    return result(
      "hold",
      "Keep this resistance",
      "You reached the upper rep target twice, but had fewer than 2 reps left on the last set in at least one session. Repeat at this resistance until you have more room to progress.",
    );
  const missingEffort = lastTwo.some((entry) => !filled(entry.exercise.rir));
  if (isBand(target))
    return result(
      "band",
      "Consider a stronger band",
      "You reached the upper rep target in two consecutive sessions on different days. Increase only if both used the same band and tension, with controlled technique and at least 2 reps left on the last set.",
    );
  if (weight === 0)
    return result(
      "variation",
      "Consider a harder variation",
      "You reached the upper rep target in two consecutive sessions on different days. Try a harder variation only if technique was controlled and you had at least 2 reps left on the last set in both sessions.",
    );
  const next = PLATES.find(([load]) => load > weight + 0.001)?.[0];
  if (!next)
    return result(
      "hold",
      "Review the next load",
      "You reached the upper rep target twice. Your plate guide has no heavier weight available; check your equipment for a suitable next step.",
    );
  base.targetWeight = next;
  return result(
    missingEffort ? "consider" : "increase",
    missingEffort
      ? "Check effort before increasing"
      : "Increase to " + next + " kg",
    "All " +
      planned +
      " sets" +
      (target.unilateral ? " on both sides" : "") +
      " reached " +
      bounds.upper +
      " reps at " +
      weight +
      " kg in two consecutive sessions on different days. " +
      (missingEffort
        ? "Last-set effort is missing for one or both sessions. Increase only if you had at least 2 reps left with controlled technique in each session; otherwise, repeat this weight and record your last-set RIR."
        : "You had at least 2 reps left on the last set in both."),
  );
}

export function progressionReport(workouts) {
  const entries = new Map();
  for (const workout of sortedWorkouts(workouts)) {
    for (const item of workout.exercises) {
      const key =
        (workout.template || "custom") +
        ":" +
        normalize(item.name) +
        ":" +
        Boolean(item.unilateral) +
        ":" +
        isBand(item);
      if (entries.has(key)) continue;
      const source = PLANS[workout.template]?.exercises.find(
        (exercise) =>
          normalize(exercise.name) === normalize(item.name) &&
          Boolean(exercise.unilateral) === Boolean(item.unilateral) &&
          isBand(exercise) === isBand(item),
      );
      const target = source || { ...item, plannedSets: item.plannedSets || 0 };
      entries.set(key, {
        key,
        name: item.name,
        template: workout.template || null,
        analysis: analyzeProgression(workouts, target, workout.template),
      });
    }
  }
  return [...entries.values()]
    .filter(
      (entry) =>
        !entry.analysis.loadChanged ||
        ["increase", "consider"].includes(entry.analysis.status),
    )
    .sort(
      (a, b) =>
        (a.template || "Custom").localeCompare(b.template || "Custom") ||
        a.name.localeCompare(b.name),
    );
}
