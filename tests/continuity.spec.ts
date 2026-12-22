import { test, expect } from "@playwright/test";
test("2D entry and admin logins stay independent of 3D", async ({ page }) => {
  const glbs: string[] = [];
  page.on("request", (r) => {
    if (/\.glb/.test(r.url())) glbs.push(r.url());
  });
  await page.goto("/visualizer?room=scene-8&product=FM-1007");
  await expect(page.locator("canvas[data-engine]")).toHaveAttribute(
    "width",
    "1280",
    { timeout: 60000 },
  );
  await expect(page.locator("footer")).toContainText("Verde Alpi");
  await page.getByText("Nordic Oak", { exact: true }).first().click();
  await expect(page.locator("footer")).toContainText("Nordic Oak");
  await page.getByTitle("Undo").click();
  await expect(page.locator("footer")).toContainText("Verde Alpi");
  for (const path of ["/admin", "/super-admin", "/login"]) {
    await page.goto(path);
    await expect(page.getByLabel("Email")).toBeVisible();
  }
  expect(glbs).toEqual([]);
});
