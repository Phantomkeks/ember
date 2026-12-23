import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { PLANS } from "../../src/data.js";

const plannedSets = (key) =>
  `${PLANS[key].exercises.reduce((total, exercise) => total + exercise.sets, 0)} sets`;

async function openApp(page, path = "/") {
  await page.goto(path);
  await expect(page.getByRole("heading", { name: /Make every/ })).toBeVisible();
}

async function customWorkout(page, name = "Friday strength") {
  await page.getByRole("button", { name: "Create a custom workout" }).click();
  await page
    .getByRole("textbox", { name: "Workout name", exact: true })
    .fill(name);
  await page
    .getByRole("textbox", { name: "Exercise 1 name" })
    .fill("Bench press");
  await page
    .locator('[data-exercise="0"][data-set="0"][data-field="weight"]')
    .fill("12.4");
  await page
    .locator('[data-exercise="0"][data-set="0"][data-field="reps"]')
    .fill("12");
}

async function saveWorkout(page) {
  await page.getByRole("button", { name: "Save workout", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Repeat workout" }),
  ).toBeVisible();
}

test("phone layout shows real A/B templates without invented history", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openApp(page);
  await expect(page.getByRole("group", { name: "Workout phase" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: /Start Workout A/ }),
  ).toContainText(plannedSets("A"));
  await expect(
    page.getByRole("button", { name: /Start Workout B/ }),
  ).toContainText(plannedSets("B"));
  await page.setViewportSize({ width: 320, height: 740 });
  for (const name of ["Today", "History", "Plan", "Settings"]) {
    await page.getByRole("button", { name, exact: true }).last().click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  expect(errors).toEqual([]);
});
test("saves all requested fields and decimal weights across reload", async ({
  page,
}) => {
  await openApp(page);
  await customWorkout(page);
  const today = await page.evaluate(() => {
    const date = new Date();
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");
  });
  await expect(page.locator('[name="workout-date"]')).toHaveValue(today);
  await page.getByRole("button", { name: "Add set", exact: true }).click();
  await expect(
    page.locator('[data-exercise="0"][data-set="1"][data-field="weight"]'),
  ).toHaveValue("12.4");
  await page
    .locator('[data-exercise="0"][data-set="1"][data-field="reps"]')
    .fill("10");
  await page.getByRole("button", { name: "Add exercise", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Exercise 2 name" })
    .fill("Goblet squat");
  await page
    .locator('[data-exercise="1"][data-set="0"][data-field="weight"]')
    .fill("16");
  await page
    .locator('[data-exercise="1"][data-set="0"][data-field="reps"]')
    .fill("15");
  await page.getByText("Notes & details", { exact: false }).first().click();
  await page
    .getByRole("textbox", { name: "Exercise comment" })
    .first()
    .fill("Controlled lowering");
  await saveWorkout(page);
  await expect(
    page.getByText("Controlled lowering", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".saved-exercise")).toHaveCount(2);
  await expect(
    page.getByText("12.4 kg", { exact: true }).first(),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: /Make every/ })).toBeVisible();
  await page.getByRole("button", { name: /Friday strength/ }).click();
  await expect(
    page.getByText("Controlled lowering", { exact: true }),
  ).toBeVisible();
});
test("recovers drafts and saves only completed planned sets", async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole("button", { name: /Start Workout A/ }).click();
  await page.getByRole("button", { name: "Save workout", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Log at least one set");
  await page
    .locator('[data-exercise="0"][data-set="0"][data-field="reps"]')
    .fill("15");
  await expect(page.locator("#draft-status")).toHaveText(
    "Draft saved on this device",
  );
  await page.reload();
  await page.getByRole("button", { name: /Continue Workout A/ }).click();
  await expect(
    page.locator('[data-exercise="0"][data-set="0"][data-field="reps"]'),
  ).toHaveValue("15");
  await saveWorkout(page);
  await expect(
    page.getByText("1 exercise · 1 working set", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator(".saved-exercise")).toHaveCount(1);
});
test("logs unilateral reps and RIR, and repeats without fabricating results", async ({
  page,
}) => {
  await openApp(page);
  await customWorkout(page, "Unilateral session");
  await page.getByText("Notes & details", { exact: false }).click();
  await page.getByLabel("Log left and right reps separately").check();
  await page
    .locator('[data-exercise="0"][data-set="0"][data-field="rightReps"]')
    .fill("10");
  await page
    .getByRole("group", { name: /reps left on last set/ })
    .getByRole("button", { name: "2", exact: true })
    .click();
  await saveWorkout(page);
  await expect(
    page.getByText("12 L / 10 R reps", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Last-set RIR: 2", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Repeat workout" }).click();
  await expect(
    page.locator('[data-exercise="0"][data-set="0"][data-field="reps"]'),
  ).toHaveValue("");
  await expect(
    page.locator('[data-exercise="0"][data-set="0"][data-field="weight"]'),
  ).toHaveValue("12.4");
  await expect(page.getByText(/Last time/)).toContainText("12/10 × 12.4 kg");
});
test("edits, finds and deletes a saved workout", async ({ page }) => {
  await openApp(page);
  await customWorkout(page);
  await saveWorkout(page);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Workout name", exact: true })
    .fill("Saturday strength");
  await page
    .locator('[data-exercise="0"][data-set="0"][data-field="reps"]')
    .fill("13");
  await saveWorkout(page);
  await page
    .getByRole("button", { name: "History", exact: true })
    .last()
    .click();
  await page.getByRole("searchbox").fill("bench");
  await expect(page.locator(".workout-row")).toHaveCount(1);
  await page.getByRole("button", { name: /Saturday strength/ }).click();
  await expect(page.getByText("13 reps", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Delete workout" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  // The history view only renders once the deletion is stored; .workout-row alone
  // also matches the detail page that is still shown before that.
  await expect(page.getByText("Workout deleted.")).toBeVisible();
  await expect(page.locator(".workout-row")).toHaveCount(0);
});
test("exports, restores and validates backups without executing comment HTML", async ({
  page,
}) => {
  await openApp(page);
  await customWorkout(page);
  await page.getByText("Notes & details", { exact: false }).first().click();
  await page
    .getByRole("textbox", { name: "Exercise comment" })
    .first()
    .fill('<img src=x onerror="window.hacked=true">');
  await saveWorkout(page);
  await expect(page.locator(".exercise-saved-comment")).toContainText(
    "<img src=x",
  );
  await expect(page.locator(".saved-exercise img")).toHaveCount(0);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON" }).click();
  const download = await downloadPromise;
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.getByRole("button", { name: /Friday strength/ }).click();
  await page.getByRole("button", { name: "Delete workout" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.locator("#import-file").setInputFiles(await download.path());
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await expect(
    page.getByText("1 saved workout in device storage.", { exact: false }),
  ).toBeVisible();
  await page.locator("#import-file").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"workouts":[]}'),
  });
  await expect(page.locator("#toast")).toContainText("Ember JSON backup");
  expect(await page.evaluate(() => window.hacked)).toBeUndefined();
});
test("repository-path installation reloads offline and retains newly logged workouts", async ({
  page,
  context,
}) => {
  await openApp(page, "/ember/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((resolve) =>
        navigator.serviceWorker.addEventListener("controllerchange", resolve, {
          once: true,
        }),
      );
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: /Make every/ })).toBeVisible();
  await customWorkout(page, "Offline strength");
  await saveWorkout(page);
  await page.reload();
  await page.getByRole("button", { name: /Offline strength/ }).click();
  await expect(page.getByText("12.4 kg", { exact: true })).toBeVisible();
  await context.setOffline(false);
});
test("captures the phone and desktop previews", async ({ page }) => {
  // The flow always runs so CI catches breakage; only `npm run previews`
  // rewrites the tracked images in docs/.
  const update = Boolean(process.env.UPDATE_PREVIEWS);
  const shot = (name) =>
    page.screenshot({
      path: update ? `docs/${name}-preview.png` : undefined,
      fullPage: true,
    });
  await openApp(page);
  if (update) await mkdir("docs", { recursive: true });
  await shot("phone");
  await page.getByRole("button", { name: /Start Workout A/ }).click();
  await shot("workout");
  // The bottom navigation is hidden while logging; leave via Back.
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.setViewportSize({ width: 1366, height: 1000 });
  await shot("desktop");
});

test("session tracking persists and resets when repeating", async ({
  page,
}) => {
  await openApp(page);
  await customWorkout(page);
  const warmup = page
    .locator("details")
    .filter({ has: page.locator("summary", { hasText: "Warm-Up" }) });
  await warmup.locator(":scope > summary").click();
  await expect(warmup.getByRole("checkbox")).toHaveCount(0);
  const cardio = page.locator("details").filter({
    has: page.locator("summary", { hasText: "Cardio after workout" }),
  });
  await cardio.locator(":scope > summary").click();
  await page.getByRole("spinbutton", { name: "Rounds", exact: true }).fill("2");
  await page.getByRole("spinbutton", { name: "Effort (1–10)" }).fill("8");
  await page
    .getByRole("textbox", { name: "Cardio notes" })
    .fill("Stepping jacks");
  await saveWorkout(page);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await warmup.locator(":scope > summary").click();
  await expect(warmup.getByRole("checkbox")).toHaveCount(0);
  await cardio.locator(":scope > summary").click();
  await expect(
    page.getByRole("spinbutton", { name: "Rounds", exact: true }),
  ).toHaveValue("2");
  await expect(page.getByRole("textbox", { name: "Cardio notes" })).toHaveValue(
    "Stepping jacks",
  );
  await saveWorkout(page);
  await page.getByRole("button", { name: "Repeat workout" }).click();
  await warmup.locator(":scope > summary").click();
  await expect(warmup.getByRole("checkbox")).toHaveCount(0);
  await cardio.locator(":scope > summary").click();
  await expect(
    page.getByRole("spinbutton", { name: "Rounds", exact: true }),
  ).toHaveValue("");
});

test("long exercise names wrap and stay single-line values", async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole("button", { name: /Start Workout A/ }).click();
  const short = page.getByRole("textbox", { name: "Exercise 1 name" });
  const index =
    PLANS.A.exercises.findIndex(
      (item) => item.name === "Half-kneeling single-arm overhead press",
    ) + 1;
  const long = page.getByRole("textbox", {
    name: `Exercise ${index} name`,
    exact: true,
  });
  await expect(long).toHaveValue("Half-kneeling single-arm overhead press");
  const height = async (locator) => (await locator.boundingBox()).height;
  expect(await height(long)).toBeGreaterThan((await height(short)) * 1.4);
  // The full name is visible: nothing is cut off inside the field.
  expect(
    await long.evaluate(
      (element) => element.scrollHeight <= element.clientHeight,
    ),
  ).toBe(true);
  await long.click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(long).toHaveValue("Half-kneeling single-arm overhead press");
});

