import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
test("composites independently, changes tiles and grout, compares, exports and shares", async ({
  page,
}) => {
  page.on("pageerror", (e) => console.error(e.message));
  await page.goto("/");
  const canvas = page.locator(".viewport canvas[data-engine]");
  await expect(canvas).toHaveAttribute("width", "1280", { timeout: 30000 });
  await page.screenshot({ path: "test-results/desktop.png" });
  const before = await canvas.screenshot();
  await page.getByText("Nero Marquina", { exact: true }).first().click();
  await expect(page.locator("footer")).toContainText("Nero Marquina");
  await expect
    .poll(async () => Buffer.compare(before, await canvas.screenshot()))
    .not.toBe(0);
  await page.getByTitle("Undo").click();
  await expect(page.locator("footer")).toContainText("Travertino Sand");
  await page.getByTitle("Redo").click();
  await page.getByTitle("Layout", { exact: true }).click();
  await page.getByText("Brick 50%").click();
  await page.getByTitle("Settings", { exact: true }).click();
  await page.getByLabel(/Grout width/).fill("10");
  await page.getByTitle("Settings", { exact: true }).click();
  await page.getByLabel("Select Back Wall").click();
  await page.getByText("Calacatta White", { exact: true }).first().click();
  await page.getByLabel("Select Floor").click();
  await expect(page.locator("footer")).toContainText("Nero Marquina");
  await page.getByTitle("Compare").click();
  await page.getByLabel("Before and after").fill("28");
  await page.getByText("Side by side").click();
  await expect(page.locator(".viewport")).toHaveCount(2);
  await page.getByText("Done").click();
  await page.getByTitle("Download").click();
  const downloaded = page.waitForEvent("download");
  await page.getByText("PNG", { exact: true }).click();
  const image = sharp(await (await downloaded).path());
  expect((await image.metadata()).width).toBe(1536);
  const pixels = await image.removeAlpha().raw().toBuffer();
  const original = await sharp("public/rooms/loft.webp")
    .removeAlpha()
    .raw()
    .toBuffer();
  for (const [x, y, changed] of [
    [768, 580, 0],
    [470, 493, 0],
    [115, 420, 0],
    [820, 240, 0],
    [720, 900, 1],
    [420, 250, 1],
  ]) {
    let total = 0;
    for (let row = y - 5; row < y + 5; row++) {
      const start = (row * 1536 + x - 5) * 3;
      for (let i = start; i < start + 30; i++)
        total += Math.abs(pixels[i] - original[i]);
    }
    const mean = total / 300;
    if (changed) expect(mean, "surface " + x + "," + y).toBeGreaterThan(10);
    else expect(mean, "occluder " + x + "," + y).toBeLessThan(3);
  }
  await page.getByTitle("Share", { exact: true }).click();
  await page.getByText("Create share link").click();
  await expect(page.locator(".modal input")).toHaveValue(/share=/, {
    timeout: 30000,
  });
  const link = await page.locator(".modal input").inputValue();
  await page.goto(link);
  await expect(page.locator("footer")).toContainText("Nero Marquina");
});
test("mobile controls, search and switching rooms", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/visualizer?product=FM-1003");
  await expect(page.locator("footer")).toContainText("Urban Ash");
  await expect(page.locator(".notice")).toHaveCount(0, { timeout: 30000 });
  await page.screenshot({ path: "test-results/mobile.png" });
  await page.getByLabel("Toggle drawer").click();
  await page.getByPlaceholder("Search materials or SKU").fill("Nero");
  await page.getByText("Nero Marquina", { exact: true }).click();
  await page.getByTitle("Change room").click();
  await page.getByPlaceholder("Search rooms").fill("Suite");
  await page.getByText("Linen Suite").click();
  await expect(page.locator("footer")).toContainText("Original surface");
});
test("rejects anonymous management and handles photo upload", async ({
  page,
  request,
}) => {
  expect((await request.post("/api/product", { data: {} })).status()).toBe(401);
  await page.goto("/");
  await page.getByTitle("Upload room").click();
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles("public/rooms/loft.webp");
  await expect(page.getByText("Use surfaces")).toBeVisible({ timeout: 100000 });
  if (await page.getByText(/Analysis unavailable/).count()) {
    const c = page.locator(".edit-stage canvas");
    for (const [x, y] of [
      [50, 200],
      [300, 200],
      [320, 290],
      [30, 290],
    ])
      await c.click({ position: { x, y } });
  }
  await page.getByText("Use surfaces").click();
  await expect(page.locator("footer")).toContainText("Original surface");
});
test("admin can create and remove a draft product and scene", async ({
  page,
}) => {
  test.skip(process.env.TEST_ADMIN !== "1", "Requires isolated seed database");
  test.setTimeout(270000);
  const env = parseEnv(readFileSync(".env", "utf8"));
  await page.goto("/admin");
  await page.getByLabel("Email").fill(env.ADMIN_EMAIL!);
  await page.getByLabel("Password").fill(env.ADMIN_PASSWORD!);
  await page.getByText("Sign in").click();
  await expect(async () => {
    await page
      .getByRole("button", { name: "Products", exact: true })
      .click({ timeout: 3000 });
    await expect(page.getByTitle("Duplicate").first()).toBeVisible({
      timeout: 2500,
    });
  }).toPass({ timeout: 60000 });
  await page.getByTitle("Duplicate").first().click();
  const sku = "CHECK-" + Date.now();
  await page.getByLabel("sku", { exact: true }).fill(sku);
  await page.getByText("Save product").click();
  const record = page.locator(".record").filter({ hasText: sku });
  await expect(record).toHaveCount(1, { timeout: 20000 });
  page.on("dialog", (d) => d.accept());
  async function deleteDraft() {
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().endsWith("/delete") && r.request().method() === "POST",
      ),
      record.getByTitle("Delete").click(),
    ]);
    expect(response.ok()).toBeTruthy();
    await expect(record).toHaveCount(0, { timeout: 30000 });
  }
  await deleteDraft();
  await page.getByRole("button", { name: "Room scenes", exact: true }).click();
  await page.getByText("Add scene").click();
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles("public/rooms/loft.webp");
  await expect(page.getByLabel("Room name")).toBeVisible({ timeout: 120000 });
  await page.getByLabel("Room name").fill(sku);
  if (
    await page
      .getByRole("button", { name: "Preview", exact: true })
      .isDisabled()
  ) {
    const canvas = page.locator(".edit-stage canvas").first();
    await expect(canvas).toBeVisible();
    const box = (await canvas.boundingBox())!;
    for (const [u, v] of [
      [0.25, 0.65],
      [0.75, 0.65],
      [0.92, 0.92],
      [0.08, 0.92],
    ]) {
      await canvas.click({ position: { x: box.width * u, y: box.height * v } });
    }
  }
  await page.getByText("Save scene").click();
  await expect(record).toHaveCount(1, { timeout: 20000 });
  await deleteDraft();
});
