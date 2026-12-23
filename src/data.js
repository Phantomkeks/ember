import { exerciseNameKey, exerciseTechnique } from "./exercise-guidance.js";

export const WORKOUT_LIMITS = Object.freeze({ exercises: 100, sets: 100 });

export const PLATES = [
  [2.4, "No plates"],
  [4.9, "1.25"],
  [7.4, "2.5"],
  [9.9, "2.5 + 1.25"],
  [12.4, "5"],
  [14.9, "5 + 1.25"],
  [17.4, "5 + 2.5"],
  [19.9, "5 + 2.5 + 1.25"],
  [22.4, "5 + 5"],
  [24.9, "5 + 5 + 1.25"],
  [27.4, "5 + 5 + 2.5"],
  [29.9, "5 + 5 + 2.5 + 1.25"],
];
// Half steps put one extra 1.25 kg plate on one end. The slight imbalance is fine for
// light isolation lifts, so only exercises marked smallSteps use them.
export const SMALL_STEPS = [
  [3.65, "1.25 | none"],
  [6.15, "2.5 | 1.25"],
  [8.65, "2.5 + 1.25 | 2.5"],
  [11.15, "5 | 2.5 + 1.25"],
  [13.65, "5 + 1.25 | 5"],
  [16.15, "5 + 2.5 | 5 + 1.25"],
  [18.65, "5 + 2.5 + 1.25 | 5 + 2.5"],
  [21.15, "5 + 5 | 5 + 2.5 + 1.25"],
  [23.65, "5 + 5 + 1.25 | 5 + 5"],
  [26.15, "5 + 5 + 2.5 | 5 + 5 + 1.25"],
  [28.65, "5 + 5 + 2.5 + 1.25 | 5 + 5 + 2.5"],
];
export const CARDIO_GUIDANCE = [
  "Start with one hard cardio circuit per week and one round. Build to two rounds when recovery is good. Keep effort around 7–8/10 with controlled movements.",
  "Timer: 1 min preparation, 8 exercises × (30 sec work + 15 sec recovery), then 1 min easing down: 8 min for one round. Add 1 min easy walking and another 6 min round for a 15 min two-round session.",
  "Use stepping versions or standing knee drives when needed. Keep harder cardio modest while increasing strength volume; moderate cardio or a walk is optional on other days.",
];

const exercise = (
  name,
  sets,
  range,
  weight,
  rest,
  note,
  unilateral = false,
) => ({
  name,
  sets,
  range,
  weight,
  rest,
  note: `${exerciseTechnique(name)} ${note}`.trim(),
  unilateral,
});
// Straight-knee raises train both calf muscles, so no separate seated raise is needed.
const calfRaise = exercise(
  "Supported single-leg calf raise",
  3,
  "10–20 / leg",
  0,
  90,
  "Start with bodyweight. Rest after both legs. Start with the weaker side and match reps. When 20 reps feel easy, use a step edge for a full stretch, then hold a dumbbell in your free hand; log each variation under its own name.",
  true,
);

// Shown by the progression advice once the exercise outgrows its heaviest load
// (or, for bodyweight exercises, the current variation).
const nextStep = (item, text) => ({ ...item, nextStep: text });

const smallSteps = (item) => ({
  ...item,
  note: `${item.note} Small steps: add one 1.25 kg plate to the same end of each dumbbell, e.g. 7.4 → 8.65 kg.`,
  smallSteps: true,
});

// Supersets alternate two exercises for different muscles and rest only after
// the pair: the same hard sets as before, in much less time.
const superset = (first, second, rest) => {
  const extra =
    first.sets === second.sets
      ? ""
      : " Do the extra set of the exercise with more sets on its own.";
  return [
    {
      ...first,
      rest: 15,
      pairRest: rest,
      superset: second.name,
      note: `Superset: after each set, go straight to ${second.name}, then rest.${extra} ${first.note}`,
    },
    {
      ...second,
      rest,
      pairRest: rest,
      superset: first.name,
      note: `Superset: after each set, rest ${rest} sec, then return to ${first.name}.${extra} ${second.note}`,
    },
  ];
};

