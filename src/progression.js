import { PLANS, PLATES, SMALL_STEPS, sortedWorkouts } from "./data.js";
import { formatRest } from "./rest-timer.js";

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

// History is kept per plan: an exercise in both A and B (e.g. lateral raises) has
// different set counts there, so each plan's sessions are compared only with each other.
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

// Sets beyond the planned count are extra volume and do not affect progression.
const workingSets = (exercise, planned) =>
  planned > 0 ? exercise.sets.slice(0, planned) : exercise.sets;

function uniformWeight(exercise, planned = 0) {
  const weights = workingSets(exercise, planned).map((set) =>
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
  const weight = latest ? uniformWeight(latest.exercise, planned) : null;
  const base = {
    history: history.slice(0, 4),
    weight,
    targetWeight: null,
    bounds,
    planned,
  };
  const loads = (target.smallSteps ? [...PLATES, ...SMALL_STEPS] : PLATES)
    .map(([load]) => load)
    .sort((x, y) => x - y);
  const resistanceLabel = () =>
    isBand(target)
      ? "the same band"
      : weight === 0
        ? "bodyweight"
        : weight + " kg";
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
        // A load outside the plate guide (e.g. the 16 kg kettlebell) has no next step of its own.
        if (!loads.some((load) => Math.abs(load - weight) < 0.001))
          steps.push(
            "Equipment: load a dumbbell to " +
              base.targetWeight +
              " kg using the plate guide, then log it under this exercise.",
          );
        steps.push(
          (status === "consider"
            ? "Weight: if you had at least 1 rep left in both sessions, try "
            : "Weight: use ") +
            base.targetWeight +
            " kg (+" +
            Number((base.targetWeight - weight).toFixed(2)) +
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
      } else if (status === "reduce" || status === "stalled") {
        const lower =
          base.targetWeight !== null
            ? "use " +
              base.targetWeight +
              " kg (−" +
              Number((weight - base.targetWeight).toFixed(2)) +
              " kg)"
            : isBand(target)
              ? "use a lighter band or less tension"
              : weight === 0
                ? "use an easier or assisted variation and log it under its own name"
                : "use a lighter weight";
        const label = isBand(target) ? "Resistance: " : "Weight: ";
        if (status === "stalled") {
          steps.push(
            "Recovery: check sleep and stress, rest at least " +
              formatRest(target.pairRest || target.rest || 90) +
              (target.superset
                ? " after each superset pair"
                : " between sets") +
              " and finish the last set with 1–2 reps left.",
          );
          steps.push(
            label +
              "keep " +
              resistance +
              " for one more session. If your reps still don't go up, " +
              lower +
              ".",
          );
        } else {
          steps.push(label + lower + ".");
          steps.push(
            "Reps: build from " +
              bounds.lower +
              " per set" +
              sides +
              " toward " +
              bounds.upper +
              " with controlled technique, then increase again.",
          );
        }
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
          (target.nextStep
            ? "Variation: " + target.nextStep
            : "Variation: try a slightly harder version.") +
            " Log it under a new exercise name to track it separately.",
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
            " on another day. Finish the last set with at least 1 rep left.",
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
            ". Complete every planned set with controlled technique and at least 1 rep left on the last set.",
        );
      }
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
  // A second session on the same calendar day is not another progression milestone.
  const previous = history.find(
    (entry) => entry.workout.workout_date < latest.workout.workout_date,
  );
  const atCeiling = (entry) => {
    const item = entry.exercise;
    const recordedBounds = repBounds(item.range);
    return (
      item.sets.length >= planned &&
      (!item.plannedSets || item.plannedSets >= planned) &&
      (!recordedBounds ||
        (recordedBounds.upper === bounds.upper &&
          recordedBounds.lower === bounds.lower)) &&
      uniformWeight(item, planned) === weight &&
      workingSets(item, planned).every(
        (set) =>
          filled(set.reps) &&
          Number(set.reps) >= bounds.upper &&
          (!item.unilateral ||
            (filled(set.rightReps) && Number(set.rightReps) >= bounds.upper)),
      )
    );
  };
  if (
    latest.exercise.sets.length < planned ||
    (latest.exercise.plannedSets && latest.exercise.plannedSets < planned)
  )
    return result(
      "hold",
      "Complete the planned sets",
      "Your latest session has fewer sets than the " +
        planned +
        " planned sets. Complete the full target before increasing resistance.",
    );
  const previousWeight = previous
    ? uniformWeight(previous.exercise, planned)
    : null;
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
  if (!atCeiling(latest)) {
    // Consecutive sessions on different days at the latest weight, newest first.
    const streak = [];
    for (const entry of history) {
      if (
        streak.length &&
        entry.workout.workout_date === streak.at(-1).workout.workout_date
      )
        continue;
      if (uniformWeight(entry.exercise, planned) !== weight) break;
      if (entry.exercise.sets.length < planned) break;
      streak.push(entry);
    }
    const totalReps = (entry) =>
      workingSets(entry.exercise, planned).reduce(
        (sum, set) =>
          sum +
          (Number(set.reps) || 0) +
          (entry.exercise.unilateral ? Number(set.rightReps) || 0 : 0),
        0,
      );
    const belowRange = (entry) =>
      workingSets(entry.exercise, planned).some(
        (set) =>
          Number(set.reps) < bounds.lower ||
          (entry.exercise.unilateral && Number(set.rightReps) < bounds.lower),
      );
    const noGain = (count) =>
      streak.length >= count &&
      totalReps(streak[0]) <= totalReps(streak[count - 1]);
    const lighter = () => {
      if (isBand(target) || weight === 0) return null;
      const options = loads.filter((load) => load < weight - 0.001);
      return options.length ? options.at(-1) : null;
    };
    const reduceTitle = () =>
      base.targetWeight !== null
        ? "Reduce to " + base.targetWeight + " kg"
        : "Make it easier";
    if (streak.length >= 2 && belowRange(streak[0]) && belowRange(streak[1])) {
      base.targetWeight = lighter();
      return result(
        "reduce",
        reduceTitle(),
        "Some sets stayed below " +
          bounds.lower +
          " reps in your last two sessions at " +
          resistanceLabel() +
          ". Go one step lighter and build back up through " +
          bounds.lower +
          "–" +
          bounds.upper +
          " reps.",
      );
    }
    if (noGain(4)) {
      base.targetWeight = lighter();
      return result(
        "reduce",
        reduceTitle(),
        "Your total reps have not gone up for 4 sessions at " +
          resistanceLabel() +
          ". Go one step lighter, build back up through " +
          bounds.lower +
          "–" +
          bounds.upper +
          " reps and try this weight again later.",
      );
    }
    if (noGain(3)) {
      base.targetWeight = lighter();
      return result(
        "stalled",
        "Progress has stalled",
        "Your total reps have not gone up for 3 sessions at " +
          resistanceLabel() +
          ". Check your recovery first; if the next session is not better, go one step lighter.",
      );
    }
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
  }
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
  // Averaging 2+ reps per set above the range shows the load is too light, even when
  // the last set went to failure or effort was not logged.
  const overshoot = (entry) => {
    const sets = workingSets(entry.exercise, planned);
    const reps = sets.flatMap((set) =>
      entry.exercise.unilateral
        ? [Number(set.reps), Number(set.rightReps)]
        : [Number(set.reps)],
    );
    return (
      reps.reduce((sum, value) => sum + value, 0) / reps.length >=
      bounds.upper + 2
    );
  };
  const overshot = lastTwo.some(overshoot);
  if (
    lastTwo.some(
      // The plan trains at 1–3 RIR, so only a set taken to failure blocks an increase.
      (entry) =>
        filled(entry.exercise.rir) &&
        Number(entry.exercise.rir) < 1 &&
        !overshoot(entry),
    )
  )
    return result(
      "hold",
      "Keep this resistance",
      "You reached the upper rep target twice, but took the last set to failure (0 reps left) in at least one session. Repeat at this resistance until you have at least 1 rep left.",
    );
  const missingEffort = lastTwo.some(
    (entry) => !filled(entry.exercise.rir) && !overshoot(entry),
  );
  if (isBand(target))
    return result(
      "band",
      "Consider a stronger band",
      "You reached the upper rep target in two consecutive sessions on different days. Increase only if both used the same band and tension, with controlled technique and at least 1 rep left on the last set.",
    );
  if (weight === 0)
    return result(
      "variation",
      "Consider a harder variation",
      "You reached the upper rep target in two consecutive sessions on different days. Try a harder variation only if technique was controlled and you had at least 1 rep left on the last set in both sessions.",
    );
  const next = loads.find((load) => load > weight + 0.001);
  if (!next && target.nextStep)
    return result(
      "variation",
      "Move to a harder variation",
      "You reached the upper rep target twice at " +
        weight +
        " kg, the heaviest load in your plate guide. Switch to a harder variation only if technique was controlled and you had at least 1 rep left on the last set in both sessions.",
    );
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
        ? "Last-set effort is missing for one or both sessions. Increase only if you had at least 1 rep left with controlled technique in each session; otherwise, repeat this weight and record your last-set RIR."
        : overshot
          ? "Your reps went well above the range, so this weight is too light for it."
          : "You had at least 1 rep left on the last set in both."),
  );
}

