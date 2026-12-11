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
    if (bounds && planned > 0 && weight !== null) {
      if (status === "increase" || status === "consider") {
        steps.push(
          "Weight: increase from " +
            weight +
            " kg to " +
            base.targetWeight +
            " kg (+" +
            Number((base.targetWeight - weight).toFixed(1)) +
            " kg). Use the heavier weight only with controlled technique and at least 2 reps in reserve.",
        );
        steps.push(
          "Reps: rebuild within " +
            bounds.lower +
            "–" +
            bounds.upper +
            ", starting near " +
            bounds.lower +
            " on each set.",
        );
      } else if (status === "band") {
        steps.push(
          "Resistance: try a slightly stronger band only after confirming the same band and tension in both sessions.",
        );
        steps.push(
          "Reps: restart near " +
            bounds.lower +
            " and build toward " +
            bounds.upper +
            ".",
        );
      } else if (status === "variation") {
        steps.push(
          "Variation: choose a harder version and log it under a distinct exercise name.",
        );
        steps.push(
          "Reps: start near the lower end of the new variation’s range.",
        );
      } else if (status === "repeat") {
        steps.push(
          "Reps: repeat " +
            bounds.upper +
            " on every set at the same resistance, with at least 2 reps in reserve.",
        );
      } else if (status === "build" || status === "rebuilding") {
        steps.push(
          "Reps: aim for one more total rep across your sets next time, within " +
            bounds.lower +
            "–" +
            bounds.upper +
            ", while keeping technique controlled.",
        );
        steps.push(
          "Weight: keep " +
            (isBand(target)
              ? "the same band"
              : weight === 0
                ? "the same variation"
                : weight + " kg") +
            " until every set reaches " +
            bounds.upper +
            " twice.",
        );
      } else if (status === "hold") {
        steps.push(
          "Resistance: keep the load steady; complete the planned sets with controlled technique before progressing.",
        );
      }
      steps.push(
        "Sets: keep " +
          planned +
          ". Reaching the rep ceiling calls for a resistance change, not another set.",
      );
    }
    return { ...base, status, title, message, steps };
  };
  if (!latest)
    return result(
      "new",
      "Start recording",
      "Log your working sets to build a progression history.",
    );
  if (!bounds || !Number.isInteger(planned) || planned < 1)
    return result(
      "unknown",
      "Set a target",
      "A rep range and planned set count are needed before suggesting progression.",
    );
  if (weight === null)
    return result(
      "hold",
      "Compare the same load",
      "Your latest sets use different loads. Repeat a consistent working weight before increasing it.",
    );
  if (options.currentWeight != null && options.currentWeight !== weight)
    return result(
      "build",
      "Build at this weight",
      "Your current load differs from the last session. Build toward " +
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
      "Your latest session does not match the " +
        planned +
        " planned sets. Complete them before increasing the load.",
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
        " kg. Fewer reps can be expected after an increase. Keep " +
        planned +
        " sets and build within " +
        bounds.lower +
        "–" +
        bounds.upper +
        " reps. The previous increase recommendation is complete; a new one needs two qualifying sessions at this weight. If you repeatedly cannot reach " +
        bounds.lower +
        " reps with controlled technique, reduce the load.",
    );
  if (!atCeiling(latest))
    return result(
      "build",
      "Build reps",
      "Keep " +
        (isBand(target)
          ? "the same band"
          : weight === 0
            ? "this variation"
            : weight + " kg") +
        " and work toward " +
        bounds.upper +
        " reps on all " +
        planned +
        " sets" +
        (target.unilateral ? ", on both sides." : "."),
    );
  if (!previous || !atCeiling(previous))
    return result(
      "repeat",
      "Repeat the result",
      "You reached the rep ceiling once. Repeat " +
        bounds.upper +
        " reps on all " +
        planned +
        " sets at the same resistance on another day.",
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
      "The rep target was reached twice, but the recorded last-set RIR is below 2. Repeat with controlled technique and more reps in reserve.",
    );
  const missingEffort = lastTwo.some((entry) => !filled(entry.exercise.rir));
  if (isBand(target))
    return result(
      "band",
      "Consider a stronger band",
      "The rep target was reached twice. If you used the same band and tension, with controlled technique and at least 2 reps left, try a stronger band or slightly more tension. Record the band in exercise notes.",
    );
  if (weight === 0)
    return result(
      "variation",
      "Consider a harder variation",
      "The rep target was reached twice. If technique was controlled and you had at least 2 reps left, try a harder variation and log it under a distinct exercise name.",
    );
  const next = PLATES.find(([load]) => load > weight + 0.001)?.[0];
  if (!next)
    return result(
      "hold",
      "Review the next load",
      "The rep target was reached twice, but no heavier load is listed in your plate guide. Review your equipment before increasing resistance.",
    );
  base.targetWeight = next;
  const jump = Number((next - weight).toFixed(1));
  return result(
    missingEffort ? "consider" : "increase",
    missingEffort
      ? "Consider increasing weight to " + next + " kg"
      : "Increase weight to " + next + " kg",
    "All " +
      planned +
      " sets reached " +
      bounds.upper +
      " reps in two consecutive sessions at " +
      weight +
      " kg. " +
      (missingEffort
        ? "RIR was not recorded for both sessions; increase only if technique was controlled and you had at least 2 reps left. "
        : "Both sessions had at least 2 RIR on the last set. ") +
      "Increase the weight from " +
      weight +
      " kg to " +
      next +
      " kg (+" +
      jump +
      " kg), then rebuild from " +
      bounds.lower +
      " reps. If the jump is too large, keep this load and build controlled reps first.",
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