export const PLANS = {
  A: {
    name: "Workout A",
    subtitle: "Squat, row & shoulders",
    muscles: "Squat · Row · Press · Push-up · Hamstrings · Shoulders · Arms",
    exercises: [
      nextStep(
        exercise(
          "Goblet squat",
          3,
          "10–15",
          17.4,
          120,
          "One weight, not a pair. Once 29.9 kg (the heaviest dumbbell) reaches 15 reps, switch to Bulgarian split squats.",
        ),
        "Switch to Bulgarian split squats with your rear foot on the bench, holding a dumbbell in each hand. If the handle has room, you can instead load one dumbbell beyond 29.9 kg for goblet squats.",
      ),
      ...superset(
        nextStep(
          exercise(
            "Full push-up",
            3,
            "8–15",
            0,
            120,
            "Bodyweight. Keep full and assisted reps separate; note any variation.",
          ),
          "Put your feet on the bench (feet-elevated push-up). When that reaches 15 reps, add a resistance band across your upper back (band-resisted push-up).",
        ),
        exercise(
          "Dumbbell bent-over row",
          3,
          "8–12",
          14.9,
          120,
          "Weight per dumbbell. Log a supported single-arm variation separately.",
        ),
        90,
      ),
      ...superset(
        exercise(
          "Half-kneeling single-arm overhead press",
          3,
          "8–12 / arm",
          9.9,
          120,
          "One dumbbell. Start with the weaker arm and match the other. Rest after both arms. The 16 kg kettlebell works once you reach that load; log it under its own name.",
          true,
        ),
        calfRaise,
        90,
      ),
      ...superset(
        exercise(
          "Sliding leg curl",
          3,
          "6–12",
          0,
          90,
          "Bodyweight. Use sliders, towels on a smooth floor or socks. Log a single-leg version separately.",
        ),
        nextStep(
          exercise("Dead bug", 2, "6–10 / side", 0, 75, "Bodyweight.", true),
          "Slow each reach to 3 seconds with a 2-second hold at full extension. When that reaches 10 per side, hold a light dumbbell (2.4–4.9 kg) over your chest with both hands.",
        ),
        75,
      ),
      ...superset(
        smallSteps(
          exercise(
            "Lateral raise",
            2,
            "10–20",
            7.4,
            90,
            "Weight per dumbbell.",
          ),
        ),
        smallSteps(
          exercise(
            "Dumbbell curl",
            2,
            "8–15",
            7.4,
            90,
            "Weight per dumbbell. Choose this load independently of Zottman curls; it is usually heavier.",
          ),
        ),
        75,
      ),
      ...superset(
        smallSteps(
          exercise(
            "Rear-delt fly",
            2,
            "12–20",
            7.4,
            90,
            "Weight per dumbbell. Choose this load independently of lateral raises.",
          ),
        ),
        smallSteps(
          exercise(
            "Single-arm overhead triceps extension",
            2,
            "8–15 / arm",
            7.4,
            90,
            "Start with the left arm and match the right. Rest after both arms.",
            true,
          ),
        ),
        75,
      ),
    ],
    cardio: [
      "Side-step punches",
      "Skater hops or steps",
      "Butt kicks",
      "Jumping jacks",
      "Standing cross-body knee drives",
      "Imaginary rope jumps",
      "High knees",
      "Clap-under kicks",
    ],
  },
  B: {
    name: "Workout B",
    subtitle: "Hinge, press & arms",
    muscles: "RDL · Bench press · Row · Lunge · Lats · Arms",
    exercises: [
      nextStep(
        exercise(
          "Dumbbell Romanian deadlift",
          3,
          "12–15",
          14.9,
          120,
          "Weight per dumbbell.",
        ),
        "Switch to a B-stance RDL (rear foot lightly on its toes), then a single-leg RDL. If your grip gives out before your hamstrings, use lifting straps.",
      ),
      ...superset(
        exercise(
          "Dumbbell bench press",
          3,
          "8–12",
          14.9,
          120,
          "Weight per dumbbell. Choose this load independently of the RDL. A floor press is a separate variation.",
        ),
        exercise(
          "Supported single-arm row",
          3,
          "10–15 / side",
          16,
          120,
          "16 kg kettlebell or a dumbbell. The kettlebell has no heavier step, so continue with a 17.4 kg dumbbell when it is time to increase. Match both sides. Rest after both sides.",
          true,
        ),
        90,
      ),
      exercise(
        "Dumbbell reverse lunge",
        3,
        "8–12 / leg",
        14.9,
        120,
        "Weight per dumbbell. Rest after both legs.",
        true,
      ),
      ...superset(
        exercise(
          "Dumbbell pullover",
          2,
          "10–15",
          9.9,
          90,
          "One weight, not a pair. Pull with your lats rather than bending your elbows.",
        ),
        nextStep(
          exercise("Reverse crunch", 2, "10–20", 0, 60, "Bodyweight."),
          "Lower your legs over 3 seconds and pause before each rep. When that reaches 20, lie on the bench and hold its edge behind your head for a longer range (bench reverse crunch).",
        ),
        75,
      ),
      ...superset(
        smallSteps(
          exercise(
            "Lateral raise",
            2,
            "10–20",
            7.4,
            90,
            "Weight per dumbbell. Use lower kg if needed for control after pressing and rowing.",
          ),
        ),
        calfRaise,
        75,
      ),
      ...superset(
        smallSteps(
          exercise(
            "Zottman Curls",
            3,
            "8–15",
            7.4,
            90,
            "Weight per dumbbell. The palms-down lowering limits the load; Workout A uses a standard curl for heavier work.",
          ),
        ),
        smallSteps(
          exercise(
            "Single-arm overhead triceps extension",
            3,
            "8–15 / arm",
            7.4,
            90,
            "Start with the left arm and match the right. Rest after both arms.",
            true,
          ),
        ),
        75,
      ),
    ],
    cardio: [
      "Jumping jack + side punches",
      "Imaginary rope jumps",
      "Squat + punches",
      "Butt kicks",
      "Incline mountain climbers (or standing knee drives)",
      "Front/side jacks",
      "High knees",
      "Side-step punches",
    ],
  },
};

