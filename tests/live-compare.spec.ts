import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

async function enter(page: Page) {
  await page.goto("/v/forma/3d/cove");
  await page.locator("canvas[data-ready=true]").waitFor({ timeout: 90000 });
  await page.getByTitle("Compare looks").click();
  await expect(page.locator(".liveRail")).toHaveAttribute("data-editing", "B");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
test("Both halves render on the live canvas, move together, copy, swap and keep independently", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page);
  const viewport = page.locator(".aview");
  const divider = page.getByRole("slider", { name: "Comparison divider" });
  const rect = (await viewport.boundingBox())!;
  const shot = async () => {
    const pixels = await viewport.screenshot();
    (await import("node:fs")).writeFileSync(info.outputPath("last-frame.png"),pixels);
    return Promise.all(
      [0.35, 0.62].map((x) =>
        sharp(pixels)
          .extract({
            left: Math.round(rect.width * x),
            top: Math.round(rect.height * 0.63),
            width: 24,
            height: 24,
          })
          .resize(1, 1)
          .removeAlpha()
          .raw()
          .toBuffer()
          .then((b) => (b[1] - b[0] > 14 ? "teal" : "other")),
      ),
    );
  };
  await expect.poll(shot, { timeout: 24000 }).toEqual(["teal", "teal"]);
  await page.getByTitle("FM-L09", { exact: true }).click();
  await expect.poll(shot, { timeout: 18000 }).toEqual(["teal", "other"]);
  await page.screenshot({ path: info.outputPath("comparison.png") });
  await page.mouse.move(rect.x + rect.width * 0.5, rect.y + rect.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(
    rect.x + rect.width * 0.77,
    rect.y + rect.height * 0.5,
    { steps: 6 },
  );
  await page.mouse.up();
  await expect(divider).toHaveAttribute("aria-valuenow", "77");
  await expect.poll(shot).toEqual(["teal", "teal"]);
  await divider.press("Enter");
  await expect.poll(shot).toEqual(["teal", "other"]);
  const action = (name: string) =>
    page.locator(".liveControls").getByText(name, { exact: true }).click();
  await action("Swap");
  await expect.poll(shot).toEqual(["other", "teal"]);
  await action("Copy A to B");
  await expect.poll(shot).toEqual(["other", "other"]);
  await page.locator(".liveTabs").getByLabel("Edit Look A").click();
  await page.getByTitle("FM-L01", { exact: true }).click();
  await expect.poll(shot).toEqual(["teal", "other"]);
  await page.getByTitle("Zoom in", { exact: true }).click();
  await expect.poll(shot).toEqual(["teal", "other"]);
  await action("Keep B");
  await expect(divider).toHaveCount(0);
  await expect(page.getByTitle("FM-L09", { exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByTitle("Compare looks").click();
  await page.getByTitle("FM-L01", { exact: true }).click();
  await action("Keep A");
  await expect(page.getByTitle("FM-L09", { exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(errors).toEqual([]);
});
test("Mobile live comparison leaves both material controls and the camera reachable", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  await page.locator(".atelier nav").getByText("Materials").click();
  await page.locator(".liveCatalog").getByLabel("Edit Look A").click();
  await page.getByTitle("FM-L04", { exact: true }).click();
  await expect(page.locator(".liveRail")).toHaveAttribute("data-editing", "A");
  await page.screenshot({ path: info.outputPath("phone.png") });
  await page.getByTitle("Zoom in", { exact: true }).click();
  await page.getByText("Keep A", { exact: true }).click();
  await expect(page.locator(".liveRail")).toHaveCount(0);
  await page.locator(".atelier nav").getByText("Materials").click();
  await expect(page.getByTitle("FM-L04", { exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("Live split is visible in PNG, saved projects and revocable shares", async ({
  page,
}) => {
  test.skip(process.env.TEST_WORKSPACES !== "1");
  expect(new URL(process.env.DATABASE_URL!).pathname).toMatch(/verify|test/);
  await enter(page);
  const divider = page.getByRole("slider", { name: "Comparison divider" });
  await divider.press("ArrowRight");
  await page.getByTitle("FM-L09", { exact: true }).click();
  const dialog = page.getByRole("dialog"),
    close = () => dialog.getByTitle("Close").click();
  await page.getByTitle("Export", { exact: true }).click();
  const dl = page.waitForEvent("download");
  await dialog.getByText("PNG", { exact: true }).click();
  const image = sharp(await (await dl).path());
  const { width, height } = await image.metadata();
  for (const x of [0.35, 0.62]) {
    const sample = await image
      .clone()
      .extract({
        left: Math.round(width! * x),
        top: Math.round(height! * 0.63),
        width: 20,
        height: 20,
      })
      .resize(1, 1)
      .raw()
      .toBuffer();
    expect(sample[1] - sample[0] > 14).toBe(x < 0.52);
  }
  await close();
  await page.getByTitle("Save project").click();
  await dialog.getByText("Save a copy").click();
  await expect(dialog.getByText("Saved on this device")).toBeVisible({
    timeout: 20000,
  });
  await close();
  await page.getByText("Keep A", { exact: true }).click();
  await page.getByTitle("Save project").click();
  await dialog.locator(".arow button:has(img)").first().click();
  await expect(divider).toHaveAttribute("aria-valuenow", "52");
  await page.getByTitle("Share design").click();
  await dialog.getByText("Create link").click();
  const url = await dialog
    .getByLabel("Project link")
    .inputValue({ timeout: 30000 });
  const other = await page.context().newPage();
  try {
    await other.goto(url);
    await expect(
      other.getByRole("slider", { name: "Comparison divider" }),
    ).toHaveAttribute("aria-valuenow", "52", { timeout: 45000 });
    await expect(other.getByTitle("FM-L09", { exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  } finally {
    await other.close();
    await dialog.getByText("Revoke link").click();
    await expect(dialog.getByText("Link revoked")).toBeVisible();
  }
});
