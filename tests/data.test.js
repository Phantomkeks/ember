import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PLANS,
  PLATES,
  exerciseGuidance,
  supersetInfo,
  supersetLabel,
  KETTLEBELL,
  newKettlebellWorkout,
  localDate,
  validDate,
  newWorkout,
  prepareWorkout,
  setCount,
  sortedWorkouts,
  validateBackup,
  WORKOUT_LIMITS,
  createBackup,
  repeatWorkout,
  suggestedRest,
} from "../src/data.js";
import { validateConfig, accountScope } from "../src/cloud.js";

function loggedWorkout() {
  const draft = newWorkout();
  draft.name = "Strength";
  draft.exercises[0].name = "Bench press";
  draft.exercises[0].sets[0].reps = "12";
  draft.exercises[0].sets[0].weight = "12.4";
  return prepareWorkout(draft);
}

test("new workouts have independent exercise and set IDs and do not mutate templates", () => {
  const original = structuredClone(PLANS);
  const first = newWorkout("A");
  const second = newWorkout("A");
  const ids = [first, second].flatMap((workout) => [
    workout.id,
    ...workout.exercises.flatMap((exercise) => [
      exercise.id,
      ...exercise.sets.map((set) => set.id),
    ]),
  ]);
  assert.equal(new Set(ids).size, ids.length);
  first.exercises[0].sets[0].weight = 999;
  first.exercises[0].name = "Changed";
  assert.deepEqual(PLANS, original);
  assert.equal(
    second.exercises[0].sets[0].weight,
    original.A.exercises[0].weight,
  );
});

test("saving validates workout name, date and logged exercise names", () => {
  for (const [field, value, message] of [
    ["name", "   ", /workout a name/],
    ["workout_date", "2026-02-30", /valid workout date/],
  ]) {
    assert.throws(
      () => prepareWorkout({ ...loggedWorkout(), [field]: value }),
      message,
    );
  }
  const draft = loggedWorkout();
  draft.exercises[0].name = "   ";
  assert.throws(() => prepareWorkout(draft), /logged exercise a name/);
});

test("saving normalizes values without changing the draft or its creation time", () => {
  const draft = loggedWorkout();
  draft.name = "  Strength  ";
  draft.exercises[0].name = "  Bench press  ";
  draft.exercises[0].sets[0].reps = "12";
  draft.exercises[0].sets[0].weight = "12.4";
  draft.exercises[0].sets.push({
    id: crypto.randomUUID(),
    reps: "",
    rightReps: "",
    weight: "12.4",
  });
  draft.created_at = "2026-01-01T12:00:00.000Z";
  const original = structuredClone(draft);
  const saved = prepareWorkout(draft);
  assert.deepEqual(draft, original);
  assert.equal(saved.id, draft.id);
  assert.equal(saved.created_at, draft.created_at);
  assert.ok(Number.isFinite(Date.parse(saved.updated_at)));
  assert.equal(saved.name, "Strength");
  assert.equal(saved.exercises[0].name, "Bench press");
  assert.equal(saved.exercises[0].sets.length, 1);
  assert.equal(saved.exercises[0].sets[0].reps, 12);
  assert.equal(saved.exercises[0].sets[0].weight, 12.4);
});

test("numeric limits reject invalid logged values and allow boundary values", () => {
  for (const [field, values, message] of [
    ["reps", [0, -1, 1001, 1.5, "no reps", Infinity], /whole reps/],
    ["weight", [-1, 1001, "no weight", Infinity], /weight/],
    ["rir", [-1, 11, 1.5], /RIR/],
    ["rest", [-1, 3601, 1.5], /whole seconds/],
  ]) {
    for (const value of values) {
      const draft = loggedWorkout();
      const exercise = draft.exercises[0];
      (field === "rir" || field === "rest" ? exercise : exercise.sets[0])[
        field
      ] = value;
      assert.throws(() => prepareWorkout(draft), message, `${field}: ${value}`);
    }
  }
  for (const [reps, weight, rir, rest] of [
    [1, 0, 0, 0],
    [1000, 1000, 10, 3600],
  ]) {
    const draft = loggedWorkout();
    Object.assign(draft.exercises[0], { rir, rest });
    Object.assign(draft.exercises[0].sets[0], { reps, weight });
    const saved = prepareWorkout(draft).exercises[0];
    assert.deepEqual(
      [saved.sets[0].reps, saved.sets[0].weight, saved.rir, saved.rest],
      [reps, weight, rir, rest],
    );
  }
});

