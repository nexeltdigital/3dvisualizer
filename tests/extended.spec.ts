import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { patterns } from "../lib/types";
import { createHash } from "node:crypto";

test("all nine layouts render distinct floor pixels and HD JPG exports", async ({
  page,
}) => {
  await page.goto("/visualizer?product=FM-1005");
  const canvas = page.locator(".viewport canvas[data-engine]");
  await expect(canvas).toHaveAttribute("width", "1280", { timeout: 30000 });
  await page.getByTitle("Layout", { exact: true }).click();
  const seen = new Set<string>();
  for (const pattern of patterns) {
    const button = page.getByRole("button", { name: pattern, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    const state = await canvas.evaluate(async (el) => {
      await new Promise<void>((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      );
      return (el as HTMLCanvasElement).toDataURL("image/png");
    });
    const hash = createHash("sha256").update(state).digest("hex");
    expect(seen.has(hash), pattern).toBe(false);
    seen.add(hash);
  }
  await page.getByTitle("Download").click();
  await page.getByLabel("Image size").selectOption("1");
  const output = page.waitForEvent("download");
  await page.getByText("JPEG", { exact: true }).click();
  const meta = await sharp(await (await output).path()).metadata();
  expect([meta.width, meta.height, meta.format]).toEqual([1920, 1080, "jpeg"]);
});

test("manual corrections work with analysis unavailable", async ({ page }) => {
  const raw = await sharp("public/rooms/loft-small.webp").toBuffer();
  await page.route("**/api/analyze", (route) =>
    route.fulfill({
      json: {
        image: "data:image/webp;base64," + raw.toString("base64"),
        surfaces: [],
        warning: "Analysis unavailable. Trace the surface manually.",
      },
    }),
  );
  await page.goto("/");
  await page.getByTitle("Upload room").click();
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles("public/rooms/loft-small.webp");
  const c = page.locator(".edit-stage canvas");
  await expect(c).toHaveAttribute("width", "480");
  const bounds = (await c.boundingBox())!;
  for (const [u, v] of [
    [0.25, 0.65],
    [0.75, 0.65],
    [0.8, 0.95],
    [0.2, 0.95],
  ]) {
    await c.click({ position: { x: u * bounds.width, y: v * bounds.height } });
  }
  await page.getByRole("button", { name: "Brush", exact: true }).click();
  await c.click({
    position: { x: 0.08 * bounds.width, y: 0.76 * bounds.height },
  });
  await page.getByTitle("Undo edit").click();
  await page.getByTitle("Redo edit").click();
  await page.getByText("Use surfaces").click();
  await page.getByText("Nero Marquina", { exact: true }).first().click();
  await expect
    .poll(async () =>
      page.locator(".viewport canvas[data-engine]").evaluate((el) => {
        const c = el as HTMLCanvasElement;
        const gl = c.getContext("webgl2")!;
        const px = new Uint8Array(4);
        gl.readPixels(
          Math.floor(0.08 * c.width),
          Math.floor(0.24 * c.height),
          1,
          1,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          px,
        );
        return px[3];
      }),
    )
    .toBe(255);
});

test("360 viewer accepts a synthetic 2:1 calibration panorama and edits the ground", async ({
  page,
}) => {
  // Longitude stripes and a grey lower hemisphere make a simple full-sphere test pattern.
  const w = 1024,
    h = 512,
    buf = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      buf[i] =
        y < h / 2
          ? 128 + Math.round(64 * Math.cos((x * 8 * Math.PI) / w))
          : 165;
      buf[i + 1] = y < h / 2 ? 135 : 165;
      buf[i + 2] = y < h / 2 ? 200 : 165;
    }
  const pano = await sharp(buf, { raw: { width: w, height: h, channels: 3 } })
    .png()
    .toBuffer();
  const graphicsErrors: string[] = [];
  page.on("console", (m) => {
    if (m.text().includes("GL_INVALID")) graphicsErrors.push(m.text());
  });
  page.on("pageerror", (e) => graphicsErrors.push(e.message));
  await page.goto("/panorama");
  const input = page.locator("input[type=file]");
  await input.setInputFiles("public/rooms/loft.webp");
  await expect(page.getByText(/Expected a full/)).toBeVisible();
  await input.setInputFiles({
    name: "calibration.png",
    mimeType: "image/png",
    buffer: pano,
  });
  await page.getByText("Edit surfaces", { exact: true }).click();
  const c = page.locator(".edit-stage canvas");
  await expect(c).toHaveAttribute("width", "1024");
  const box = (await c.boundingBox())!;
  for (const [x, y] of [
    [1, 0.51],
    [box.width - 1, 0.51],
    [box.width - 1, 0.99],
    [1, 0.99],
  ]) {
    await c.click({ position: { x, y: y * box.height } });
  }
  await page.getByText("Use surfaces").click();
  const view = page.locator(".scene>canvas");
  const before = await view.screenshot();
  await page.locator("select").last().selectOption("FM-1004");
  await expect
    .poll(async () => Buffer.compare(before, await view.screenshot()))
    .not.toBe(0);
  const after = await view.screenshot();
  await page.getByTitle("Zoom in").click();
  await expect
    .poll(async () => Buffer.compare(after, await view.screenshot()))
    .not.toBe(0);
  expect(graphicsErrors).toEqual([]);
});

test("room embed and API boundaries", async ({ request }) => {
  const embed = await request.get("/embed/visualizer");
  expect(embed.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'self'",
  );
  const denied = await request.post("/api/share", {
    headers: { origin: "https://outside.example" },
    data: {},
  });
  expect(denied.status()).toBe(403);
  const invalid = await request.post("/api/analyze", {
    multipart: {
      file: {
        name: "fake.webp",
        mimeType: "image/webp",
        buffer: Buffer.from("not a photo"),
      },
    },
  });
  expect(invalid.status()).toBe(400);
});
test("direct photo selection, all walls, favorite persistence and filtering", async ({
  page,
}) => {
  await page.goto("/");
  const c = page.locator(".viewport canvas[data-engine]");
  await expect(c).toHaveAttribute("width", "1280", { timeout: 30000 });
  const box = (await c.boundingBox())!;
  await page.mouse.click(box.x + 0.275 * box.width, box.y + 0.19 * box.height);
  await expect(page.locator(".surface").first()).toContainText("Back Wall");
  await page.getByText("Calacatta White", { exact: true }).first().click();
  await page.getByTitle("Settings", { exact: true }).click();
  await page.getByText("Apply to all walls").click();
  await page.getByLabel("Select Left Wall").click();
  await expect(page.locator("footer")).toContainText("Calacatta White");
  await page.getByLabel("Favorite Calacatta White").click();
  await page.reload();
  await page.getByTitle("Favorites").click();
  await expect(page.locator(".swatch")).toHaveCount(1);
  await page.getByText("Show all", { exact: true }).click();
  await page.getByText("Filters", { exact: true }).click();
  await page.locator(".filters select").first().selectOption("Marble");
  await expect(page.locator(".swatch")).toHaveCount(3);
});
