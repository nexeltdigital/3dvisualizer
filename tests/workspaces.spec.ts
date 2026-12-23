import {
  test,
  expect,
  type BrowserContext,
  type APIRequestContext,
} from "@playwright/test";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { products, loft } from "../lib/sample";
import { control, resolveCompany, scoped } from "../lib/tenant";

const name = "iso-" + randomBytes(5).toString("hex");
test.skip(
  process.env.TEST_WORKSPACES !== "1",
  "Run only on the disposable workspace database",
);
const password = randomBytes(22).toString("hex");
async function login(r: APIRequestContext, email: string, pass = password) {
  const csrfToken = (await (await r.get("/api/auth/csrf")).json()).csrfToken;
  const auth = await r.post("/api/auth/callback/credentials", {
    headers: { "X-Auth-Return-Redirect": "1" },
    form: { email, password: pass, csrfToken, callbackUrl: "/admin" },
  });
  expect(auth.ok()).toBeTruthy();
  const who = await (await r.get("/api/auth/session")).json();
  expect(who?.user?.email).toBe(email);
}
async function post(
  r: APIRequestContext,
  url: string,
  data: unknown,
  expected = 200,
) {
  const res = await r.post(url, { data });
  const body = await res.json();
  expect(res.status(), url + " " + (body.error || "")).toBe(expected);
  return body;
}
test("two isolated companies, roles, support, scoped queries, media, links and account status", async ({
  browser,
  baseURL,
}, info) => {
  test.setTimeout(240000);
  expect(new URL(process.env.DATABASE_URL!).pathname).toMatch(/verify|test/);
  const env = parseEnv(readFileSync(".env", "utf8"));
  const contexts: BrowserContext[] = [];
  async function session() {
    const c = await browser.newContext({
      baseURL,
      viewport: { width: 1440, height: 900 },
    });
    contexts.push(c);
    return c;
  }
  const root = await session(),
    r = root.request;
  const a = name + "-alpha",
    b = name + "-beta";
  const api = (slug: string, action: string) => "/api/t/" + slug + "/" + action;
  try {
    await login(r, env.ADMIN_EMAIL!, env.ADMIN_PASSWORD!);
    const dashboard = await root.newPage();
    await dashboard.goto("/super-admin");
    await expect(dashboard.getByText("Platform overview")).toBeVisible({
      timeout: 30000,
    });
    await dashboard.screenshot({ path: info.outputPath("platform.png") });
    const left = await dashboard.locator(".platform aside").boundingBox();
    const title = await dashboard.locator("h1").boundingBox();
    expect(left!.x + left!.width).toBeLessThanOrEqual(title!.x);
    await dashboard.setViewportSize({ width: 390, height: 844 });
    await dashboard.screenshot({
      path: info.outputPath("platform-mobile.png"),
    });
    expect(
      await dashboard.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    await dashboard.setViewportSize({ width: 1440, height: 900 });
    const owners: BrowserContext[] = [];
    const files: string[] = [];
    for (const slug of [a, b]) {
      const email = slug + "@example.test";
      let link: string;
      if (slug === a) {
        await dashboard
          .getByRole("button", { name: "Create company", exact: true })
          .click();
        const form = dashboard.getByRole("dialog");
        await form.getByLabel("Company name").fill(slug);
        await form.getByLabel("Company slug").fill(slug);
        await form.getByLabel("Owner email").fill(email);
        await form.getByRole("button", { name: "Create company" }).click();
        link = await form
          .getByLabel("Invitation link")
          .inputValue({ timeout: 20000 });
        await form.getByTitle("Close").click();
      } else
        link = (
          await post(r, "/api/platform", {
            action: "create",
            name: slug,
            profile: { industry: "Tile" },
            slug,
            owner: email,
          })
        ).link;
      const c = await session();
      owners.push(c);
      const user = c.request;
      const token = link.split("#")[1];
      if (slug === a) {
        const welcome = await c.newPage();
        await welcome.goto(link);
        await welcome.getByLabel("Email").fill(email);
        await welcome.getByLabel("New password").fill(password);
        await welcome.getByText("Accept invitation", { exact: true }).click();
        await expect(welcome.getByText("Company Owner")).toBeVisible({
          timeout: 30000,
        });
        await welcome.close();
      } else {
        await post(user, "/api/join/" + slug, { email, password, token });
        await login(user, email);
      }
      await post(user, "/api/join/" + slug, { email, password, token }, 403);
      const media = await user.post(api(slug, "media"), {
        multipart: {
          file: {
            name: "private.webp",
            mimeType: "image/webp",
            buffer: readFileSync("public/tiles/4-small.webp"),
          },
        },
      });
      expect(media.status()).toBe(200);
      const file = (await media.json()).src;
      files.push(file);
      expect(file).toContain(slug);
      expect((await user.get(file)).status()).toBe(200);
      await post(user, api(slug, "product"), {
        ...products[0],
        name: slug,
        sku: "SHARED-SKU",
        tenantId: "default",
        published: true,
      });
      await post(user, api(slug, "room"), {
        ...loft,
        id: "same-room",
        name: slug,
        published: true,
      });
      await post(user, api(slug, "config"), {
        brand: slug,
        origins: [],
        retention: 7,
        uploadMB: 12,
      });
      const list = await (await user.get(api(slug, "products"))).json();
      expect(list.map((p: { name: string }) => p.name)).toEqual([slug]);
      expect((await (await user.get(api(slug, "rooms"))).json())[0].name).toBe(
        slug,
      );
      expect(
        (await (await user.get(api(slug, "analytics"))).json()).products,
      ).toBe(1);
      const page = await c.newPage();
      await page.goto("/v/" + slug);
      await expect(page.locator(".brand")).toHaveText(slug, { timeout: 20000 });
      await expect(
        page.locator(".viewport canvas[data-engine]"),
      ).toHaveAttribute("width", "1280", { timeout: 30000 });
      await page.goto("/app/" + slug + "/dashboard");
      await expect(page.getByText("Company Owner")).toBeVisible();
      await page.screenshot({ path: info.outputPath("company.png") });
      await page.close();
    }
    const first = owners[0].request,
      second = owners[1].request;
    for (const action of ["products", "rooms", "analytics", "export"]) {
      expect((await first.get(api(b, action))).status()).toBe(403);
      expect((await second.get(api(a, action))).status()).toBe(403);
    }
    expect((await first.get(files[1])).status()).toBe(404);
    expect((await first.get(files[1].replace(b, a))).status()).toBe(404);
    expect((await second.get(files[0])).status()).toBe(404);
    await post(first, api(b, "product"), products[0], 403);
    await post(
      first,
      api(a, "product"),
      { ...products[0], thumbnail: files[1] },
      403,
    );
    await post(first, api(b, "delete"), { kind: "room", id: "same-room" }, 403);
    await post(
      first,
      "/api/platform",
      {
        action: "status",
        reason: "Acceptance test",
        slug: b,
        status: "SUSPENDED",
      },
      403,
    );
    await post(first, "/api/product", products[0], 403);
    const share = await post(first, api(a, "share"), {
      room: loft,
      design: {},
    });
    expect(
      await (await second.get("/v/" + b + "?share=" + share.id)).text(),
    ).toContain("Design unavailable");
    const team = "/api/team/" + a;
    await post(first, team, {
      action: "role",
      name: "Reviewer",
      permissions: ["view", "analytics"],
    });
    const email = name + "@example.test";
    const invite = await post(first, team, {
      action: "invite",
      role: "Company Admin",
      email,
    });
    const member = await session(),
      admin = member.request;
    await post(admin, "/api/join/" + a, {
      token: invite.link.split("#")[1],
      email,
      password,
    });
    await login(admin, email);
    await post(
      admin,
      "/api/platform",
      { action: "create", slug: "denied" },
      403,
    );
    const denied = await member.newPage();
    await denied.goto("/super-admin");
    await expect(denied.getByText("Platform access denied.")).toBeVisible();
    await post(
      admin,
      team,
      { action: "invite", email: "other@example.test", role: "Company Owner" },
      403,
    );
    await post(
      admin,
      team,
      { action: "role", name: "Bypass", permissions: ["view", "billing"] },
      403,
    );
    const id = (await control.user.findUniqueOrThrow({ where: { email } })).id;
    await post(first, team, {
      action: "member",
      userId: id,
      role: "Reviewer",
      active: true,
    });
    await post(admin, api(a, "product"), products[1], 403);
    expect((await admin.get(api(a, "analytics"))).status()).toBe(200);
    await post(first, team, {
      action: "member",
      userId: id,
      role: "Reviewer",
      active: false,
    });
    expect((await admin.get(api(a, "products"))).status()).toBe(403);
    const ta = (await resolveCompany(a))!,
      tb = (await resolveCompany(b))!;
    await scoped(ta, async ({ tx }) => {
      // Deliberately omit or contradict the filter to exercise the MySQL scope.
      expect(await tx.product.count()).toBe(1);
      expect(await tx.roomScene.count({ where: { tenantId: tb.id } })).toBe(0);
      expect(await tx.media.count({ where: { tenantId: tb.id } })).toBe(0);
      expect(
        await tx.product.count({ where: { OR: [{ tenantId: tb.id }] } }),
      ).toBe(0);
      expect(
        (
          await tx.product.updateMany({
            where: { tenantId: tb.id },
            data: { published: false },
          })
        ).count,
      ).toBe(0);
    });
    await expect(
      scoped(ta, ({ tx }) =>
        tx.brand.create({ data: { name: "Denied", tenantId: tb.id } }),
      ),
    ).rejects.toThrow();
    await post(
      r,
      "/api/platform",
      { action: "support", slug: a, reason: "" },
      400,
    );
    await post(r, "/api/platform", {
      action: "support",
      slug: a,
      reason: "Verify account isolation",
    });
    expect((await r.get(api(a, "rooms"))).status()).toBe(200);
    await post(r, api(a, "product"), products[1], 403);
    await post(r, "/api/platform", { action: "end" });
    expect((await r.get(api(a, "rooms"))).status()).toBe(403);
    await post(r, "/api/platform", {
      action: "status",
      reason: "Acceptance test",
      slug: b,
      status: "SUSPENDED",
    });
    expect((await second.get(api(b, "products"))).status()).toBe(404);
    await post(r, "/api/platform", {
      action: "status",
      reason: "Acceptance test",
      slug: b,
      status: "ACTIVE",
    });
    expect((await second.get(api(b, "products"))).status()).toBe(200);
    expect((await second.get(api(b, "export"))).status()).toBe(200);
    const deleteAfter = new Date(Date.now() + 86400000).toISOString();
    await post(r, "/api/platform", {
      action: "status",
      reason: "Acceptance test",
      slug: b,
      status: "ARCHIVED",
      deleteAfter,
    });
    expect((await second.get(api(b, "rooms"))).status()).toBe(404);
    const archived = await control.tenant.findUniqueOrThrow({
      where: { slug: b },
    });
    expect(archived.deleteAfter?.toISOString()).toBe(deleteAfter);
    await post(r, "/api/platform", {
      action: "status",
      reason: "Acceptance test",
      slug: b,
      status: "ACTIVE",
    });
    expect((await second.get(files[1])).status()).toBe(200);
    await post(first, team, {
      action: "password",
      current: password,
      password: randomBytes(20).toString("hex"),
    });
    expect((await first.get(api(a, "products"))).status()).toBe(401);
    // Assign separate platform privileges to the former, disabled company member.
    for (const role of ["FINANCE_ADMIN", "SUPPORT_ADMIN"]) {
      await post(r, "/api/platform", { action: "platformRole", email, role });
      expect((await admin.get(api(a, "products"))).status()).toBe(401);
      await login(admin, email);
      await post(
        admin,
        "/api/platform",
        {
          action: "status",
          reason: "Acceptance test",
          slug: a,
          status: "SUSPENDED",
        },
        403,
      );
      const support = role === "SUPPORT_ADMIN";
      await post(
        admin,
        "/api/platform",
        {
          action: "support",
          slug: b,
          reason: "Review catalog access",
        },
        support ? 200 : 403,
      );
      expect((await admin.get(api(b, "rooms"))).status()).toBe(
        support ? 200 : 403,
      );
      if (support) {
        await post(
          admin,
          api(b, "delete"),
          { kind: "room", id: "same-room" },
          403,
        );
        await post(admin, "/api/platform", { action: "end" });
      }
    }
    await post(r, "/api/platform", {
      action: "platformRole",
      email,
      role: null,
    });
    await post(admin, "/api/platform", { action: "support", slug: b }, 403);
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
    await control.$disconnect();
  }
});

test("master manages isolated customers with plan revisions, quotas and audited controls", async ({
  browser,
  baseURL,
}, info) => {
  test.setTimeout(320000);
  expect(new URL(process.env.DATABASE_URL!).pathname).toMatch(/verify|test/);
  const env = parseEnv(readFileSync(".env", "utf8")),
    root = await browser.newContext({ baseURL }),
    user = await browser.newContext({ baseURL }),
    r = root.request,
    u = user.request;
  const a = name + "-east",
    b = name + "-west",
    email = a + "@example.test",
    master = (k: string, slug = a) => "/api/master/" + slug + "/" + k,
    api = (k: string) => "/api/t/" + a + "/" + k;
  const change = (
    action: string,
    value: unknown,
    slug = a,
    key?: string,
    code = 200,
  ) =>
    post(
      r,
      master("control", slug),
      { action, value, key, reason: "Acceptance review" },
      code,
    );
  try {
    await login(r, env.ADMIN_EMAIL!, env.ADMIN_PASSWORD!);
    for (const slug of [a, b]) {
      const result = await post(r, "/api/platform", {
        action: "create",
        profile: {},
        name: slug,
        slug,
        owner: slug + "@example.test",
      });
      if (slug === a) {
        await post(u, "/api/join/" + slug, {
          email,
          token: result.link.split("#")[1],
          password,
        });
        await login(u, email);
      }
    }
    await post(u, master("control"), {}, 403);
    expect((await u.get(master("products"))).status()).toBe(403);
    const denied = await user.newPage();
    await denied.goto("/super-admin/customers/" + a);
    await expect(denied.getByText("Platform access denied.")).toBeVisible();
    const draft = {
      ...products[0],
      name: "Master product",
      sku: "QA100",
      published: true,
    };
    await post(r, master("product"), draft);
    await post(r, master("product"), { ...draft, name: "Master updated" });
    await post(r, master("room"), {
      ...loft,
      id: "master-room",
      name: "Master room",
      published: true,
    });
    await post(r, master("config"), {
      brand: "East Tile",
      origins: [],
      uploadMB: 12,
      retention: 10,
      primary: "#336633",
    });
    await post(r, master("team"), {
      action: "invite",
      email: "test-" + email,
      role: "Viewer",
    });
    await post(r, master("taxonomy"), {
      name: "Master brand",
      table: "Brands",
    });
    expect((await (await r.get(master("analytics"))).json()).products).toEqual(
      1,
    );
    expect((await r.get(master("export"))).status()).toBe(200);
    const page = await root.newPage();
    page.setDefaultTimeout(45000);
    await page.goto("/super-admin/customers/" + a);
    await expect(page.getByText("Managing /" + a)).toBeVisible();
    await page.screenshot({ path: info.outputPath("selected.png") });
    const menu = (s: string) =>
      page
        .locator(".admin nav")
        .getByRole("button", { name: s, exact: true })
        .click();
    await menu("Products");
    await expect(page.getByText("Master updated")).toBeVisible();
    await page.getByTitle("Edit product").first().click();
    await page.getByLabel("name", { exact: true }).fill("Master edit via UI");
    await page.getByText("Save product", { exact: true }).click();
    await expect(page.getByText("Master edit via UI")).toBeVisible({
      timeout: 30000,
    });
    await menu("Room scenes");
    await page.getByText("Edit surfaces").click();
    await page.getByLabel("Room name").fill("East studio");
    await page
      .getByRole("button", { name: "Perspective", exact: true })
      .click();
    await page.getByText("Save scene", { exact: true }).click();
    await expect(page.getByText("East studio")).toBeVisible({ timeout: 30000 });
    await menu("Feature permissions");
    await expect(page.getByLabel("CSV product import")).toBeVisible();
    await page.screenshot({ path: info.outputPath("matrix.png") });
    await page.getByTitle("Switch customer").click();
    await page.getByRole("dialog").getByRole("link", { name: b }).click();
    await expect(page.getByText("Managing /" + b)).toBeVisible();
    await menu("Products");
    await expect(page.getByText("Master edit via UI")).toHaveCount(0);
    await post(
      r,
      master("copy", b),
      { kind: "product", source: a, id: draft.sku, licensed: false },
      400,
    );
    await post(r, master("copy", b), {
      kind: "product",
      source: a,
      id: draft.sku,
      licensed: true,
    });
    await post(r, master("copy", b), {
      kind: "room",
      library: true,
      source: "samples",
      id: loft.id,
      licensed: true,
    });
    const copied = await (await r.get(master("products", b))).json();
    expect(copied[0].published).toBeFalsy();
    expect(copied[0].sku).not.toBe(draft.sku);
    await post(r, master("bulk"), { skus: [draft.sku], published: false });
    await post(r, master("bulk"), { skus: [draft.sku], published: true });
    await post(u, api("enquiry"), {
      sku: draft.sku,
      email,
      name: "QA enquiry",
      message: "Please send details",
    });
    const company = (await resolveCompany(a))!;
    const lead = await scoped(company, (s) =>
      s.tx.enquiry.findFirstOrThrow({ where: { tenantId: company.id } }),
    );
    await change("lead", {
      id: lead.id,
      stage: "Contacted",
      assignee: email,
      notes: "QA",
    });
    await change("domains", { host: "studio.example.test", mode: "add" });
    await change("domains", { host: "studio.example.test", mode: "remove" });
    const plan = {
      name: "Pilot",
      monthly: 100,
      quarterly: 270,
      annual: 999,
      setup: 0,
      trial: 14,
      gst: 0,
      flags: { import: false, share: false },
      limits: { products: 2, storage: 0, rooms: 1 },
      watermark: true,
    };
    const first = await change("plan", plan, "platform");
    const subscription = {
      plan: first.key,
      status: "Active",
      expires: "2099-01-01",
      grace: 0,
      discount: 0,
      cancel: false,
    };
    await change("subscription", subscription);
    await change(
      "plan",
      { ...plan, limits: { products: 10 } },
      "platform",
      first.key,
    );
    await post(u, api("import"), {}, 403);
    await post(u, api("share"), { room: loft, design: {} }, 403);
    const race = await Promise.all(
      ["one", "two"].map((sku) =>
        u.post(api("product"), { data: { ...draft, sku } }),
      ),
    );
    expect(race.map((x) => x.status()).sort()).toEqual([200, 409]);
    await post(u, api("room"), { ...loft, id: "extra" }, 409);
    const upload = await u.post(api("media"), {
      multipart: {
        file: {
          name: "private.webp",
          mimeType: "image/webp",
          buffer: readFileSync("public/tiles/4-small.webp"),
        },
      },
    });
    expect(upload.status()).toBe(409);
    const rules = {
      public: true,
      maintenance: false,
      admin: true,
      limits: { products: 4 },
      flags: { share: true },
    };
    await change("access", rules);
    await change("template", name);
    await change("copyFlags", a, b);
    await post(u, api("product"), { ...draft, sku: "three" });
    await post(u, api("share"), { room: loft, design: {} });
    await change(
      "global",
      { name: "Forma", maintenance: false, flags: { share: false } },
      "platform",
    );
    try {
      await post(u, api("share"), { room: loft, design: {} }, 403);
    } finally {
      await change(
        "global",
        { name: "Forma", maintenance: false, flags: {} },
        "platform",
      );
    }
    await change("access", { ...rules, public: false });
    expect((await u.get("/v/" + a)).status()).toBe(404);
    expect((await u.get(api("products"))).status()).toBe(200);
    await change("access", rules);
    await change("subscription", { ...subscription, status: "Suspended" });
    expect((await u.get(api("products"))).status()).toBe(403);
    await change("subscription", { ...subscription, expires: "2022-01-01" });
    expect((await u.get(api("products"))).status()).toBe(403);
    await change("subscription", { ...subscription, expires: "2099-12-31" });
    expect((await u.get(api("products"))).status()).toBe(200);
    const receipt = {
      amount: 150,
      method: "UPI",
      reference: "test-ref",
      date: "2025-01-01",
    };
    await change("receipt", receipt);
    await change("receipt", receipt, a, undefined, 409);
    const tenant = (await resolveCompany(a))!;
    expect(
      await scoped(tenant, (s) =>
        s.tx.auditLog.count({
          where: { tenantId: tenant.id, action: { contains: "Master" } },
        }),
      ),
    ).toBeGreaterThan(6);
    await post(r, "/api/platform", {
      action: "support",
      slug: a,
      reason: "Support expiry check",
    });
    await control.supportGrant.updateMany({
      where: { tenantId: tenant.id },
      data: { expiresAt: new Date(0) },
    });
    expect((await r.get(api("products"))).status()).toBe(403);
    await post(r, "/api/platform", { action: "end" });
  } finally {
    await root.close();
    await user.close();
    await control.$disconnect();
  }
});