test("history sorts by workout date then creation time without reordering its input", () => {
  const earlier = {
    ...loggedWorkout(),
    workout_date: "2026-11-01",
    created_at: "2026-12-01T12:00:00.000Z",
  };
  const later = {
    ...loggedWorkout(),
    workout_date: "2026-11-02",
    created_at: "2026-11-02T12:00:00.000Z",
  };
  const tie = {
    ...loggedWorkout(),
    workout_date: "2026-11-02",
    created_at: "2026-11-02T13:00:00.000Z",
  };
  const workouts = [earlier, later, tie];
  assert.deepEqual(sortedWorkouts(workouts), [tie, later, earlier]);
  assert.deepEqual(workouts, [earlier, later, tie]);
});

test("backup import rejects malformed structures and oversized text", () => {
  const backup = (workouts) => ({
    format: "ember-workouts",
    version: 1,
    workouts,
  });
  assert.deepEqual(validateBackup(backup([])), []);
  for (const value of [
    null,
    {},
    { ...backup([]), version: 2 },
    backup({}),
    backup(Array(10001).fill(null)),
  ])
    assert.throws(() => validateBackup(value), /Ember JSON backup/);
  for (const change of [
    { id: "invalid" },
    { name: "x".repeat(161) },
    { comment: "x".repeat(10001) },
    { exercises: null },
    { exercises: [null] },
    { exercises: [{ ...loggedWorkout().exercises[0], sets: null }] },
    { exercises: [{ ...loggedWorkout().exercises[0], unilateral: "true" }] },
    { workout_date: "2026-02-30" },
  ]) {
    assert.throws(
      () => validateBackup(backup([{ ...loggedWorkout(), ...change }])),
      /invalid/,
    );
  }
});

test("older backups restore with defaults and preserve valid timestamps", () => {
  const workout = loggedWorkout();
  delete workout.session;
  workout.template = "retired";
  workout.phase = "retired";
  const [restored] = validateBackup({
    format: "ember-workouts",
    version: 1,
    workouts: [workout],
  });
  assert.equal(restored.created_at, workout.created_at);
  assert.equal(restored.template, null);
  assert.equal(restored.phase, "custom");
  assert.deepEqual(restored.session, {
    warmup: false,
    cooldown: false,
    rounds: "",
    effort: "",
    notes: "",
  });
  assert.deepEqual(restored.exercises, workout.exercises);
});

