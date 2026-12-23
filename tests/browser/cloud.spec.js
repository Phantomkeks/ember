import { test, expect } from "@playwright/test";
import { newWorkout, prepareWorkout } from "../../src/data.js";

const users = {
  "alice@example.com": {
    id: "11111111-1111-4111-8111-111111111111",
    email: "alice@example.com",
    aud: "authenticated",
    role: "authenticated",
  },
  "bob@example.com": {
    id: "22222222-2222-4222-8222-222222222222",
    email: "bob@example.com",
    aud: "authenticated",
    role: "authenticated",
  },
};
const encode = (value) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

function session(user) {
  return {
    access_token:
      encode({ alg: "HS256", typ: "JWT" }) +
      "." +
      encode({
        sub: user.id,
        role: "authenticated",
        exp: Math.floor(Date.now() / 1000) + 3600,
      }) +
      ".fake",
    refresh_token: user.id,
    token_type: "bearer",
    expires_in: 3600,
    user,
  };
}

async function mockSupabase(page) {
  const backend = {
    rows: new Map(),
    fail: false,
    pauseWrite: null,
    writeStarted: null,
    requests: [],
  };
  await page.route("https://ember-test.supabase.co/**", async (route) => {
    const request = route.request(),
      url = new URL(request.url());
    const headers = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "*",
    };
    const respond = (json, status = 200) =>
      route.fulfill({ status, json, headers });
    if (request.method() === "OPTIONS" || url.pathname.endsWith("/logout"))
      return route.fulfill({
        status: 204,
        headers,
      });
    if (url.pathname.endsWith("/token")) {
      const body = request.postDataJSON();
      const user =
        users[body.email] ||
        Object.values(users).find((user) => user.id === body.refresh_token);
      return user
        ? respond(session(user))
        : respond(
            {
              error: "invalid_grant",
              error_description: "Invalid credentials",
            },
            400,
          );
    }
    if (url.pathname.endsWith("/signup")) {
      const user = users[request.postDataJSON().email];
      return respond({
        ...user,
        identities: [{ id: user.id }],
        confirmation_sent_at: new Date().toISOString(),
      });
    }
    const bearer = request.headers().authorization?.split(" ")[1];
    let owner;
    try {
      owner = JSON.parse(Buffer.from(bearer.split(".")[1], "base64url")).sub;
    } catch {
      return respond({ message: "Unauthenticated" }, 401);
    }
    if (url.pathname.endsWith("/user"))
      return respond(Object.values(users).find((user) => user.id === owner));
    if (url.pathname === "/rest/v1/workouts") {
      if (backend.fail)
        return respond(
          { code: "PGRST205", message: "Missing workouts table" },
          404,
        );
      backend.requests.push(request.method());
      if (request.method() === "POST") {
        // Upserts send one row or, when batched, an array of rows.
        const rows = [request.postDataJSON()].flat();
        if (rows.some((row) => row.user_id !== owner))
          return respond({ code: "42501", message: "Owner mismatch" }, 403);
        // Rows are keyed per account, like the (user_id, id) primary key.
        for (const row of rows)
          backend.rows.set(row.user_id + ":" + row.id, structuredClone(row));
        if (backend.pauseWrite) {
          const pause = backend.pauseWrite;
          backend.pauseWrite = null;
          backend.writeStarted?.();
          await pause;
        }
        return route.fulfill({ status: 201, body: "", headers });
      }
      if (request.method() === "DELETE") {
        // Accepts id=eq.<id> and the batched id=in.(<id>,<id>).
        const filter = url.searchParams.get("id") || "";
        const ids = filter.startsWith("in.(")
          ? filter.slice(4, -1).split(",")
          : [filter.replace("eq.", "")];
        for (const id of ids) backend.rows.delete(owner + ":" + id);
        return route.fulfill({ status: 204, headers });
      }
      return respond(
        [...backend.rows.values()].filter((row) => row.user_id === owner),
      );
    }
    return respond({ message: "Unexpected mock endpoint" }, 404);
  });
  return backend;
}