test("the short kettlebell workout starts from its home button and saves as a custom workout", async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole("button", { name: /Short Kettlebell Workout/ }).click();
  await expect(
    page.getByRole("textbox", { name: "Workout name", exact: true }),
  ).toHaveValue("Short Kettlebell Workout");
  await expect(
    page.getByRole("textbox", { name: "Exercise 1 name" }),
  ).toHaveValue("Kettlebell goblet squat");
  await expect(page.locator(".exercise-card")).toHaveCount(9);
  await page
    .locator('[data-exercise="0"][data-set="0"][data-field="reps"]')
    .fill("15");
  await page.getByRole("button", { name: "Save workout", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Repeat workout" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Progression", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Kettlebell goblet squat progression" }),
  ).toContainText("CUSTOM · 3 × 12–20");
});

test("plan exercises keep logging compact: one remove button, reps-left chips, no plan fields", async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole("button", { name: /Start Workout A/ }).click();
  const card = page.locator('[data-exercise-card="0"]');
  await expect(card.locator(".remove-set")).toHaveCount(1);
  await expect(card.locator(".remove-set")).toHaveAttribute(
    "aria-label",
    "Remove set " + PLANS.A.exercises[0].sets + " from exercise 1",
  );
  const chips = card.getByRole("group", { name: /reps left on last set/ });
  await chips.getByRole("button", { name: "1", exact: true }).click();
  await expect(
    chips.getByRole("button", { name: "1", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await chips.getByRole("button", { name: "1", exact: true }).click();
  await expect(chips.locator('[aria-pressed="true"]')).toHaveCount(0);
  await card.locator(".exercise-notes > summary").click();
  await expect(card.getByLabel("Exercise comment")).toBeVisible();
  await expect(card.getByLabel("Target rep range")).toHaveCount(0);
  await expect(card.getByLabel("Actual rest (sec)")).toHaveCount(0);
  await expect(
    card.getByLabel("Log left and right reps separately"),
  ).toHaveCount(0);
});

test("plan page keeps references in one section and leaves starting to Today", async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await expect(page.locator(".plan-card [data-action=start]")).toHaveCount(0);
  const reference = page.locator(".reference-card", { hasText: "Reference" });
  await reference.locator("summary").click();
  await expect(
    reference.getByRole("heading", { name: "Dumbbell plate guide" }),
  ).toBeVisible();
  await expect(
    reference.getByRole("heading", { name: "Effort, rest & progression" }),
  ).toBeVisible();
});

test("Enter in a workout field does not save the workout", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: /Start Workout A/ }).click();
  const reps = page.locator(
    '[data-exercise="0"][data-set="0"][data-field="reps"]',
  );
  await reps.fill("12");
  await reps.press("Enter");
  await expect(reps).not.toBeFocused();
  const name = page.getByRole("textbox", {
    name: "Workout name",
    exact: true,
  });
  await name.press("Enter");
  await expect(page.locator("#workout-form")).toBeVisible();
  await expect(page.locator("#draft-set-count")).toHaveText("1 set logged");
  await page.getByText("Notes & details", { exact: false }).first().click();
  const notes = page.getByRole("textbox", { name: "Exercise comment" }).first();
  await notes.fill("Line one");
  await notes.press("Enter");
  await notes.pressSequentially("Line two");
  await expect(notes).toHaveValue("Line one\nLine two");
  await saveWorkout(page);
});

