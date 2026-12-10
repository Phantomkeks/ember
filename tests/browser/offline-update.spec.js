import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";

test("an interrupted worker update keeps a complete offline app", async ({
  browser,
}) => {
  const root = resolve("dist");
  const original = await readFile(resolve(root, "index.html"), "utf8");
  const script = original.split('src="./assets/')[1].split('"')[0];
  let updating = false;
  const types = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".webmanifest": "application/manifest+json",
  };
  const server = createServer(async (request, response) => {
    const path = new URL(request.url, "http://localhost").pathname;
    if (updating && path === "/sw.js") {
      response.writeHead(503);
      response.end("Update interrupted");
      return;
    }
    let relative = path === "/" ? "index.html" : path.slice(1);
    if (relative === "assets/new-build.js") relative = "assets/" + script;
    const file = resolve(root, relative);
    if (!file.startsWith(root + sep)) {
      response.writeHead(403);
      response.end();
      return;
    }
    try {
      let contents = await readFile(file);
      if (relative === "index.html" && updating)
        contents = Buffer.from(
          original.replace("./assets/" + script, "./assets/new-build.js"),
        );
      response.writeHead(200, {
        "Content-Type": types[extname(file)] || "application/octet-stream",
        "Cache-Control": "no-store",
      });
      response.end(contents);
    } catch {
      response.writeHead(404);
      response.end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:" + server.address().port + "/");
    await expect(
      page.getByRole("heading", { name: /Make every/ }),
    ).toBeVisible();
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
    updating = true;
    await page.reload();
    await expect(
      page.getByRole("heading", { name: /Make every/ }),
    ).toBeVisible();
    await context.setOffline(true);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: /Make every/ }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Create a custom workout" }).click();
    await expect(page.getByLabel("Day", { exact: true })).toBeVisible();
  } finally {
    await context.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});
