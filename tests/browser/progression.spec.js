import { test, expect } from "@playwright/test";
import { PLANS, newWorkout, prepareWorkout } from "../../src/data.js";

const source = PLANS.B.exercises.find(
  (item) => item.name === "Dumbbell bench press",
);
function record(daysAgo, partial = false) {
  const draft = newWorkout("B");
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  draft.workout_date = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
  draft.exercises = [draft.exercises.find((item) => item.name === source.name)];
  draft.exercises[0].rir = 2;
  draft.exercises[0].sets.forEach((set, index) => {
    set.reps = partial && index === source.sets - 1 ? "" : 12;
    set.weight = 14.9;
  });
  return prepareWorkout(draft);
}
async function seed(page, workouts) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Make every/ })).toBeVisible();
  await page.evaluate(async (payloads) => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open("ember-journal", 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction("workouts", "readwrite");
      for (const payload of payloads)
        tx.objectStore("workouts").put({
          key: "device:" + payload.id,
          id: payload.id,
          scope: "device",
          payload,
          dirty: true,
          deleted: false,
          revision: crypto.randomUUID(),
        });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, workouts);
  await page.reload();
  await expect(page.getByRole("heading", { name: /Make every/ })).toBeVisible();
}
async function openReport(page) {
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Progression", exact: true })
    .click();
}

test("progression report shows evidence, filters plans and opens saved sessions", async ({
  page,
}) => {
  await seed(page, [record(6), record(3)]);
  await openReport(page);
  await expect(
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("button", { name: "Progression", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: "Progression." }),
  ).toBeVisible();
  const card = page.getByRole("region", { name: source.name + " progression" });
  await expect(
    card.getByRole("heading", { name: "Increase to 17.4 kg", exact: true }),
  ).toBeVisible();
  await expect(card.locator(".progression-results li")).toHaveCount(2);
  await expect(card).toContainText(
    "at least 1 rep left on the last set in both",
  );
  await page
    .getByRole("group", { name: "Filter progression" })
    .getByRole("button", { name: "A", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "No exercises for this filter." }),
  ).toBeVisible();
  await page
    .getByRole("group", { name: "Filter progression" })
    .getByRole("button", { name: "B", exact: true })
    .click();
  await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await card.locator(".progression-more > summary").click();
  await card.locator(".progression-results button").first().click();
  await expect(
    page.getByRole("button", { name: "Repeat workout", exact: true }),
  ).toBeVisible();
});