// Superset position of exercises[index], using the plan's pairs. Works for plan
// lists and drafts; a pair only counts while both exercises are still adjacent.
export function supersetInfo(exercises, index, template) {
  const plan = PLANS[template]?.exercises || [];
  const source = (item) =>
    plan.find(
      (exercise) =>
        exerciseNameKey(exercise.name) === exerciseNameKey(item?.name),
    );
  const pairAt = (at) => {
    const first = source(exercises[at]);
    return Boolean(
      first?.superset &&
      first.rest < first.pairRest &&
      exerciseNameKey(exercises[at + 1]?.name) ===
        exerciseNameKey(first.superset),
    );
  };
  const start = pairAt(index) ? index : pairAt(index - 1) ? index - 1 : -1;
  if (start < 0) return null;
  let group = 0;
  for (let at = 0; at <= start; at++) if (pairAt(at)) group++;
  return {
    group,
    position: index - start + 1,
    partner: exercises[start + (index === start ? 1 : 0)].name,
    rest: source(exercises[start]).pairRest,
  };
}

// Short on purpose: the orange line shows the pairing and the rest button shows what
// comes next, so the label only says which pair and which half.
export function supersetLabel(info) {
  return "SUPERSET " + info.group + " · " + info.position + " of 2";
}

// Short option for travel, stressful days or little time: only the 16 kg kettlebell.
// It is saved as a custom workout, so Plan A and B progression stays untouched.
export const KETTLEBELL = {
  name: "Short Kettlebell Workout",
  exercises: [
    exercise(
      "Kettlebell goblet squat",
      3,
      "12–20",
      16,
      90,
      "Lower over 3 s to make 16 kg challenging.",
    ),
    exercise(
      "Kettlebell single-leg RDL",
      3,
      "8–12 / leg",
      16,
      60,
      "Start with the back foot lightly on the floor (B-stance) or a hand on a wall; go fully single-leg once you are steady. Rest after both legs.",
      true,
    ),
    exercise(
      "Push-up",
      3,
      "8–20",
      0,
      15,
      "Superset: after each set, go straight to the single-arm kettlebell row, then rest. Put your feet on a chair once 20 reps are easy.",
    ),
    exercise(
      "Single-arm kettlebell row",
      3,
      "10–15 / arm",
      16,
      90,
      "Superset: after both arms, rest 90 sec, then return to push-ups. Support one hand on a chair.",
      true,
    ),
    exercise(
      "Kettlebell Bulgarian split squat",
      3,
      "8–15 / leg",
      0,
      60,
      "Rear foot on a chair. First session with bodyweight (log 0 kg); hold the kettlebell at your chest from the second session if that felt easy. Rest after both legs.",
      true,
    ),
    exercise(
      "Two-handed kettlebell press",
      3,
      "8–12",
      16,
      90,
      "Hold the bell by both sides of the handle (about 8 kg per arm). If it is too easy, do pike push-ups instead.",
    ),
    exercise(
      "Kettlebell curl",
      2,
      "10–15",
      16,
      15,
      "Superset: go straight to the overhead triceps extension, then rest. Hold the bell by both sides of the handle.",
    ),
    exercise(
      "Kettlebell overhead triceps extension",
      2,
      "10–15",
      16,
      60,
      "Superset: rest 60 sec, then return to curls. Use a comfortable range; if it feels unstable, do it lying on the floor.",
    ),
    exercise(
      "Two-handed kettlebell swing",
      3,
      "15–20",
      16,
      60,
      "Learn the hinge first; stop the set when the bell no longer floats to chest height.",
    ),
  ],
};

