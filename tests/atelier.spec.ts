import { expect, test, type Page } from "@playwright/test";
test.setTimeout(240000);
async function enter(page: Page, room = "kitchen") {
  page.on("pageerror", (e) => console.log(e.message.slice(0, 250)));
  const start = Date.now();
  await page.goto("/v/forma/3d/" + room, { timeout: 130000 });
  await expect(page.locator("canvas[data-ready=true]")).toBeVisible({
    timeout: 110000,
  });
  console.log("Ready ms", Date.now() - start);
}
test("kitchen loads geometry, selects a mesh, maps a finish and moves camera", async ({
  page,
}, info) => {
  await enter(page);
  const c = page.locator(".aview canvas");
  await page.waitForTimeout(1300);
  await page.screenshot({ path: info.outputPath("kitchen.png") });
  const field = page.getByLabel("Editable surface");
  await field.selectOption("floor_main");
  const a = await c.screenshot();
  await page.getByTitle("FM-1004", { exact: true }).click();
  await page.waitForTimeout(800);
  const b = await c.screenshot();
  expect(a.equals(b)).toBeFalsy();
  await page.getByLabel("Finish", { exact: true }).selectOption("Matte");
  await page.waitForTimeout(500);
  expect(b.equals(await c.screenshot())).toBeFalsy();
  const t = await c.boundingBox();
  if (!t) throw Error("Missing canvas");
  await c.click({ position: { x: t.width * 0.5, y: t.height * 0.43 } });
  console.log("Hit", await field.inputValue());
  await expect(field).not.toHaveValue("floor_main");
  await page.getByLabel("Camera", { exact: true }).selectOption("Front");
  await page.waitForTimeout(800);
  await page.screenshot({ path: info.outputPath("front.png") });
  const before = await c.screenshot();
  await page.getByTitle("Zoom in", { exact: true }).click();
  expect(before.equals(await c.screenshot())).toBeFalsy();
});