// Plan exercises use the plan's targets unless the logged rep range was changed;
// other exercises use their own logged targets.
export function progressionTarget(item, template) {
  const source = PLANS[template]?.exercises.find(
    (exercise) =>
      normalize(exercise.name) === normalize(item.name) &&
      Boolean(exercise.unilateral) === Boolean(item.unilateral) &&
      isBand(exercise) === isBand(item),
  );
  if (!source) return { ...item, plannedSets: item.plannedSets || 0 };
  return repBounds(item.range) && item.range !== source.range
    ? { ...source, range: item.range }
    : source;
}

// New sessions start from the latest logged loads, or the next load once an increase is due.
export function startingWeights(workouts, item, template) {
  const advice = analyzeProgression(
    workouts,
    progressionTarget(item, template),
    template,
  );
  if (
    (advice.status === "increase" || advice.status === "reduce") &&
    advice.targetWeight !== null
  )
    return item.sets.map(() => advice.targetWeight);
  const latest = advice.history[0]?.exercise;
  if (!latest?.sets.length) return null;
  return item.sets.map((_, index) => {
    const set = latest.sets[Math.min(index, latest.sets.length - 1)];
    return filled(set.weight) ? Number(set.weight) : "";
  });
}

// Fills a new draft's loads from history. Unnamed exercises have no history to use.
export function applyStartingWeights(workouts, draft) {
  for (const item of draft.exercises) {
    if (!item.name.trim()) continue;
    const weights = startingWeights(workouts, item, draft.template);
    if (weights)
      item.sets.forEach((set, index) => {
        set.weight = weights[index];
      });
  }
  return draft;
}