export function newKettlebellWorkout() {
  const draft = newWorkout(null);
  draft.name = KETTLEBELL.name;
  draft.exercises = KETTLEBELL.exercises.map((source) => {
    const item = newExercise(source);
    item.sets = Array.from({ length: source.sets }, () => ({
      id: uid(),
      reps: "",
      rightReps: "",
      weight: source.weight,
    }));
    return item;
  });
  return draft;
}

export function exerciseGuidance(item, template = null) {
  const key = exerciseNameKey(item.name);
  const source = [PLANS[template], ...Object.values(PLANS), KETTLEBELL]
    .filter(Boolean)
    .flatMap((plan) => plan.exercises)
    .find((exercise) => exerciseNameKey(exercise.name) === key);
  // Resolve current notes by name so existing saves receive updated guidance too.
  return source?.note || exerciseTechnique(item.name) || item.guidance || "";
}

export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime()) && localDate(date) === value;
}

export function uid() {
  return crypto.randomUUID();
}

export function newExercise(source) {
  return {
    id: uid(),
    name: source?.name || "",
    comment: "",
    unilateral: source?.unilateral || false,
    rir: "",
    rest: "",
    guidance: source?.note || "",
    equipment: source?.equipment || "weight",
    plannedSets: source?.sets || 1,
    suggestedRest: source?.rest || 90,
    range: source?.range || "",
    sets: [
      {
        id: uid(),
        reps: "",
        rightReps: "",
        weight: source ? source.weight : "",
      },
    ],
  };
}

export function newWorkout(template = null) {
  const plan = PLANS[template];
  return {
    id: uid(),
    name: plan?.name || "",
    workout_date: localDate(),
    comment: "",
    template,
    // Retained for compatibility with existing cloud records.
    phase: plan ? "target" : "custom",
    exercises: plan
      ? plan.exercises.map((source) => {
          const item = newExercise(source);
          item.sets = Array.from({ length: source.sets }, () => ({
            id: uid(),
            reps: "",
            rightReps: "",
            weight: source.weight,
          }));
          return item;
        })
      : [newExercise()],
  };
}

const numeric = (value, min, max, integer = false) =>
  value !== "" &&
  value !== null &&
  value !== undefined &&
  Number.isFinite(Number(value)) &&
  Number(value) >= min &&
  Number(value) <= max &&
  (!integer || Number.isInteger(Number(value)));

