import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PLANS,
  newWorkout,
  planExercise,
  prepareWorkout,
  validateBackup,
  PULL_UP_STAGES,
  exerciseGuidance,
} from "../src/data.js";
import {
  analyzeProgression,
  applyStages,
  progressionReport,
  progressionTarget,
  repBounds,
  startingWeights,
} from "../src/progression.js";

const target = PLANS.B.exercises.find(
  (item) => item.name === "Dumbbell bench press",
);
function session(date, { reps = 12, weight = 14.9, rir = 2, sets = 3 } = {}) {
  const draft = newWorkout("B");
  draft.workout_date = date;
  draft.exercises = [draft.exercises.find((item) => item.name === target.name)];
  const item = draft.exercises[0];
  item.rir = rir;
  item.sets.forEach((set, index) => {
    set.reps = index < sets ? reps : "";
    set.weight = weight;
  });
  return prepareWorkout(draft);
}
const pair = () => [session("2026-12-01"), session("2026-12-04")];

test("two ceiling sessions with enough RIR suggest the next available load without changing logs", () => {
  const workouts = pair();
  const before = structuredClone(workouts);
  const advice = analyzeProgression(workouts, target, "B");
  assert.equal(advice.status, "increase");
  assert.equal(advice.targetWeight, 17.4);
  assert.match(advice.message, /two consecutive sessions on different days/);
  assert.deepEqual(workouts, before);
});

test("reps build first, then one ceiling result must be repeated", () => {
  const workouts = [session("2026-12-01", { reps: 10 })];
  assert.equal(analyzeProgression(workouts, target, "B").status, "build");
  workouts.push(session("2026-12-04"));
  assert.equal(analyzeProgression(workouts, target, "B").status, "repeat");
});

test("an intervening failure, load change or incomplete session prevents an increase", () => {
  const workouts = pair();
  workouts.splice(1, 0, session("2026-12-02", { reps: 10 }));
  assert.equal(analyzeProgression(workouts, target, "B").status, "repeat");
  assert.equal(
    analyzeProgression(
      [session("2026-12-01", { weight: 12.4 }), session("2026-12-04")],
      target,
      "B",
    ).status,
    "repeat",
  );
  const partial = session("2026-12-06", { sets: 2 });
  assert.equal(partial.exercises[0].plannedSets, 3);
  assert.equal(
    analyzeProgression([...pair(), partial], target, "B").status,
    "hold",
  );
  const restored = validateBackup({
    format: "ember-workouts",
    version: 1,
    workouts: [partial],
  })[0];
  assert.equal(restored.exercises[0].plannedSets, 3);
});

test("mixed weights, changed planned sets and changed ranges cannot qualify", () => {
  const workouts = pair();
  workouts[1].exercises[0].sets[1].weight = 12.4;
  assert.equal(analyzeProgression(workouts, target, "B").status, "hold");
  assert.equal(
    analyzeProgression(pair(), { ...target, sets: 4 }, "B").status,
    "hold",
  );
  const changed = pair();
  changed[0].exercises[0].range = "10–15";
  assert.equal(analyzeProgression(changed, target, "B").status, "repeat");
});

test("missing RIR makes the recommendation conditional and low RIR holds the load", () => {
  const workouts = pair();
  workouts[0].exercises[0].rir = "";
  assert.equal(analyzeProgression(workouts, target, "B").status, "consider");
  workouts[1].exercises[0].rir = 1;
  assert.equal(analyzeProgression(workouts, target, "B").status, "consider");
  workouts[0].exercises[0].rir = 1;
  assert.equal(analyzeProgression(workouts, target, "B").status, "increase");
  workouts[1].exercises[0].rir = 0;
  assert.equal(analyzeProgression(workouts, target, "B").status, "hold");
});