// One point per saved session, oldest first, for the Plan page progress chart. Weight is
// the heaviest working set; reps are per working set and in total (the weaker side when
// unilateral, so a chart never overstates the left/right pair). `top` marks a session
// where every planned set reached the top of the rep range.
export function progressSeries(workouts, target, template) {
  const planned = Number(
    target.plannedSets || (typeof target.sets === "number" ? target.sets : 0),
  );
  const bounds = repBounds(target.range);
  return exerciseHistory(workouts, target, template)
    .map(({ workout, exercise }) => {
      const sets = workingSets(exercise, planned).filter((set) =>
        filled(set.reps),
      );
      if (!sets.length) return null;
      const reps = sets.map((set) =>
        exercise.unilateral && filled(set.rightReps)
          ? Math.min(Number(set.reps), Number(set.rightReps))
          : Number(set.reps),
      );
      return {
        id: workout.id,
        date: workout.workout_date,
        weight: Math.max(
          ...sets.map((set) => (filled(set.weight) ? Number(set.weight) : 0)),
        ),
        sets: reps,
        reps: reps.reduce((sum, value) => sum + value, 0),
        top: Boolean(
          bounds &&
          planned > 0 &&
          reps.length >= planned &&
          reps.every((value) => value >= bounds.upper),
        ),
      };
    })
    .filter(Boolean)
    .reverse();
}

// What the progression advice suggests for the next session, as a chart point.
function nextPoint(advice, latest) {
  const { bounds, planned, status, targetWeight, title } = advice;
  if (!latest || !bounds || !(planned > 0)) return null;
  const point = (weight, sets) => ({
    weight,
    sets,
    reps: sets.reduce((sum, value) => sum + value, 0),
    title,
  });
  const even = (reps) => Array.from({ length: planned }, () => reps);
  if (
    targetWeight !== null &&
    ["increase", "consider", "reduce", "stalled"].includes(status)
  )
    return point(targetWeight, even(bounds.lower));
  if (status === "build" || status === "rebuilding") {
    // One more rep in total, on the set that is furthest behind.
    const sets = Array.from({ length: planned }, (_, index) =>
      Math.min(bounds.upper, latest.sets[index] ?? bounds.lower),
    );
    const weakest = sets.lastIndexOf(Math.min(...sets));
    if (sets[weakest] < bounds.upper) sets[weakest] += 1;
    return point(latest.weight, sets);
  }
  if (status === "repeat") return point(latest.weight, even(bounds.upper));
  return null;
}

// Everything a progress chart needs for one planned exercise. `limit` keeps the
// most recent sessions; pass Infinity for the whole history.
export function exerciseProgress(workouts, item, template, limit = 12) {
  const target = progressionTarget(item, template);
  const all = progressSeries(workouts, target, template);
  const advice = analyzeProgression(workouts, target, template);
  return {
    series: all.slice(-limit),
    total: all.length,
    // Bands and bodyweight have no meaningful kg line, so their charts show reps only.
    loaded: !isBand(target) && all.some((point) => point.weight > 0),
    bounds: advice.bounds,
    planned: advice.planned,
    next: nextPoint(advice, all.at(-1)),
  };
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
      entries.set(key, {
        key,
        name: item.name,
        template: workout.template || null,
        analysis: analyzeProgression(
          workouts,
          progressionTarget(item, workout.template),
          workout.template,
        ),
      });
    }
  }
  return [...entries.values()].sort(
    (a, b) =>
      (a.template || "Custom").localeCompare(b.template || "Custom") ||
      a.name.localeCompare(b.name),
  );
}