export function prepareWorkout(draft) {
  const source = draft.session || {};
  if (typeof source !== "object" || Array.isArray(source))
    throw new Error("Invalid session details.");
  for (const [field, min, max] of [
    ["rounds", 0, 100],
    ["effort", 1, 10],
  ]) {
    if (
      source[field] != null &&
      source[field] !== "" &&
      !numeric(source[field], min, max, true)
    )
      throw new Error(
        `Cardio ${field}: enter a whole number from ${min} to ${max}.`,
      );
  }
  for (const field of ["warmup", "cooldown"]) {
    if (source[field] != null && typeof source[field] !== "boolean")
      throw new Error("Invalid completion status.");
  }
  if (
    source.notes != null &&
    (typeof source.notes !== "string" || source.notes.length > 10000)
  )
    throw new Error("Cardio notes must be text up to 10,000 characters.");
  const session = {
    warmup: source.warmup || false,
    cooldown: source.cooldown || false,
    rounds:
      source.rounds == null || source.rounds === ""
        ? ""
        : Number(source.rounds),
    effort:
      source.effort == null || source.effort === ""
        ? ""
        : Number(source.effort),
    notes: source.notes || "",
  };
  if (!draft.name.trim()) throw new Error("Give your workout a name.");
  if (!validDate(draft.workout_date))
    throw new Error("Choose a valid workout date.");
  if (draft.exercises.length > WORKOUT_LIMITS.exercises)
    throw new Error(
      "A workout can contain up to " + WORKOUT_LIMITS.exercises + " exercises.",
    );
  const exercises = [];
  for (const item of draft.exercises) {
    if (item.sets.length > WORKOUT_LIMITS.sets)
      throw new Error(
        "An exercise can contain up to " + WORKOUT_LIMITS.sets + " sets.",
      );
    const plannedSets = Math.max(
      item.sets.length,
      Number(item.plannedSets) || 0,
    );
    if (!Number.isInteger(plannedSets) || plannedSets > WORKOUT_LIMITS.sets)
      throw new Error("Invalid planned set count.");
    const active = item.sets.filter(
      (set) => set.reps !== "" || set.rightReps !== "",
    );
    if (!active.length) continue;
    if (!item.name.trim()) throw new Error("Give each logged exercise a name.");
    if (item.rir !== "" && !numeric(item.rir, 0, 10, true))
      throw new Error(`${item.name}: RIR must be a whole number from 0 to 10.`);
    if (item.rest !== "" && !numeric(item.rest, 0, 3600, true))
      throw new Error(`${item.name}: enter rest in whole seconds.`);
    const sets = active.map((set, i) => {
      if (!numeric(set.reps, 1, 1000, true))
        throw new Error(
          `${item.name}, set ${i + 1}: enter whole reps greater than zero.`,
        );
      if (!numeric(set.weight, 0, 1000))
        throw new Error(
          `${item.name}, set ${i + 1}: enter weight in kg, or 0 for bodyweight.`,
        );
      if (item.unilateral && !numeric(set.rightReps, 1, 1000, true))
        throw new Error(
          `${item.name}, set ${i + 1}: enter reps for the right side too.`,
        );
      return {
        ...set,
        reps: Number(set.reps),
        weight: Number(set.weight),
        rightReps: item.unilateral ? Number(set.rightReps) : "",
      };
    });
    exercises.push({
      ...item,
      name: item.name.trim().replace(/\s+/g, " "),
      plannedSets,
      rir: item.rir === "" ? "" : Number(item.rir),
      rest: item.rest === "" ? "" : Number(item.rest),
      sets,
    });
  }
  if (!exercises.length)
    throw new Error("Log at least one set. Unfilled sets will be left out.");
  return {
    ...draft,
    name: draft.name.trim(),
    session,
    exercises,
    updated_at: new Date().toISOString(),
    created_at: draft.created_at || new Date().toISOString(),
  };
}

export function setCount(workout) {
  return workout.exercises.reduce(
    (sum, exercise) =>
      sum + exercise.sets.filter((set) => set.reps !== "").length,
    0,
  );
}

