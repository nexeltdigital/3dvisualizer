import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const button = (page: Page, name: RegExp) => page.getByRole("button", { name });
async function design(page: Page) {
  await page.getByTitle("Export", { exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByText("JSON", { exact: true }).click();
  const saved = JSON.parse(readFileSync(await (await pending).path(), "utf8"));
  await page.getByTitle("Close", { exact: true }).click();
  return saved.looks[saved.active] as Record<string, { sku: string }>;
}

test("Cove has a scoped laminate catalogue and edits all, grouped or individual doors", async ({
  page,
}) => {
  await page.goto("/v/forma/3d/cove");
  const canvas = page.locator("canvas[data-ready=true]");
  await canvas.waitFor();
  await expect(page.locator(".atarget")).toContainText("Lower doors · 6");
  await expect(page.locator(".atiles button")).toHaveCount(22);
  await button(page, /Full catalogue/).click();
  await expect(page.locator(".atiles button")).toHaveCount(41);
  await button(page, /Compatible/).click();
  await button(page, /Cut timber/).click();
  await expect(page.locator(".atiles button")).toHaveCount(5);
  await button(page, /All doors · 14/).click();
  await page.getByTitle("FM-L04", { exact: true }).click();
  const first = await design(page);
  expect(Object.keys(first)).toHaveLength(14);
  expect(Object.values(first).every((v) => v.sku === "FM-L04")).toBeTruthy();
  await button(page, /Upper doors/).click();
  await page.getByTitle("FM-L02", { exact: true }).click();
  const second = await design(page);
  expect(Object.values(second).filter((x) => x.sku === "FM-L02")).toHaveLength(
    6,
  );
  await button(page, /Single door/).click();
  await page.getByLabel("Editable surface").selectOption("upper_3");
  await page.getByTitle("FM-L07", { exact: true }).click();
  const third = await design(page);
  expect(third).toEqual({
    ...second,
    upper_3: { ...second.upper_3, sku: "FM-L07", finish: "Matte" },
  });
  await page.getByTitle("Undo", { exact: true }).click();
  expect(await design(page)).toEqual(second);
  await button(page, /By group/).click();
  const rect = (await canvas.boundingBox())!;
  await canvas.click({
    position: { x: rect.width * 0.55, y: rect.height * 0.63 },
  });
  await expect(page.locator(".atarget")).toContainText("Lower doors · 6");
  await page.getByLabel("Editable surface").selectOption("floor_main");
  await expect(page.locator(".atiles button")).not.toHaveCount(0);
  await expect(page.getByTitle("FM-L04", { exact: true })).toHaveCount(0);
});
for (const width of [1440, 390]) {
  test("Direct 2D and 3D switch at " + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto("/visualizer");
    const go3 = page.getByRole("link", { name: "3D Visualizer", exact: true });
    await expect(go3).toBeInViewport();
    await expect(page.locator(".top select")).toHaveCount(0);
    await page.locator("canvas[data-engine]").waitFor();
    await page.screenshot({ path: info.outputPath("2d.png") });
    await go3.click();
    await expect(page).toHaveURL(/\/v\/forma\/3d$/);
    const go2 = page.getByRole("link", { name: "2D Visualizer", exact: true });
    await expect(go2).toBeInViewport();
    await page.locator("canvas[data-ready=true]").waitFor();
    await go2.click();
    await expect(page).toHaveURL(/\/visualizer$/);
    await expect(go3).toBeVisible();
  });
}
test("Cove touch layout can finish all doors from the materials drawer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/v/forma/3d/cove");
  await page.locator("canvas[data-ready=true]").waitFor();
  await page.locator(".atelier nav").getByText("Surface").click();
  await button(page, /All doors · 14/).click();
  await expect(page.locator(".acatalog")).toBeVisible();
  await page.getByTitle("FM-L08", { exact: true }).click();
  await expect(
    page.getByLabel("Editable surface").locator("option:checked"),
  ).toHaveText("All doors · 14");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