test("A/B templates use configured sets and weights without recorded reps", () => {
  for (const [key, plan] of Object.entries(PLANS)) {
    const draft = newWorkout(key);
    assert.equal(
      draft.exercises.reduce(
        (total, exercise) => total + exercise.sets.length,
        0,
      ),
      plan.exercises.reduce((total, exercise) => total + exercise.sets, 0),
    );
    assert.equal(setCount(draft), 0);
    assert.equal(draft.exercises.length, plan.exercises.length);
    draft.exercises.forEach((exercise, index) => {
      const source = plan.exercises[index];
      assert.equal(exercise.name, source.name);
      assert.equal(exercise.sets.length, source.sets);
      assert.ok(
        exercise.sets.every(
          (set) => set.weight === source.weight && set.reps === "",
        ),
      );
    });
  }
});
test("date defaults use the local calendar date and invalid dates are rejected", () => {
  assert.equal(localDate(new Date(2026, 10, 27, 0, 15)), "2026-11-27");
  assert.equal(newWorkout().workout_date, localDate());
  assert.equal(validDate("2026-02-30"), false);
  assert.equal(validDate("2026-13-01"), false);
  assert.equal(validDate("2028-02-29"), true);
});
test("saving requires actual reps, omits unfilled planned sets, and preserves fractional weights", () => {
  const draft = newWorkout("A");
  assert.throws(() => prepareWorkout(draft), /at least one set/);
  draft.exercises[1].sets[0].reps = "12";
  const result = prepareWorkout(draft);
  assert.equal(result.exercises.length, 1);
  assert.equal(setCount(result), 1);
  assert.equal(result.exercises[0].sets[0].weight, PLANS.A.exercises[1].weight);
  assert.equal(setCount(draft), 1);
});
test("unilateral sets require both sides and preserve bodyweight as zero", () => {
  const draft = newWorkout("A");
  const item = draft.exercises.find((item) => item.name === "Dead bug");
  item.sets[0].reps = "8";
  assert.throws(() => prepareWorkout(draft), /right side/);
  item.sets[0].rightReps = "7";
  item.rir = "0";
  item.rest = "90";
  const result = prepareWorkout(draft).exercises[0];
  assert.equal(result.sets[0].weight, 0);
  assert.equal(result.sets[0].rightReps, 7);
  assert.equal(result.rir, 0);
  assert.equal(result.rest, 90);
});
test("invalid reps, missing weights and invalid RIR are rejected", () => {
  const draft = loggedWorkout();
  draft.exercises[0].sets[0].reps = "12.5";
  assert.throws(() => prepareWorkout(draft), /whole reps/);
  draft.exercises[0].sets[0].reps = "12";
  draft.exercises[0].sets[0].weight = "";
  assert.throws(() => prepareWorkout(draft), /weight/);
  draft.exercises[0].sets[0].weight = 12.4;
  draft.exercises[0].rir = "11";
  assert.throws(() => prepareWorkout(draft), /RIR/);
});
test("backup roundtrip preserves workout/exercise notes and rep values", () => {
  const workout = loggedWorkout();
  workout.comment = "Warm-up + HIIT";
  workout.exercises[0].comment = "Controlled lowering";
  const restored = validateBackup(
    JSON.parse(
      JSON.stringify({
        format: "ember-workouts",
        version: 1,
        workouts: [workout],
      }),
    ),
  );
  assert.equal(restored[0].comment, workout.comment);
  assert.equal(restored[0].exercises[0].comment, workout.exercises[0].comment);
  assert.equal(restored[0].exercises[0].sets[0].weight, 12.4);
});
test("save and backup import share the exercise and set limits", () => {
  const workout = loggedWorkout();
  const exercise = workout.exercises[0];
  exercise.sets = Array.from({ length: WORKOUT_LIMITS.sets }, () => ({
    ...exercise.sets[0],
  }));
  const saved = prepareWorkout(workout);
  assert.equal(
    validateBackup({
      format: "ember-workouts",
      version: 1,
      workouts: [saved],
    })[0].exercises[0].sets.length,
    WORKOUT_LIMITS.sets,
  );
  exercise.sets.push({ ...exercise.sets[0] });
  assert.throws(() => prepareWorkout(workout), /up to 100 sets/);
  exercise.sets = [exercise.sets[0]];
  workout.exercises = Array.from({ length: WORKOUT_LIMITS.exercises }, () =>
    structuredClone(exercise),
  );
  const maximum = prepareWorkout(workout);
  assert.equal(
    validateBackup({
      format: "ember-workouts",
      version: 1,
      workouts: [maximum],
    })[0].exercises.length,
    WORKOUT_LIMITS.exercises,
  );
  workout.exercises.push(structuredClone(exercise));
  assert.throws(() => prepareWorkout(workout), /up to 100 exercises/);
});
test("malformed backups, duplicate IDs and negative values are rejected", () => {
  const workout = loggedWorkout();
  assert.throws(() => validateBackup({ workouts: [workout] }), /backup/);
  assert.throws(
    () =>
      validateBackup({
        format: "ember-workouts",
        version: 1,
        workouts: [workout, workout],
      }),
    /duplicate/,
  );
  workout.exercises[0].sets[0].weight = -1;
  assert.throws(
    () =>
      validateBackup({
        format: "ember-workouts",
        version: 1,
        workouts: [workout],
      }),
    /weight/,
  );
});
test("plate combinations fit the shared inventory and include the handle weight", () => {
  for (const [weight, plates] of PLATES) {
    const loads = plates === "No plates" ? [] : plates.split(" + ").map(Number);
    assert.ok(
      Math.abs(2.4 + 2 * loads.reduce((a, b) => a + b, 0) - weight) < 0.0001,
    );
    for (const [plate, available] of [
      [1.25, 4],
      [2.5, 4],
      [5, 8],
    ])
      assert.ok(
        loads.filter((value) => value === plate).length * 4 <= available,
      );
  }
});
test("frontend connection rejects secret keys and scopes accounts by project and user", () => {
  assert.throws(
    () => validateConfig("https://example.supabase.co", "sb_secret_example"),
    /never a secret/,
  );
  assert.throws(
    () => validateConfig("https://example.supabase.co", "eyJ.test"),
    /public anon/,
  );
  assert.throws(
    () =>
      validateConfig("http://example.supabase.co", "sb_publishable_example"),
    /HTTPS/,
  );
  const config = validateConfig(
    "https://example.supabase.co/",
    "sb_publishable_example",
  );
  assert.equal(accountScope(config, null), "device");
  assert.notEqual(
    accountScope(config, { id: "A" }),
    accountScope(config, { id: "B" }),
  );
  assert.notEqual(
    accountScope(config, { id: "A" }),
    accountScope({ url: "https://another.supabase.co" }, { id: "A" }),
  );
});