export function sortedWorkouts(workouts) {
  return [...workouts].sort(
    (a, b) =>
      b.workout_date.localeCompare(a.workout_date) ||
      b.created_at.localeCompare(a.created_at),
  );
}

// The plan exercise a logged exercise came from, if any.
export function planEntry(item, template) {
  return PLANS[template]?.exercises.find((entry) => entry.name === item.name);
}

export function suggestedRest(item, template) {
  return Number(item.suggestedRest) || planEntry(item, template)?.rest || 90;
}

// A copy of a saved workout to log again today: same exercises, sets and loads,
// with fresh IDs and without the results and notes of the original session.
export function repeatWorkout(workout) {
  const {
    session: _session,
    created_at: _created,
    updated_at: _updated,
    ...copy
  } = structuredClone(workout);
  return {
    ...copy,
    id: uid(),
    workout_date: localDate(),
    comment: "",
    exercises: copy.exercises.map((item) => ({
      ...item,
      id: uid(),
      comment: "",
      rir: "",
      rest: "",
      sets: item.sets.map((set) => ({
        ...set,
        id: uid(),
        reps: "",
        rightReps: "",
      })),
    })),
  };
}

export function createBackup(workouts, exportedAt = new Date()) {
  return {
    format: "ember-workouts",
    version: 1,
    exported_at: exportedAt.toISOString(),
    workouts: sortedWorkouts(workouts),
  };
}

export function validateBackup(data) {
  if (
    !data ||
    data.format !== "ember-workouts" ||
    data.version !== 1 ||
    !Array.isArray(data.workouts) ||
    data.workouts.length > 10000
  )
    throw new Error(
      "Choose an Ember JSON backup (version 1, up to 10,000 workouts).",
    );
  const seen = new Set();
  return data.workouts.map((item) => {
    if (seen.has(item?.id))
      throw new Error(
        "The backup contains an invalid or duplicate workout ID.",
      );
    seen.add(item?.id);
    return validateWorkout(item);
  });
}

// Checks one stored workout from a backup or the cloud and normalizes it for display.
export function validateWorkout(item) {
  if (
    !item ||
    typeof item.id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      item.id,
    )
  )
    throw new Error("The backup contains an invalid or duplicate workout ID.");
  if (
    typeof item.name !== "string" ||
    item.name.length > 160 ||
    typeof item.comment !== "string" ||
    item.comment.length > 10000 ||
    !Array.isArray(item.exercises) ||
    item.exercises.length > WORKOUT_LIMITS.exercises
  )
    throw new Error("The backup contains an invalid workout.");
  for (const exercise of item.exercises) {
    if (
      !exercise ||
      typeof exercise.name !== "string" ||
      exercise.name.length > 160 ||
      typeof exercise.comment !== "string" ||
      exercise.comment.length > 10000 ||
      !Array.isArray(exercise.sets) ||
      exercise.sets.length > WORKOUT_LIMITS.sets ||
      typeof exercise.unilateral !== "boolean" ||
      exercise.sets.some(
        (set) => !set || typeof set !== "object" || Array.isArray(set),
      )
    )
      throw new Error("The backup contains an invalid exercise.");
  }
  if (!validDate(item.workout_date))
    throw new Error("The backup contains an invalid date.");
  // Optional fields may be absent in older or hand-edited backups.
  const exercises = item.exercises.map((exercise) => ({
    ...exercise,
    rir: exercise.rir ?? "",
    rest: exercise.rest ?? "",
    sets: exercise.sets.map((set) => ({
      ...set,
      reps: set.reps ?? "",
      rightReps: set.rightReps ?? "",
      weight: set.weight ?? "",
    })),
  }));
  return prepareWorkout({
    ...item,
    exercises,
    created_at:
      typeof item.created_at === "string" &&
      !Number.isNaN(Date.parse(item.created_at))
        ? item.created_at
        : new Date().toISOString(),
    template: ["A", "B"].includes(item.template) ? item.template : null,
    phase: ["intro", "target", "custom"].includes(item.phase)
      ? item.phase
      : "custom",
  });
}