test("an edited rep range on a plan exercise becomes its progression target", () => {
  const workouts = [session("2026-12-01"), session("2026-12-04")].map(
    (workout) => {
      workout.exercises[0].range = "6–10";
      workout.exercises[0].sets.forEach((set) => {
        set.reps = 10;
      });
      return workout;
    },
  );
  const edited = progressionTarget(workouts[1].exercises[0], "B");
  assert.equal(edited.range, "6–10");
  assert.equal(edited.sets, target.sets);
  assert.equal(analyzeProgression(workouts, edited, "B").status, "increase");
  assert.equal(progressionTarget({ ...target, range: "" }, "B"), target);
  const [report] = progressionReport(workouts);
  assert.equal(report.analysis.status, "increase");
});

test("new plan sessions start from the latest load or the recommended increase", () => {
  const item = newWorkout("B").exercises.find(
    (exercise) => exercise.name === target.name,
  );
  assert.equal(startingWeights([], item, "B"), null);
  assert.deepEqual(startingWeights(pair(), item, "B"), [17.4, 17.4, 17.4]);
  const building = [session("2026-12-01", { weight: 17.4, reps: 9 })];
  assert.deepEqual(startingWeights(building, item, "B"), [17.4, 17.4, 17.4]);
  assert.equal(startingWeights(pair(), item, "A"), null);
});

test("both sides of unilateral exercises must reach the ceiling", () => {
  const unilateral = { ...target, unilateral: true };
  const workouts = pair();
  workouts.forEach((workout) => {
    const item = workout.exercises[0];
    item.unilateral = true;
    item.sets.forEach((set) => {
      set.rightReps = 12;
    });
  });
  workouts[1].exercises[0].sets[2].rightReps = 11;
  assert.equal(analyzeProgression(workouts, unilateral, "B").status, "build");
  workouts[1].exercises[0].sets[2].rightReps = 12;
  assert.equal(
    analyzeProgression(workouts, unilateral, "B").status,
    "increase",
  );
});

test("bands and bodyweight suggest resistance or variation changes instead of kilograms", () => {
  for (const equipment of ["band", "weight"]) {
    const workouts = pair();
    workouts.forEach((workout) => {
      const item = workout.exercises[0];
      item.equipment = equipment;
      item.sets.forEach((set) => {
        set.weight = 0;
      });
    });
    const advice = analyzeProgression(workouts, { ...target, equipment }, "B");
    assert.equal(advice.status, equipment === "band" ? "band" : "variation");
    assert.equal(advice.targetWeight, null);
  }
});

test("same-day sessions, other plans, edited workouts and future dates do not count as milestones", () => {
  assert.equal(
    analyzeProgression(
      [session("2026-12-04"), session("2026-12-04")],
      target,
      "B",
    ).status,
    "repeat",
  );
  const workouts = pair();
  workouts[0].template = "A";
  assert.equal(analyzeProgression(workouts, target, "B").status, "repeat");
  const records = pair();
  assert.equal(
    analyzeProgression(records, target, "B", { excludeId: records[1].id })
      .status,
    "repeat",
  );
  assert.equal(
    analyzeProgression(records, target, "B", { beforeDate: "2026-12-02" })
      .status,
    "repeat",
  );
});

test("report supports old saved plans and does not infer targets for unknown custom exercises", () => {
  const workouts = pair();
  workouts.forEach((workout) => {
    delete workout.exercises[0].plannedSets;
  });
  const report = progressionReport(workouts);
  assert.equal(report.length, 1);
  assert.equal(report[0].analysis.status, "increase");
  workouts.forEach((workout) => {
    workout.template = null;
    workout.exercises[0].range = "";
  });
  assert.equal(progressionReport(workouts)[0].analysis.status, "unknown");
  assert.equal(analyzeProgression([], target, "B").status, "new");
});

test("rep targets accept plan formats and reject unbounded or reversed ranges", () => {
  assert.deepEqual(repBounds("10–15 / side"), { lower: 10, upper: 15 });
  assert.deepEqual(repBounds("12-15"), { lower: 12, upper: 15 });
  assert.equal(repBounds("AMRAP"), null);
  assert.equal(repBounds("15–8"), null);
});