test("optional session tracking survives backups without changing strength totals", () => {
  const draft = loggedWorkout();
  draft.session = {
    warmup: true,
    cooldown: true,
    rounds: "2",
    effort: "8",
    notes: "Stepping jacks",
  };
  const saved = prepareWorkout(draft);
  assert.equal(setCount(saved), 1);
  assert.equal(saved.session.rounds, 2);
  const [restored] = validateBackup({
    format: "ember-workouts",
    version: 1,
    workouts: [saved],
  });
  assert.deepEqual(restored.session, saved.session);
  delete draft.session;
  assert.equal(prepareWorkout(draft).session.warmup, false);
  for (const session of [
    { rounds: "1.5" },
    { effort: "11" },
    { warmup: "true" },
    { notes: 42 },
  ]) {
    assert.throws(() => prepareWorkout({ ...draft, session }));
  }
});

test("backups with missing optional fields restore and null sets are rejected clearly", () => {
  const workout = loggedWorkout();
  delete workout.exercises[0].rir;
  delete workout.exercises[0].rest;
  delete workout.exercises[0].sets[0].rightReps;
  const backup = (workouts) => ({
    format: "ember-workouts",
    version: 1,
    workouts,
  });
  const [restored] = validateBackup(backup([workout]));
  assert.equal(restored.exercises[0].rir, "");
  assert.equal(restored.exercises[0].rest, "");
  assert.equal(restored.exercises[0].sets[0].reps, 12);
  const broken = loggedWorkout();
  broken.exercises[0].sets = [null];
  assert.throws(() => validateBackup(backup([broken])), /invalid exercise/);
});

test("saved exercise names drop accidental spaces and line breaks", () => {
  const draft = newWorkout("A");
  const item = draft.exercises[0];
  item.name = "  Goblet \n  squat ";
  item.sets[0].reps = "10";
  const saved = prepareWorkout(draft);
  assert.equal(saved.exercises[0].name, "Goblet squat");
  // Older saves with extra spaces still find their plan notes.
  assert.equal(
    exerciseGuidance({ name: "goblet   squat" }, "A"),
    exerciseGuidance({ name: "Goblet squat" }, "A"),
  );
});

test("plan supersets pair exercises and rest only after the pair", () => {
  for (const plan of Object.values(PLANS)) {
    const items = plan.exercises;
    items.forEach((item, index) => {
      if (!item.superset) return;
      const partner = items.find((other) => other.name === item.superset);
      assert.equal(partner.superset, item.name);
      assert.equal(item.pairRest, partner.pairRest);
      // Partners are adjacent; the first one is followed straight away.
      const first = items[index + 1] === partner;
      assert.ok(first || items[index - 1] === partner);
      assert.equal(item.rest, first ? 15 : item.pairRest);
      assert.match(item.note, /^Superset:/);
    });
  }
  assert.equal(
    PLANS.A.exercises.reduce((n, item) => n + item.sets, 0),
    28,
  );
  assert.equal(
    PLANS.B.exercises.reduce((n, item) => n + item.sets, 0),
    27,
  );
});

