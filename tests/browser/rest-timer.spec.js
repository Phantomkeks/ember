import { test, expect } from "@playwright/test";
import { PLANS } from "../../src/data.js";

async function startWorkout(page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Start Workout A/ }).click();
}

const time = (seconds) =>
  Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");

test("rest timer uses exercise rest, pauses, resumes, finishes and resets", async ({
  page,
}) => {
  await page.clock.install();
  await startWorkout(page);
  const timerPanel = page.getByRole("region", { name: "Rest timer" });
  await expect(timerPanel).toHaveCSS("position", "static");
  const seconds = PLANS.A.exercises[0].rest;
  await page
    .getByRole("button", {
      name: "Start rest for " + PLANS.A.exercises[0].name,
      exact: true,
    })
    .click();
  await expect(page.getByRole("timer")).toHaveText(time(seconds));
  await expect(timerPanel).toHaveCSS("position", "sticky");
  await page.clock.runFor(10000);
  await expect(page.getByRole("timer")).toHaveText(time(seconds - 10));
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(timerPanel).toHaveCSS("position", "static");
  await page.clock.runFor(20000);
  await expect(page.getByRole("timer")).toHaveText(time(seconds - 10));
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(timerPanel).toHaveCSS("position", "sticky");
  await page.clock.fastForward((seconds - 10) * 1000);
  await expect(page.getByRole("timer")).toHaveText("0:00");
  await expect(page.locator("#rest-status")).toHaveText("Rest complete");
  await expect(timerPanel).toHaveCSS("position", "static");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.getByRole("timer")).toHaveText(time(seconds));
  await expect(page.locator("#rest-status")).toHaveText("Ready");
});

test("rest timer survives reload and a new workout clears it", async ({
  page,
}) => {
  await startWorkout(page);
  await page
    .getByRole("spinbutton", { name: "Seconds", exact: true })
    .fill("120");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: /Continue Workout A/ }).click();
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/^1:[0-5][0-9]$/);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: /Continue Workout A/ }).click();
  await expect(
    page.getByRole("button", { name: "Resume", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Discard draft", exact: true })
    .click();
  await page.getByRole("button", { name: "Discard", exact: true }).click();
  await page.getByRole("button", { name: /Start Workout B/ }).click();
  await expect(page.getByRole("timer")).toHaveText("1:30");
  await expect(page.locator("#rest-status")).toHaveText("Ready");
  await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("rest timer accepts custom rest and does not log strength sets", async ({
  page,
}) => {
  await page.clock.install();
  await startWorkout(page);
  const card = page.locator('[data-exercise-card="0"]');
  await card.locator(".exercise-notes > summary").click();
  await card.getByRole("spinbutton", { name: "Actual rest (sec)" }).fill("45");
  await card
    .getByRole("button", {
      name: "Start rest for " + PLANS.A.exercises[0].name,
      exact: true,
    })
    .click();
  await expect(page.getByRole("timer")).toHaveText("0:45");
  await page.clock.fastForward(45000);
  await expect(page.locator("#rest-status")).toHaveText("Rest complete");
  await expect(page.locator("#draft-set-count")).toHaveText("0 sets logged");
});