test("next-workout guidance distinguishes reps, resistance and sets", () => {
  const ready = analyzeProgression(pair(), target, "B");
  assert.ok(ready.steps.join(" ").includes("Weight: use 17.4 kg (+2.5 kg)"));
  assert.match(
    ready.steps.join(" "),
    /Reps: start near 8 per set, then build back toward 12/,
  );
  // The set count only changes by choice, so it is not repeated in every tip.
  assert.doesNotMatch(ready.steps.join(" "), /Sets: keep/);
  const building = analyzeProgression(
    [session("2026-12-01", { reps: 10 })],
    target,
    "B",
  );
  assert.match(building.steps.join(" "), /one more total rep/);
  assert.equal(building.targetWeight, null);
});

test("a heavier session with fewer reps clears the completed progression recommendation", () => {
  const workouts = [
    ...pair(),
    session("2026-12-07", { weight: 17.4, reps: 9 }),
  ];
  const advice = analyzeProgression(workouts, target, "B");
  assert.equal(advice.status, "rebuilding");
  assert.equal(advice.targetWeight, null);
  assert.match(advice.message, /A drop in reps is normal/);
  assert.match(advice.steps.join(" "), /Resistance: keep 17.4 kg/);
  assert.doesNotMatch(advice.steps.join(" "), /Weight: use/);
  // The report keeps showing the exercise while reps are rebuilt at the new load.
  assert.equal(progressionReport(workouts)[0].analysis.status, "rebuilding");
  workouts.push(session("2026-12-08", { weight: 17.4, reps: 10 }));
  assert.equal(progressionReport(workouts)[0].analysis.status, "build");
  workouts.push(session("2026-12-10", { weight: 17.4, reps: 12 }));
  assert.equal(progressionReport(workouts)[0].analysis.status, "repeat");
  workouts.push(session("2026-12-13", { weight: 17.4, reps: 12 }));
  assert.equal(progressionReport(workouts)[0].analysis.status, "increase");
  assert.equal(progressionReport(workouts)[0].analysis.targetWeight, 19.9);
});

test("extra sets beyond the plan do not block progression", () => {
  const extra = (date, lastWeight) => {
    const draft = newWorkout("B");
    draft.workout_date = date;
    draft.exercises = [
      draft.exercises.find((item) => item.name === target.name),
    ];
    const item = draft.exercises[0];
    item.rir = 2;
    // An added fourth set raises the recorded set count, as the editor does.
    item.sets.push({ id: "extra", reps: "", rightReps: "", weight: 0 });
    item.plannedSets = item.sets.length;
    item.sets.forEach((set, index) => {
      set.reps = index < 3 ? 12 : 8;
      set.weight = index < 3 ? 14.9 : lastWeight;
    });
    return prepareWorkout(draft);
  };
  const workouts = [extra("2026-12-01", 12.4), extra("2026-12-04", 9.9)];
  const advice = analyzeProgression(workouts, target, "B");
  assert.equal(advice.status, "increase");
  assert.equal(advice.weight, 14.9);
  assert.equal(advice.targetWeight, 17.4);
  assert.equal(
    analyzeProgression([session("2026-12-01", { sets: 2 })], target, "B")
      .status,
    "hold",
  );
});

test("isolation lifts progress in 1.25 kg half steps; compound lifts keep balanced steps", () => {
  const raise = PLANS.A.exercises.find((item) => item.name === "Lateral raise");
  assert.equal(raise.smallSteps, true);
  const sessions = ["2026-12-01", "2026-12-04"].map((date) => {
    const draft = newWorkout("A");
    draft.workout_date = date;
    draft.exercises = [
      draft.exercises.find((item) => item.name === raise.name),
    ];
    draft.exercises[0].rir = 2;
    draft.exercises[0].sets.forEach((set) => {
      set.reps = 20;
    });
    return prepareWorkout(draft);
  });
  const advice = analyzeProgression(sessions, raise, "A");
  assert.equal(advice.status, "increase");
  assert.equal(advice.targetWeight, 8.65);
  assert.match(advice.steps.join(" "), /Weight: use 8\.65 kg \(\+1\.25 kg\)/);
  assert.equal(analyzeProgression(pair(), target, "B").targetWeight, 17.4);
});