async function configure(page) {
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Project URL" })
    .fill("https://ember-test.supabase.co");
  await page
    .getByLabel("Publishable key / public anon key")
    .fill("sb_publishable_example");
  await page.getByRole("button", { name: "Save connection" }).click();
  await expect(page.locator("#auth-form")).toBeVisible();
}

async function signIn(page, email = "alice@example.com") {
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page
    .locator("#auth-form")
    .getByRole("button", { name: "Sign in", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: /Make every/ })).toBeVisible();
}

async function logWorkout(page, name) {
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await page.getByRole("button", { name: "Create a custom workout" }).click();
  await page
    .getByRole("textbox", { name: "Workout name", exact: true })
    .fill(name);
  await page.getByRole("textbox", { name: "Exercise 1 name" }).fill("Row");
  await page
    .locator('[data-exercise="0"][data-set="0"][data-field="weight"]')
    .fill("14.9");
  await page
    .locator('[data-exercise="0"][data-set="0"][data-field="reps"]')
    .fill("12");
  await page.getByRole("button", { name: "Save workout", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Repeat workout" }),
  ).toBeVisible();
}

test("copies unsigned workouts into an account and separates accounts on sign-out", async ({
  page,
}) => {
  const backend = await mockSupabase(page);
  await page.goto("/");
  await logWorkout(page, "Device session");
  await configure(page);
  await signIn(page);
  await expect(
    page.getByRole("button", { name: /Device session/ }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: /Copy device workouts/ }).click();
  await page
    .getByRole("button", { name: "Copy workouts", exact: true })
    .click();
  await expect.poll(() => backend.rows.size).toBe(1);
  expect([...backend.rows.values()][0].user_id).toBe(
    users["alice@example.com"].id,
  );
  await expect(page.locator("#connection-label")).toHaveText("Cloud connected");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /Device session/ }),
  ).toBeVisible();
  await signIn(page, "bob@example.com");
  await expect(
    page.getByRole("button", { name: /Device session/ }),
  ).toHaveCount(0);
  await logWorkout(page, "Bob session");
  await expect.poll(() => backend.rows.size).toBe(2);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await signIn(page);
  await expect(
    page.getByRole("button", { name: /Device session/ }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /Bob session/ })).toHaveCount(
    0,
  );
});
test("keeps offline and failed-sync entries and retries successfully", async ({
  page,
  context,
}) => {
  const backend = await mockSupabase(page);
  await page.goto("/");
  await configure(page);
  await signIn(page);
  await expect(page.locator("#connection-label")).toHaveText("Cloud connected");
  await context.setOffline(true);
  await logWorkout(page, "Offline account session");
  expect(backend.rows.size).toBe(0);
  await expect(page.locator("#connection-label")).toHaveText("Offline");
  backend.fail = true;
  await context.setOffline(false);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.locator("#cloud-status")).toContainText(
    "supabase/schema.sql",
  );
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /Offline account session/ }),
  ).toBeVisible();
  backend.fail = false;
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Sync now" }).click();
  await expect.poll(() => backend.rows.size).toBe(1);
  await expect(page.locator("#connection-label")).toHaveText("Cloud connected");
  await page.reload();
  await expect(
    page.getByRole("button", { name: /Offline account session/ }),
  ).toBeVisible();
});
test("a local edit during an in-flight sync remains queued and reaches the server", async ({
  page,
}) => {
  const backend = await mockSupabase(page);
  await page.goto("/");
  await configure(page);
  await signIn(page);
  await expect(page.locator("#connection-label")).toHaveText("Cloud connected");
  let release;
  backend.pauseWrite = new Promise((resolve) => {
    release = resolve;
  });
  const writeStarted = new Promise((resolve) => {
    backend.writeStarted = resolve;
  });
  await logWorkout(page, "Race test");
  await writeStarted;
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page
    .locator('[data-exercise="0"][data-set="0"][data-field="reps"]')
    .fill("13");
  await page.getByRole("button", { name: "Save workout", exact: true }).click();
  await expect(page.getByText("13 reps", { exact: true })).toBeVisible();
  release();
  await expect
    .poll(() => [...backend.rows.values()][0]?.exercises[0].sets[0].reps)
    .toBe(13);
  await expect(page.locator("#connection-label")).toHaveText("Cloud connected");
});
test("offline deletions survive reload and reach the cloud after a failed sync", async ({
  page,
  context,
}) => {
  const backend = await mockSupabase(page);
  await page.goto("/");
  await configure(page);
  await signIn(page);
  await logWorkout(page, "Delete offline");
  await expect.poll(() => backend.rows.size).toBe(1);
  await expect(page.locator("#connection-label")).toHaveText("Cloud connected");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Delete workout" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  // The history view only renders once the deletion is stored; .workout-row alone
  // also matches the detail page that is still shown before that.
  await expect(page.getByText("Workout deleted.")).toBeVisible();
  await expect(page.locator(".workout-row")).toHaveCount(0);
  expect(backend.rows.size).toBe(1);

  // Reload online with a failing backend to prove the queued deletion is durable.
  backend.fail = true;
  await context.setOffline(false);
  await page.reload();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.locator("#cloud-status")).toContainText(
    "supabase/schema.sql",
  );
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(page.locator(".workout-row")).toHaveCount(0);
  expect(backend.rows.size).toBe(1);

  backend.fail = false;
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Sync now" }).click();
  await expect.poll(() => backend.rows.size).toBe(0);
  await expect(page.locator("#connection-label")).toHaveText("Cloud connected");
  await page.reload();
  await expect(page.getByRole("heading", { name: /Make every/ })).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Delete offline/ }),
  ).toHaveCount(0);
});