test("room library, looks, static, selection, links and export", async ({
  page,
}, info) => {
  for (const scene of ["living", "bedroom", "kitchen"])
    await enter(page, scene);
  await page.getByTitle("FM-1004", { exact: true }).click();
  await page.getByText("Add to selection", { exact: true }).click();
  const modal = page.getByRole("dialog"),
    close = () => modal.getByTitle("Close").click();
  await page.getByTitle("Rooms").click();
  await page.getByText("Manage saved looks", { exact: true }).click();
  await expect(modal.locator("figure img")).toHaveCount(2, { timeout: 35000 });
  await page.screenshot({ path: info.outputPath("compare.png") });
  await modal.getByText("Copy Look A to Look B").click();
  await modal.getByText("Edit Look B").click();
  await expect(page.getByTitle("FM-1004", { exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByTitle("FM-1001", { exact: true }).click();
  await page.getByTitle("Rooms").click();
  await page.getByText("Manage saved looks", { exact: true }).click();
  await modal.getByText("Swap looks").click();
  await modal.getByText("Keep Look B").click();
  await expect(page.getByTitle("FM-1004", { exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByTitle("Save project").click();
  await modal.getByText("Save a copy").click();
  await expect(modal.getByText("Saved on this device")).toBeVisible();
  await close();
  await page.getByTitle("Static render").click();
  await expect(modal.locator("img")).toHaveAttribute("src", /^data:image\/png/);
  await close();
  await page.getByTitle("Export", { exact: true }).click();
  for (const format of ["PDF", "JSON", "TXT", "PNG"]) {
    const pending = page.waitForEvent("download");
    await modal.getByText(format, { exact: true }).click();
    const data = (await import("node:fs")).readFileSync(
      await (await pending).path(),
    );
    expect(data.length).toBeGreaterThan(120);
    if (format === "PDF") expect(data.subarray(0, 4).toString()).toBe("%PDF");
    if (format === "JSON")
      expect(JSON.parse(data.toString()).selection).toContain("FM-1004");
  }
  await close();
  await page.getByTitle("Share design").click();
  await modal.getByText("Create link").click();
  const link = modal.getByLabel("Project link");
  await expect(link).toBeVisible({ timeout: 65000 });
  const url = await link.inputValue(),
    other = await page.context().newPage();
  await other.goto(url);
  await expect(other.getByTitle("FM-1004", { exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
    { timeout: 35000 },
  );
  await modal.getByText("Revoke link").click();
  await expect(modal.getByText("Link revoked")).toBeVisible();
  expect((await page.request.get(url)).status()).toBe(404);
});

test("patterns, lighting, estimates and four looks", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.text().includes("Shader Error")) errors.push(m.text().slice(-500));
  });
  await enter(page);
  await page.getByLabel("Editable surface").selectOption("floor_main");
  const c = page.locator(".aview canvas");
  await page.getByLabel("Layout", { exact: true }).selectOption("Brick 25%");
  await page.waitForTimeout(600);
  const brick = await c.screenshot();
  await page.getByLabel("Layout", { exact: true }).selectOption("Checkerboard");
  await page.waitForTimeout(650);
  expect(brick.equals(await c.screenshot())).toBeFalsy();
  expect(errors).toEqual([]);
  await page.getByText("Lighting studio", { exact: true }).click();
  await page.getByLabel("Lighting preset").selectOption("Evening");
  await page.getByText("Estimate quantities", { exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("29.00 m²");
  await page.getByTitle("Close", { exact: true }).click();
  await page.getByTitle("Rooms").click();
  await page.getByText("Manage saved looks", { exact: true }).click();
  await page.getByText("Duplicate look").click();
  await page.getByText("Duplicate look").click();
  await page.getByText("Refresh comparison").click();
  await expect(page.locator("figure img")).toHaveCount(4, { timeout: 45000 });
  await page.screenshot({ path: info.outputPath("looks.png") });
});

test("scoped editor, upload, draft, publish and platform oversight", async ({
  page,
  request,
}) => {
  test.skip(process.env.TEST_WORKSPACES !== "1");
  expect(new URL(process.env.DATABASE_URL!).pathname).toMatch(/verify|test/);
  const { readFileSync } = await import("node:fs"),
    { parseEnv } = await import("node:util"),
    env = parseEnv(readFileSync(".env", "utf8"));
  const url = "/api/atelier/forma/manage?edit=company&action=";
  expect((await request.post(url + "draft", { data: {} })).status()).toBe(401);
  await page.goto("/app/forma/3d-scenes");
  await page.getByLabel("Email").fill(env.ADMIN_EMAIL!);
  await page.getByLabel("Password").fill(env.ADMIN_PASSWORD!);
  await page.getByText("Sign in", { exact: true }).click();
  await expect(page.locator("canvas[data-ready=true]")).toBeVisible({
    timeout: 80000,
  });
  const slug = "review-" + Date.now();
  expect(
    (
      await page.request.post(url + "upload&slug=" + slug, {
        data: Buffer.from("not a model"),
      })
    ).ok(),
  ).toBeFalsy();
  const upload = await page.request.post(url + "upload&slug=" + slug, {
    data: readFileSync("assets/atelier/bedroom.glb"),
  });
  expect(upload.status(), await upload.text()).toBe(200);
  expect((await request.get("/v/forma/3d/" + slug)).status()).toBe(404);
  await page.goto("/app/forma/3d-scenes?room=" + slug);
  await expect(page.locator("canvas[data-ready=true]")).toBeVisible({
    timeout: 55000,
  });
  await page.getByLabel("Object name").fill("Main floor");
  await page.getByLabel("Application", { exact: true }).selectOption("Floor");
  const published = page.waitForResponse((r) =>
    r.url().includes("action=publish"),
  );
  await page.getByText("Publish scene", { exact: true }).click();
  expect((await published).ok()).toBeTruthy();
  const preview = await page.context().newPage();
  await preview.goto("/v/forma/3d/" + slug);
  await expect(
    preview.getByLabel("Editable surface").locator("option"),
  ).toHaveText(["Main floor"], { timeout: 60000 });
  await preview.close();
  await page.goto("/super-admin/3d-scenes?company=forma&room=" + slug);
  await expect(page.locator("canvas[data-ready=true]")).toBeVisible({
    timeout: 60000,
  });
  page.on("dialog", (d) => d.accept());
  const result = page.waitForResponse((r) => r.url().includes("action=delete"));
  await page.getByText("Delete scene", { exact: true }).click();
  expect((await result).ok()).toBeTruthy();
});

test("3D scene entitlement, project caps and cross-tenant link boundary", async ({
  request,
}) => {
  test.skip(process.env.TEST_WORKSPACES !== "1");
  expect(new URL(process.env.DATABASE_URL!).pathname).toMatch(/verify|test/);
  const { control, scoped } = await import("../lib/tenant");
  const slug = "guard-" + Date.now(),
    c = await control.tenant.create({
      data: { slug, name: "Boundary test", profile: {} },
    });
  const model = "/api/atelier/" + slug + "/model/kitchen?room=kitchen";
  const { daylight, views } = await import("../lib/atelier/model");
  const body = {
    action: "share",
    project: {
      title: "Design",
      version: 1,
      revision: 1,
      light: daylight,
      scene: "kitchen",
      pose: views.Entry,
      looks: [{}],
      names: ["A"],
      active: 0,
      selection: [],
    },
  };
  const url = "/api/atelier/" + slug;
  try {
    const share = await request.post(url, { data: body });
    expect(share.status()).toBe(200);
    const { token } = await share.json();
    expect(
      (await request.get("/v/forma/3d/kitchen?project=" + token)).status(),
    ).toBe(404);
    const rules = async (enabled: boolean) =>
      scoped(c, ({ tx, tenantId }) => {
        const value = {
          public: true,
          maintenance: false,
          admin: true,
          flags: { studio3d: enabled },
          limits: { projects3d: 1 },
        };
        return tx.applicationSetting.upsert({
          where: { tenantId_key: { tenantId, key: "access" } },
          create: { tenantId, key: "access", value },
          update: { value },
        });
      });
    await rules(true);
    expect((await request.post(url, { data: body })).status()).toBe(409);
    await rules(false);
    expect((await request.get(model)).status()).toBe(403);
    expect((await request.post(url, { data: body })).status()).toBe(403);
    expect((await request.get("/v/" + slug + "/3d/kitchen")).status()).toBe(
      404,
    );
  } finally {
    await scoped(c, ({ tx, tenantId }) =>
      tx.applicationSetting.deleteMany({ where: { tenantId } }),
    );
    await control.tenant.delete({ where: { id: c.id } });
  }
});

test("island regeneration, tour, showroom and mobile tools", async ({
  page,
}, info) => {
  await enter(page);
  const c = page.locator(".aview canvas");
  await page.getByText("Island dimensions").click();
  await page.waitForTimeout(450);
  const before = await c.screenshot();
  await page.getByLabel("Width (m)", { exact: true }).press("End");
  await page.waitForTimeout(700);
  expect(before.equals(await c.screenshot())).toBeFalsy();
  await page.getByText("Camera tour", { exact: true }).click();
  await page.getByText("Walkthrough", { exact: true }).click();
  await page.keyboard.press("w");
  await page.getByText("Play tour").click();
  await page.getByText("Pause", { exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/v/forma/showroom?room=bedroom");
  await expect(page.locator("canvas[data-ready=true]")).toBeVisible({
    timeout: 40000,
  });
  await expect(page.getByRole("link", { name: "Linea Kitchen" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("showroom-mobile.png") });
  await page.locator(".atelier nav").getByText("Materials").click();
  await expect(page.locator(".acatalog")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