function topSessions(template, name, weight) {
  const item = PLANS[template].exercises.find((entry) => entry.name === name);
  const reps = repBounds(item.range).upper;
  const workouts = ["2026-12-01", "2026-12-04"].map((date) => {
    const draft = newWorkout(template);
    draft.workout_date = date;
    draft.exercises = [draft.exercises.find((entry) => entry.name === name)];
    const logged = draft.exercises[0];
    logged.rir = 2;
    logged.sets.forEach((set) => {
      set.reps = reps;
      if (item.unilateral) set.rightReps = reps;
      set.weight = weight;
    });
    return prepareWorkout(draft);
  });
  return analyzeProgression(workouts, item, template);
}

test("maxed-out exercises suggest their plan's next variation", () => {
  const rdl = topSessions("B", "Dumbbell Romanian deadlift", 29.9);
  assert.equal(rdl.status, "variation");
  assert.match(rdl.message, /heaviest load in your plate guide/);
  assert.match(rdl.steps.join(" "), /B-stance RDL.*single-leg RDL.*straps/);
  const squat = topSessions("A", "Goblet squat", 29.9);
  assert.match(squat.steps.join(" "), /Bulgarian split squats/);
  const pushup = topSessions("A", "Full push-up", 0);
  assert.equal(pushup.status, "variation");
  assert.match(pushup.steps.join(" "), /feet on the bench.*band-resisted/);
  // Without a plan-specific next step, the generic advice remains.
  const bench = topSessions("B", "Dumbbell bench press", 29.9);
  assert.equal(bench.status, "hold");
  assert.equal(bench.title, "Review the next load");
});

test("a kettlebell load outside the plate guide prompts a switch to a dumbbell", () => {
  const row = topSessions("B", "Supported single-arm row", 16);
  assert.equal(row.status, "increase");
  assert.equal(row.targetWeight, 17.4);
  assert.match(row.steps.join(" "), /load a dumbbell to 17\.4 kg/);
  const fromPlate = topSessions("B", "Supported single-arm row", 14.9);
  assert.doesNotMatch(fromPlate.steps.join(" "), /Equipment:/);
});

function stageSession(date, stage, reps, created = date) {
  const draft = newWorkout("B");
  draft.workout_date = date;
  const item = planExercise(stage);
  item.rir = 2;
  item.sets.forEach((set) => {
    set.reps = reps;
  });
  draft.exercises = [item];
  return { ...prepareWorkout(draft), created_at: created };
}
const stageNamed = (name) =>
  PULL_UP_STAGES.find((stage) => stage.name === name);
const startB = (workouts) =>
  applyStages(newWorkout("B"), workouts).exercises.find((item) =>
    PULL_UP_STAGES.some((stage) => stage.name === item.name),
  );

test("Workout B starts the pull-up progression at the last logged stage", () => {
  assert.equal(startB([]).name, "Scapular pull-up");
  const foot = stageNamed("Foot-assisted pull-up");
  const logged = [stageSession("2026-12-01", foot, 7)];
  const item = startB(logged);
  assert.equal(item.name, "Foot-assisted pull-up");
  assert.equal(item.sets.length, 3);
  assert.equal(item.range, "6–10");
  assert.match(exerciseGuidance(item, "B"), /Stage 2 of 6/);
});

test("a stage reached twice moves the next session to the next stage", () => {
  const scapular = stageNamed("Scapular pull-up");
  const workouts = [
    stageSession("2026-12-01", scapular, 10),
    stageSession("2026-12-04", scapular, 10),
  ];
  const advice = analyzeProgression(workouts, scapular, "B");
  assert.equal(advice.status, "variation");
  assert.match(advice.steps.join(" "), /Next stage: Foot-assisted pull-up/);
  assert.equal(startB(workouts).name, "Foot-assisted pull-up");
  // Not yet at the target: stay.
  workouts[1] = stageSession("2026-12-04", scapular, 8);
  assert.equal(startB(workouts).name, "Scapular pull-up");
});