test("superset labels number pairs and disappear when a pair is split", () => {
  const plan = PLANS.A.exercises;
  const labels = plan.map((_, index) => {
    const info = supersetInfo(plan, index, "A");
    return info && supersetLabel(info);
  });
  assert.equal(labels[0], null);
  assert.equal(labels[1], "SUPERSET 1 · 1 of 2");
  assert.equal(labels[2], "SUPERSET 1 · 2 of 2");
  assert.equal(labels.at(-1), "SUPERSET 5 · 2 of 2");
  // Removing one exercise of a pair leaves its partner as a normal exercise.
  const draft = newWorkout("A").exercises.filter(
    (item) => item.name !== "Full push-up",
  );
  const row = draft.findIndex((item) => item.name === "Dumbbell bent-over row");
  assert.equal(supersetInfo(draft, row, "A"), null);
  assert.equal(supersetInfo(draft, row, null), null);
});

test("the short kettlebell workout is a custom 16 kg kettlebell session with its own notes", () => {
  const draft = newKettlebellWorkout();
  assert.equal(draft.template, null);
  assert.equal(draft.name, "Short Kettlebell Workout");
  assert.deepEqual(
    draft.exercises.map((item) => item.name),
    KETTLEBELL.exercises.map((item) => item.name),
  );
  const planNames = new Set(
    Object.values(PLANS).flatMap((plan) => plan.exercises.map((e) => e.name)),
  );
  for (const [index, item] of draft.exercises.entries()) {
    const source = KETTLEBELL.exercises[index];
    // Unique names keep kettlebell history and notes apart from Plan A and B.
    assert.ok(!planNames.has(item.name), item.name);
    assert.equal(item.sets.length, source.sets);
    assert.ok(item.sets.every((set) => set.weight === 0 || set.weight === 16));
    assert.equal(exerciseGuidance(item), source.note);
    assert.ok(source.note.length > 80, item.name);
  }
});

test("suggestedRest prefers the draft value, then the plan, then 90 seconds", () => {
  const planned = PLANS.A.exercises[0];
  assert.equal(
    suggestedRest({ name: planned.name, suggestedRest: 45 }, "A"),
    45,
  );
  assert.equal(suggestedRest({ name: planned.name }, "A"), planned.rest);
  assert.equal(suggestedRest({ name: "Custom lift" }, null), 90);
});

test("repeatWorkout keeps loads but clears results, notes and IDs", () => {
  const original = newWorkout("A");
  original.workout_date = "2020-01-01";
  original.comment = "Felt strong";
  original.session = { rounds: 2 };
  original.created_at = original.updated_at = "2020-01-01T10:00:00.000Z";
  const first = original.exercises[0];
  Object.assign(first, { comment: "Deep", rir: 2, rest: 120 });
  Object.assign(first.sets[0], { reps: 12, rightReps: 11, weight: 17.4 });

  const copy = repeatWorkout(original);
  assert.notEqual(copy.id, original.id);
  assert.equal(copy.workout_date, localDate());
  assert.equal(copy.comment, "");
  assert.equal(copy.template, "A");
  for (const key of ["session", "created_at", "updated_at"])
    assert.equal(key in copy, false);
  const repeated = copy.exercises[0];
  assert.notEqual(repeated.id, first.id);
  assert.deepEqual(
    [repeated.comment, repeated.rir, repeated.rest],
    ["", "", ""],
  );
  assert.notEqual(repeated.sets[0].id, first.sets[0].id);
  assert.deepEqual(
    [
      repeated.sets[0].reps,
      repeated.sets[0].rightReps,
      repeated.sets[0].weight,
    ],
    ["", "", 17.4],
  );
  assert.equal(original.exercises[0].sets[0].reps, 12, "original is unchanged");
});

test("createBackup produces a backup that validateBackup accepts", () => {
  const saved = (template, date) => {
    const draft = { ...newWorkout(template), workout_date: date };
    draft.exercises[0].sets[0].reps = 10;
    return prepareWorkout(draft);
  };
  const older = saved("A", "2024-01-01");
  const newer = saved("B", "2024-02-01");
  const backup = createBackup([older, newer], new Date("2024-03-01T00:00:00Z"));
  assert.equal(backup.format, "ember-workouts");
  assert.equal(backup.version, 1);
  assert.equal(backup.exported_at, "2024-03-01T00:00:00.000Z");
  assert.deepEqual(
    backup.workouts.map((item) => item.id),
    [newer.id, older.id],
  );
  assert.deepEqual(
    validateBackup(JSON.parse(JSON.stringify(backup))).map((item) => item.id),
    [newer.id, older.id],
  );
});
