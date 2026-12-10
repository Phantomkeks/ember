import { test, expect } from "@playwright/test";

// Seed a boundary-sized draft to avoid hundreds of clicks. Saving, exporting,
// deleting, and restoring still exercise the actual app UI and validation.
async function maximumDraft(page, kind) {
  await page.goto("/");
  await page.getByRole("button", { name: "Create a custom workout" }).click();
  await page
    .getByRole("textbox", { name: "Workout name", exact: true })
    .fill("Limit workout");
  await page.getByRole("textbox", { name: "Exercise 1 name" }).fill("Row");
  await page
    .locator('[data-exercise="0"][data-set="0"][data-field="weight"]')
    .fill("12.4");
  await page
    .locator('[data-exercise="0"][data-set="0"][data-field="reps"]')
    .fill("12");
  await expect(page.locator("#draft-status")).toHaveText(
    "Draft saved on this device",
  );
  await page.evaluate(async (kind) => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("ember-journal", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction("drafts", "readwrite");
      const store = tx.objectStore("drafts");
      const request = store.get("device");
      request.onsuccess = () => {
        const record = request.result;
        const exercise = record.draft.exercises[0];
        if (kind === "sets")
          exercise.sets = Array.from({ length: 100 }, () => ({
            ...exercise.sets[0],
            id: crypto.randomUUID(),
          }));
        else
          record.draft.exercises = Array.from({ length: 100 }, () => ({
            ...structuredClone(exercise),
            id: crypto.randomUUID(),
          }));
        store.put(record);
      };
      tx.oncomplete = resolve;
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
    db.close();
  }, kind);
  await page.reload();
  await page.getByRole("button", { name: /Continue Limit workout/ }).click();
}

for (const kind of ["sets", "exercises"]) {
  test(
    "a 100-" +
      kind +
      " workout exports and restores, and adding beyond the limit is blocked",
    async ({ page }) => {
      await maximumDraft(page, kind);
      if (kind === "sets") {
        await page
          .getByRole("button", { name: "Add set", exact: true })
          .click();
        await expect(page.locator(".set-row")).toHaveCount(100);
      } else {
        await page
          .getByRole("button", { name: "Add exercise", exact: true })
          .click();
        await expect(page.locator(".exercise-card")).toHaveCount(100);
      }
      await expect(page.locator("#toast")).toContainText("up to 100 " + kind);
      await page
        .getByRole("button", { name: "Save workout", exact: true })
        .click();
      await expect(
        page.getByRole("button", { name: "Repeat workout" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Settings", exact: true }).click();
      const downloadPromise = page.waitForEvent("download");
      await page.getByRole("button", { name: "Export JSON" }).click();
      const download = await downloadPromise;
      await page.getByRole("button", { name: "History", exact: true }).click();
      await page.getByRole("button", { name: /Limit workout/ }).click();
      await page.getByRole("button", { name: "Delete workout" }).click();
      await page.getByRole("button", { name: "Delete", exact: true }).click();
      await page.getByRole("button", { name: "Settings", exact: true }).click();
      await page.locator("#import-file").setInputFiles(await download.path());
      await page.getByRole("button", { name: "Import", exact: true }).click();
      await expect(
        page.getByText("1 saved workout in device storage.", { exact: false }),
      ).toBeVisible();
      await page.getByRole("button", { name: "History", exact: true }).click();
      await page.getByRole("button", { name: /Limit workout/ }).click();
      await expect(page.locator(".saved-exercise")).toHaveCount(
        kind === "exercises" ? 100 : 1,
      );
      await expect(page.locator(".saved-sets > div")).toHaveCount(100);
    },
  );
}