test("band-assisted pull-ups progress to lighter bands before negatives", () => {
  const band = stageNamed("Band-assisted pull-up");
  const workouts = [
    stageSession("2026-12-01", band, 8),
    stageSession("2026-12-04", band, 8),
  ];
  const advice = analyzeProgression(workouts, band, "B");
  assert.equal(advice.status, "band");
  assert.match(advice.steps.join(" "), /lighter band.*Pull-up negative/);
  assert.equal(startB(workouts).name, "Band-assisted pull-up");
  workouts.push(stageSession("2026-12-08", stageNamed("Pull-up negative"), 2));
  assert.equal(startB(workouts).name, "Pull-up negative");
});

test("the final pull-up stage suggests adding load instead of another stage", () => {
  const pullUp = stageNamed("Pull-up");
  const workouts = [
    stageSession("2026-12-01", pullUp, 8),
    stageSession("2026-12-04", pullUp, 8),
  ];
  assert.match(
    analyzeProgression(workouts, pullUp, "B").steps.join(" "),
    /backpack/,
  );
  assert.equal(startB(workouts).name, "Pull-up");
});

function benchAt(date, reps, weight, rir = 2) {
  const workout = session(date, { weight, rir });
  workout.exercises[0].sets.forEach((set, index) => {
    set.reps = reps[index];
  });
  return workout;
}

test("sets below the rep range in two sessions at one weight suggest a lighter load", () => {
  const afterIncrease = [
    benchAt("2026-12-01", [12, 12, 12], 14.9),
    benchAt("2026-12-04", [8, 7, 7], 17.4),
  ];
  // One low session right after an increase is normal.
  assert.equal(
    analyzeProgression(afterIncrease, target, "B").status,
    "rebuilding",
  );
  afterIncrease.push(benchAt("2026-12-08", [7, 7, 6], 17.4));
  const advice = analyzeProgression(afterIncrease, target, "B");
  assert.equal(advice.status, "reduce");
  assert.equal(advice.title, "Reduce to 14.9 kg");
  assert.equal(advice.targetWeight, 14.9);
  assert.match(advice.steps.join(" "), /use 14\.9 kg \(−2\.5 kg\)/);
  const planned = newWorkout("B").exercises.find(
    (item) => item.name === target.name,
  );
  assert.deepEqual(
    startingWeights(afterIncrease, planned, "B"),
    [14.9, 14.9, 14.9],
  );
});

test("three sessions without more total reps stall; a fourth suggests a lighter load", () => {
  const dates = ["2026-12-01", "2026-12-04", "2026-12-08", "2026-12-11"];
  const flat = dates.slice(0, 3).map((date) => benchAt(date, [10, 9, 9], 14.9));
  const stalled = analyzeProgression(flat, target, "B");
  assert.equal(stalled.status, "stalled");
  assert.match(
    stalled.steps.join(" "),
    /Recovery:.*rest at least 2:00 between sets/,
  );
  assert.match(
    stalled.steps.join(" "),
    /If your reps still don't go up, use 12\.4 kg/,
  );
  // Still building reps: no warning.
  const rising = [
    benchAt(dates[0], [10, 9, 9], 14.9),
    benchAt(dates[1], [10, 10, 9], 14.9),
    benchAt(dates[2], [10, 10, 10], 14.9),
  ];
  assert.equal(analyzeProgression(rising, target, "B").status, "build");
  flat.push(benchAt(dates[3], [10, 9, 9], 14.9));
  const reduce = analyzeProgression(flat, target, "B");
  assert.equal(reduce.status, "reduce");
  assert.equal(reduce.targetWeight, 12.4);
});

test("bodyweight exercises stuck below the range suggest an easier variation", () => {
  const pushup = PLANS.A.exercises.find((item) => item.name === "Full push-up");
  const workouts = ["2026-12-01", "2026-12-04"].map((date) => {
    const draft = newWorkout("A");
    draft.workout_date = date;
    draft.exercises = [
      draft.exercises.find((item) => item.name === pushup.name),
    ];
    draft.exercises[0].sets.forEach((set) => {
      set.reps = 5;
    });
    return prepareWorkout(draft);
  });
  const advice = analyzeProgression(workouts, pushup, "A");
  assert.equal(advice.status, "reduce");
  assert.equal(advice.title, "Make it easier");
  assert.equal(advice.targetWeight, null);
  assert.match(advice.steps.join(" "), /easier or assisted variation/);
});