test("account creation explains email confirmation", async ({ page }) => {
  await mockSupabase(page);
  await page.goto("/");
  await configure(page);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .first()
    .click();
  await page
    .getByRole("textbox", { name: "Email", exact: true })
    .fill("alice@example.com");
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page
    .locator("#auth-form")
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.locator("#auth-message")).toContainText("Check your email");
});

test("the connection form folds away once saved and disappears while signed in", async ({
  page,
}) => {
  await mockSupabase(page);
  await page.goto("/");
  await configure(page);
  const connection = page.locator(".connection-settings");
  await expect(connection.locator("summary")).toHaveText("Change connection");
  await expect(page.getByRole("textbox", { name: "Project URL" })).toBeHidden();
  await signIn(page);
  await expect(page.locator("#connection-label")).toHaveText("Cloud connected");
  await expect(connection).toHaveCount(0);
});
test("an imported backup syncs in one batched request", async ({ page }) => {
  const backend = await mockSupabase(page);
  await page.goto("/");
  await configure(page);
  await signIn(page);
  await expect(page.locator("#connection-label")).toHaveText("Cloud connected");
  const workouts = ["2024-01-01", "2024-01-03", "2024-01-05"].map(
    (date, index) => {
      const draft = { ...newWorkout(null), workout_date: date };
      draft.name = `Imported ${index + 1}`;
      draft.exercises[0].name = "Row";
      Object.assign(draft.exercises[0].sets[0], { reps: 10, weight: 20 });
      return prepareWorkout(draft);
    },
  );
  backend.requests.length = 0;
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.locator("#import-file").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({ format: "ember-workouts", version: 1, workouts }),
    ),
  });
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await expect.poll(() => backend.rows.size).toBe(3);
  await expect(page.locator("#connection-label")).toHaveText("Cloud connected");
  expect(backend.requests.filter((method) => method === "POST")).toHaveLength(
    1,
  );
});