test("comma weights save with a dot and History filters custom workouts", async ({
  page,
}) => {
  await openApp(page);
  await customWorkout(page);
  const weight = page.locator(
    '[data-exercise="0"][data-set="0"][data-field="weight"]',
  );
  await weight.fill("");
  await weight.pressSequentially("12,4");
  await expect(weight).toHaveValue("12.4");
  await saveWorkout(page);
  await expect(page.getByText("1 exercise · 1 working set")).toBeVisible();
  await page
    .getByRole("button", { name: "History", exact: true })
    .last()
    .click();
  await page.getByRole("button", { name: "Custom", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /Friday strength/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "A", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /Friday strength/ }),
  ).toHaveCount(0);
});

test("the first superset exercise offers a switch, the second a rest", async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole("button", { name: /Start Workout A/ }).click();
  const first = page.locator('[data-exercise-card="1"]');
  const second = page.locator('[data-exercise-card="2"]');
  await expect(first.locator(".exercise-rest")).toHaveText("Switch 0:15");
  await expect(first.locator(".exercise-rest")).toHaveAttribute(
    "aria-label",
    "Start switch to Dumbbell bent-over row",
  );
  await expect(second.locator(".superset-label")).toHaveText(
    "SUPERSET 1 · 2 of 2",
  );
  await expect(second.locator(".exercise-rest")).toHaveText("Rest 1:30");
});

