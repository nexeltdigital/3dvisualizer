import { expect, test } from "@playwright/test";

test("mobile without WebGL offers the tenant photo visualizer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = new Proxy(get, {
      apply(fn, canvas, args) {
        return args[0].includes("webgl")
          ? null
          : Reflect.apply(fn, canvas, args);
      },
    });
  });
  await page.goto("/v/forma/3d/kitchen");
  const link = page.getByRole("link", { name: "Use 2D visualizer" });
  await expect(link).toBeVisible({ timeout: 30000 });
  await link.click();
  await expect(page).toHaveURL(/\/(v\/forma|visualizer)$/);
});

test("restore a device copy with its product and orientation after reload", async ({
  page,
}) => {
  await page.goto("/v/forma/3d/kitchen");
  await page.locator("canvas[data-ready=true]").waitFor();
  const sku = page.getByTitle("FM-1004", { exact: true });
  await sku.click();
  const angle = page.getByLabel("Grain rotation", { exact: true });
  await angle.press("End");
  const rotation = await angle.inputValue();
  expect(+rotation).toBeGreaterThan(0);
  await page.getByTitle("Save project").click();
  await page.getByText("Save a copy", { exact: true }).click();
  const saved = page
    .getByRole("dialog")
    .locator(".arow button:has(img)")
    .first();
  await expect(saved).toBeVisible({ timeout: 20000 });
  await page.reload();
  await page.locator("canvas[data-ready=true]").waitFor();
  await page.getByTitle("Save project").click();
  await saved.click();
  await expect(sku).toHaveAttribute("aria-pressed", "true");
  await expect(angle).toHaveValue(rotation);
});

test("3D enquiry requires consent and stores a matching configuration in tenant CRM", async ({
  request,
}) => {
  test.skip(process.env.TEST_WORKSPACES !== "1");
  expect(new URL(process.env.DATABASE_URL!).pathname).toMatch(/verify|test/);
  const { resolveCompany, scoped } = await import("../lib/tenant");
  const { daylight, views } = await import("../lib/atelier/model");
  const c = (await resolveCompany("forma"))!;
  const email = "check-" + Date.now() + "@example.test";
  const contact = {
    sku: "FM-1001",
    name: "QA review",
    email,
    message: "Test design",
  };
  const project = {
    title: "Review",
    version: 1,
    revision: 1,
    light: daylight,
    scene: "kitchen",
    pose: views.Entry,
    looks: [{}],
    names: ["A"],
    active: 0,
    selection: [contact.sku],
  };
  const submit = (consent: boolean) =>
    request.post("/api/atelier/forma", {
      data: { action: "enquiry", contact, project, consent },
    });
  try {
    expect((await submit(false)).status()).toBe(400);
    expect((await submit(true)).status()).toBe(200);
    await scoped(c, async ({ tx, tenantId }) => {
      const leads = await tx.enquiry.findMany({ where: { tenantId, email } });
      expect(leads).toHaveLength(1);
      expect(leads[0].message).toContain("Consent given");
      const value = await tx.applicationSetting.findUnique({
        where: { tenantId_key: { tenantId, key: "3d:lead:" + leads[0].id } },
      });
      expect(value?.value).toMatchObject({ project });
    });
  } finally {
    await scoped(c, async ({ tx, tenantId }) => {
      const leads = await tx.enquiry.findMany({ where: { tenantId, email } });
      await tx.applicationSetting.deleteMany({
        where: { tenantId, key: { in: leads.map((l) => "3d:lead:" + l.id) } },
      });
      await tx.enquiry.deleteMany({ where: { tenantId, email } });
    });
  }
});

test("Chrome records a decodable WebM tour and leaves the camera usable", async ({
  page,
}) => {
  test.skip(process.env.TEST_WORKSPACES !== "1");
  expect(new URL(process.env.DATABASE_URL!).pathname).toMatch(/verify|test/);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/v/forma/3d/kitchen");
  const canvas = page.locator("canvas[data-ready=true]");
  await canvas.waitFor();
  await page.getByText("Camera tour", { exact: true }).click();
  await page.getByRole("slider", { name: /Tour duration/ }).press("Home");
  const pending = page.waitForEvent("download", { timeout: 45000 });
  await page.getByText("Record WebM", { exact: true }).click();
  const file = await pending;
  const bytes = (await import("node:fs")).readFileSync(await file.path());
  expect(bytes.subarray(0, 4).toString("hex")).toBe("1a45dfa3");
  expect(bytes.length).toBeGreaterThan(1024);
  const size = await page.evaluate(async (encoded) => {
    const el = document.createElement("video");
    const loaded = new Promise<number[]>((resolve, reject) => {
      el.onloadeddata = () => resolve([el.videoWidth, el.videoHeight]);
      el.onerror = () => reject(new Error("WebM decoding failed"));
    });
    el.src = "data:video/webm;base64," + encoded;
    return loaded;
  }, bytes.toString("base64"));
  expect(Math.min(...size)).toBeGreaterThan(100);
  const start = await canvas.screenshot();
  await page.getByTitle("Zoom in", { exact: true }).click();
  await page.waitForTimeout(600);
  expect(start.equals(await canvas.screenshot())).toBeFalsy();
  expect(errors).toEqual([]);
});
