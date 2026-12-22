import { test, expect } from "@playwright/test";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import sharp from "sharp";
for (const [room, sku] of [
  ["living-room", "FM-1001"],
  ["scene-5", "FM-1005"],
  ["scene-8", "FM-1007"],
]) {
  test("original floor pixel regression " + room, async ({ page }) => {
    await page.goto("/visualizer?room=" + room + "&product=" + sku);
    const layer = page.locator(".viewport canvas[data-engine]");
    await expect(layer).toHaveAttribute("width", "1280", { timeout: 30000 });
    await expect(page.locator(".viewport .notice")).toHaveCount(0);
    const png = await layer.evaluate((e) =>
      (e as HTMLCanvasElement).toDataURL(),
    );
    const buf = await sharp(Buffer.from(png.split(",")[1], "base64"))
      .resize(64, 42)
      .ensureAlpha()
      .raw()
      .toBuffer();
    const path = "tests/" + room + ".rgba";
    if (process.env.RECORD_BASELINE === "1" && !existsSync(path))
      writeFileSync(path, buf);
    const ref = readFileSync(path);
    expect(buf.length).toBe(ref.length);
    const error =
      buf.reduce((a, b, i) => a + Math.abs(b - ref[i]), 0) / buf.length;
    console.log(room, "mean channel error", error);
    expect(error).toBeLessThan(1);
  });
}