test("plan page keeps nutrition rules collapsed with the 10:1 rule one tap away", async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  const card = page.locator(".nutrition-card");
  await expect(card.getByText("Daily basics")).toBeHidden();
  await card.locator(":scope > summary").click();
  await expect(
    card.getByRole("heading", { name: "Daily basics" }),
  ).toBeVisible();
  await expect(card).toContainText("1.6–2.2 g per kg body weight");
  const rule = card.locator(".nutrition-topic", {
    hasText: "The 10:1 protein rule",
  });
  await expect(rule.getByText("Calories ÷ 10 ≤ protein.")).toBeHidden();
  await rule.locator("summary").click();
  await expect(rule.getByText("Calories ÷ 10 ≤ protein.")).toBeVisible();
  await expect(rule.locator(".nutrition-table > div")).toHaveCount(
    4 + 6 + 6 + 4 + 3,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("adding and removing sets redraws only that exercise", async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole("button", { name: /Start Workout A/ }).click();
  const warmup = page.locator("details.session-card").first();
  await warmup.locator(":scope > summary").click();
  await expect(warmup).toHaveAttribute("open", "");
  const card = page.locator('[data-exercise-card="1"]');
  const rows = card.locator(".set-row");
  const sets = await rows.count();
  // A value typed elsewhere stays in its field rather than being re-rendered.
  const otherReps = page.locator(
    '[data-exercise="0"][data-set="0"][data-field="reps"]',
  );
  await otherReps.fill("11");
  const addSet = card.getByRole("button", { name: "Add set" });
  await addSet.scrollIntoViewIfNeeded();
  const position = async () => (await addSet.boundingBox()).y;
  const before = await position();

  await addSet.click();
  await expect(rows).toHaveCount(sets + 1);
  await expect(card.getByRole("button", { name: "Add set" })).toBeFocused();
  await expect(warmup).toHaveAttribute("open", "");
  await expect(otherReps).toHaveValue("11");
  // The page keeps its place: "Add set" stays under the finger for repeated taps.
  expect(Math.abs((await position()) - before)).toBeLessThanOrEqual(1);

  await card
    .getByRole("button", { name: `Remove set ${sets + 1} from exercise 2` })
    .click();
  await expect(rows).toHaveCount(sets);
  await expect(warmup).toHaveAttribute("open", "");
  await expect(page.locator("#draft-set-count")).toHaveText("1 set logged");
});