test("progression has its own tab and keeps the workout draft intact", async ({
  page,
}) => {
  await seed(page, [record(6), record(3)]);
  await page.getByRole("button", { name: /Start Workout B/ }).click();
  const card = page.locator('[data-exercise-card="1"]');
  // The editor shows the recommendation and starts every set at the new weight.
  await expect(card.locator(".next-target > summary")).toHaveText(
    "Next: Increase to 17.4 kg",
  );
  for (let i = 0; i < source.sets; i++)
    await expect(
      card.locator('[data-set="' + i + '"][data-field="weight"]'),
    ).toHaveValue("17.4");
  // Plan exercises take range and sides from the plan, so those fields are hidden.
  await card.locator(".exercise-notes > summary").click();
  await expect(card.getByLabel("Target rep range")).toHaveCount(0);
  await card.getByLabel("Exercise comment").fill("Felt strong");
  // The bottom navigation is hidden while logging; leave via Back.
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await openReport(page);
  await expect(
    page.getByRole("heading", { name: "Progression." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Today", exact: true }).last().click();
  await page.getByRole("button", { name: /Continue Workout B/ }).click();
  await expect(
    page.locator(
      '[data-exercise-card="1"] [data-set="0"][data-field="weight"]',
    ),
  ).toHaveValue("17.4");
  await expect(card.getByLabel("Exercise comment")).toHaveValue("Felt strong");
});

test("incomplete most recent sessions cannot recommend a load increase", async ({
  page,
}) => {
  await seed(page, [record(9), record(6), record(3, true)]);
  await openReport(page);
  const card = page.getByRole("region", { name: source.name + " progression" });
  await expect(
    card.getByRole("heading", {
      name: "Complete the planned sets",
      exact: true,
    }),
  ).toBeVisible();
  await expect(card.locator(".progression-results li")).toHaveCount(3);
});

test("empty report explains how to start", async ({ page }) => {
  await page.goto("/");
  await openReport(page);
  await expect(
    page.getByRole("heading", { name: "Start your progression history." }),
  ).toBeVisible();
  await expect(page.locator(".progression-explanation")).toContainText(
    "Progressive overload means gradually increasing the challenge as you get stronger.",
  );
});

test("report explains the next workout and clears an increase prompt after heavier lifting", async ({
  page,
}) => {
  await seed(page, [record(9), record(6)]);
  await openReport(page);
  let card = page.getByRole("region", { name: source.name + " progression" });
  await expect(card.locator(".progression-steps")).toContainText(
    "Weight: use 17.4 kg (+2.5 kg)",
  );
  await expect(card.locator(".progression-steps")).toContainText(
    "Reps: start near 8 per set, then build back toward 12",
  );
  await page.locator(".progression-guide > summary").click();
  await expect(page.locator(".progression-guide")).toContainText(
    "Keep your planned set count.",
  );
  await expect(page.locator(".progression-guide")).toContainText(
    "1 rep in reserve (RIR): you could do at least one more controlled rep.",
  );
  const heavier = record(3);
  heavier.exercises[0].sets.forEach((set) => {
    set.weight = 17.4;
    set.reps = 9;
  });
  await seed(page, [heavier]);
  await openReport(page);
  card = page.getByRole("region", { name: source.name + " progression" });
  await expect(
    card.getByRole("heading", {
      name: "Build reps at the new weight",
      exact: true,
    }),
  ).toBeVisible();
  const first = record(2);
  first.exercises[0].sets.forEach((set) => {
    set.weight = 17.4;
    set.reps = 12;
  });
  await seed(page, [first]);
  await openReport(page);
  await expect(
    card.getByRole("heading", { name: "Confirm the rep target", exact: true }),
  ).toBeVisible();
  const second = record(1);
  second.exercises[0].sets.forEach((set) => {
    set.weight = 17.4;
    set.reps = 12;
  });
  await seed(page, [second]);
  await openReport(page);
  await expect(
    card.getByRole("heading", { name: "Increase to 19.9 kg", exact: true }),
  ).toBeVisible();
});

test("plan exercises show a collapsed progress chart once two sessions exist", async ({
  page,
}) => {
  await seed(page, [record(6)]);
  await openReport(page);
  await expect(page.locator(".progress-chart")).toHaveCount(0);
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  const exercise = page
    .locator(".plan-exercise")
    .filter({ has: page.locator("summary strong", { hasText: source.name }) })
    .first();
  await exercise.locator(":scope > summary").click();
  const progress = exercise.locator(".plan-progress");
  await expect(progress.locator(".progress-chart")).toBeHidden();
  await progress.locator("summary").click();
  await expect(progress).toContainText("Log one more session to see a chart.");

  await seed(page, [record(3)]);
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await exercise.locator(":scope > summary").click();
  await progress.locator("summary").click();
  await expect(progress.locator("summary")).toContainText("2 sessions");
  await expect(
    progress.getByRole("img", {
      name: /14\.9 kg to 14\.9 kg, 36 to 36 total reps over 2 sessions/,
    }),
  ).toHaveCount(1);
  await expect(
    progress.getByRole("img", {
      name: /: 12 · 12 · 12 to 12 · 12 · 12 reps per set over 2 sessions/,
    }),
  ).toHaveCount(1);
  // Both sessions hit 12 reps on every set with reps in reserve: the next point is the increase.
  await expect(progress.locator(".chart-check")).toHaveCount(2 * 2 + 2);
  await expect(progress.locator(".chart-legend").first()).toContainText(
    "Next: Increase to 17.4 kg",
  );
  await expect(
    progress.getByRole("group", { name: "Sessions shown" }),
  ).toHaveCount(0);
  // A planned exercise without history explains how to get a chart.
  const empty = page.locator(".plan-exercise").filter({
    has: page.locator("summary strong", { hasText: "Reverse crunch" }),
  });
  await empty.locator(":scope > summary").click();
  await empty.locator(".plan-progress summary").click();
  await expect(empty.locator(".plan-progress")).toContainText(
    "Log 2 sessions to see a chart.",
  );
});

test("long histories can switch between the last 12 sessions and all of them", async ({
  page,
}) => {
  await seed(
    page,
    Array.from({ length: 14 }, (_, index) => record(40 - index * 2)),
  );
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  const exercise = page
    .locator(".plan-exercise")
    .filter({ has: page.locator("summary strong", { hasText: source.name }) })
    .first();
  await exercise.locator(":scope > summary").click();
  const progress = exercise.locator(".plan-progress");
  await progress.locator("summary").click();
  await expect(progress.locator("summary")).toContainText("14 sessions");
  await expect(
    progress.getByRole("img", { name: /over 12 sessions/ }),
  ).toHaveCount(2);
  await progress.getByRole("button", { name: "All", exact: true }).click();
  await expect(progress).toHaveAttribute("open", "");
  await expect(exercise).toHaveAttribute("open", "");
  await expect(
    progress.getByRole("img", { name: /over 14 sessions/ }),
  ).toHaveCount(2);
  await expect(
    progress.getByRole("button", { name: "All", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});
