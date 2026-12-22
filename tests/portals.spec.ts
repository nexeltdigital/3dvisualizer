import { test, expect } from "@playwright/test";
import { parseEnv } from "node:util";
import { readFileSync } from "node:fs";

test.skip(
  process.env.TEST_WORKSPACES !== "1",
  "Use a disposable workspace database",
);
for (const [mode, url, selector] of [
  ["user", "/login", ".gallery"],
  ["company", "/company/login", ".catalogStats"],
  ["platform", "/super-admin/login", ".platform .metrics"],
]) {
  test(mode + " sign in and responsive dashboard", async ({ page }, info) => {
    expect(new URL(process.env.DATABASE_URL!).pathname).toMatch(/verify|test/);
    const env = parseEnv(readFileSync(".env", "utf8"));
    async function capture(tag: string) {
      for (const width of [1440, 390]) {
        await page.setViewportSize({
          width,
          height: width === 390 ? 844 : 900,
        });
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({
          path: info.outputPath(mode + "-" + tag + "-" + width + ".png"),
        });
        expect
          .soft(await page.evaluate(() => document.documentElement.scrollWidth))
          .toBeLessThanOrEqual(width);
      }
      await page.setViewportSize({ width: 1440, height: 900 });
    }
    await page.goto(url);
    await expect(page.getByLabel("Email")).toBeVisible();
    await capture("login");
    await page.getByLabel("Email").fill(env.ADMIN_EMAIL!);
    await page.getByLabel("Password").fill(env.ADMIN_PASSWORD!);
    await page.getByText("Sign in", { exact: true }).click();
    await expect(page.locator(selector)).toBeVisible({ timeout: 35000 });
    await page.waitForLoadState("load");
    await capture("dashboard");
    if (mode === "user") {
      await page.getByRole("button", { name: "Next room" }).click();
      await page
        .getByRole("button", { name: "Materials", exact: true })
        .click();
      await page.getByRole("button", { name: "Favorite Nordic Oak" }).click();
      await page
        .getByRole("button", { name: "Favorites", exact: true })
        .click();
      await expect(page.locator(".galleryTiles a")).toHaveCount(1);
      await page.getByRole("link", { name: /Nordic Oak/ }).click();
      await expect(page.locator("footer")).toContainText("Nordic Oak", {
        timeout: 20000,
      });
    } else if (mode === "company") {
      await page.getByRole("button", { name: "View all products" }).click();
      await expect(page.locator(".record").first()).toBeVisible();
      await capture("products");
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole("button", { name: "Workspace actions" }).click();
      await expect(
        page.getByRole("button", { name: "Password" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Workspace menu" }).click();
      await page
        .getByRole("button", { name: "Room scenes", exact: true })
        .click();
      await expect(
        page.getByRole("heading", { name: "Room scenes" }),
      ).toBeVisible();
      await expect(page.locator("#workspace-pages")).toBeHidden();
    } else {
      await page.getByRole("button", { name: "Create company" }).click();
      await expect(page.getByLabel("Company name")).toBeVisible();
      await capture("dialog");
    }
  });
}
