import { test, expect } from "@playwright/test";
import { PLANS, newWorkout, prepareWorkout } from "../../src/data.js";

for (const key of ["A", "B"]) {
  test(`Workout ${key} shows technique notes for every exercise before and after saving`, async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await page
      .getByRole("button", { name: new RegExp(`Start Workout ${key}`) })
      .click();
    const cards = page.locator(".exercise-card");
    await expect(cards.locator(".guidance")).toHaveCount(
      PLANS[key].exercises.length,
    );
    await expect(cards.locator(".exercise-illustration")).toHaveCount(
      PLANS[key].exercises.length,
    );
    for (const card of await cards.all()) {
      await card.locator('[data-set="0"][data-field="reps"]').fill("10");
      const right = card.locator('[data-set="0"][data-field="rightReps"]');
      if (await right.count()) await right.fill("10");
    }
    await page
      .getByRole("button", { name: "Save workout", exact: true })
      .click();
    const saved = page.locator(".saved-exercise");
    await expect(saved.locator(".guidance")).toHaveCount(
      PLANS[key].exercises.length,
    );
    await page.setViewportSize({ width: 320, height: 740 });
    for (const card of await saved.all()) {
      await card.getByText("Plan notes", { exact: true }).click();
      await expect(card.getByRole("img")).toBeVisible();
      await expect(card.locator(".guidance p").first()).toBeVisible();
      await expect(card.locator(".guidance")).toContainText(
        "Stop for sharp or joint pain.",
      );
    }
    for (const session of await page.locator(".session-card").all()) {
      await session.locator(":scope > summary").click();
      const moves = session.locator(".routine-list li");
      await expect(moves.locator(".guidance")).toHaveCount(await moves.count());
      await expect(moves.locator(".exercise-illustration")).toHaveCount(
        await moves.count(),
      );
      await moves.first().getByText("Plan notes", { exact: true }).click();
      await expect(moves.first().getByRole("img")).toBeVisible();
      await expect(moves.first().locator(".guidance p").first()).toBeVisible();
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller)
        await new Promise((resolve) =>
          navigator.serviceWorker.addEventListener(
            "controllerchange",
            resolve,
            { once: true },
          ),
        );
    });
    await context.setOffline(true);
    await page.reload();
    await page
      .locator(".workout-row")
      .filter({ hasText: `Workout ${key}` })
      .first()
      .click();
    await expect(saved.locator(".guidance")).toHaveCount(
      PLANS[key].exercises.length,
    );
    await saved.first().getByText("Plan notes", { exact: true }).click();
    await expect(saved.first().getByRole("img")).toBeVisible();
  });
}

test("existing saves receive current notes when old guidance is stale or missing", async ({
  page,
}) => {
  const draft = newWorkout("A");
  draft.name = "Previous plan";
  draft.exercises[0].sets[0].reps = "10";
  draft.exercises[0].guidance = "Old logging-only note";
  draft.exercises[0].comment = "My own technique reminder";
  // Keep the squat first and the row second, whatever the plan order.
  const row = draft.exercises.find(
    (item) => item.name === "Dumbbell bent-over row",
  );
  draft.exercises = [draft.exercises[0], row];
  row.sets[0].reps = "10";
  delete row.guidance;
  const workout = prepareWorkout(draft);
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.locator("#import-file").setInputFiles({
    name: "previous-plan.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "ember-workouts",
        version: 1,
        workouts: [workout],
      }),
    ),
  });
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await expect(page.locator("#toast")).toContainText("Backup imported.");
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.getByRole("button", { name: /Previous plan/ }).click();
  const cards = page.locator(".saved-exercise");
  await cards.first().getByText("Plan notes", { exact: true }).click();
  await expect(
    cards.first().getByRole("img", { name: /Goblet squat:/ }),
  ).toBeVisible();
  await expect(cards.first()).toContainText(
    "Keep heels down and knees tracking with your toes",
  );
  await expect(cards.first()).toContainText("My own technique reminder");
  await expect(cards.first()).not.toContainText("Old logging-only note");
  await cards.nth(1).getByText("Plan notes", { exact: true }).click();
  await expect(cards.nth(1)).toContainText(
    "Keep your back neutral and torso still",
  );
  for (const action of ["Edit", "Repeat workout"]) {
    await page.getByRole("button", { name: action, exact: true }).click();
    const first = page.locator(".exercise-card").first();
    await first.getByText("Plan notes", { exact: true }).click();
    await expect(first.locator(".guidance")).toContainText(
      "Keep heels down and knees tracking with your toes",
    );
    if (action === "Edit")
      await page
        .getByRole("button", { name: "Save workout", exact: true })
        .click();
  }
});

test("notes follow exercise names in custom workouts and clear when renamed", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create a custom workout" }).click();
  const card = page.locator(".exercise-card").first();
  const name = page.getByRole("textbox", { name: "Exercise 1 name" });
  await name.fill("  GOBLET SQUAT  ");
  await card.getByText("Plan notes", { exact: true }).click();
  await expect(card.getByRole("img", { name: /GOBLET SQUAT/ })).toBeVisible();
  await expect(card.locator(".guidance")).toContainText(
    "Hold one weight close to your chest",
  );
  await name.fill("Dead bug");
  await card.getByText("Plan notes", { exact: true }).click();
  await expect(card.getByRole("img", { name: /Dead bug:/ })).toBeVisible();
  await expect(card.locator(".guidance")).toContainText(
    "extend the opposite arm and leg",
  );
  await expect(card.locator(".guidance")).not.toContainText("Hold one weight");
  await name.fill("My custom movement");
  await expect(card.getByText("Plan notes", { exact: true })).toHaveCount(0);
  await expect(card.locator(".exercise-illustration")).toHaveCount(0);
});
