import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { control, scoped, resolveCompany } from "../lib/tenant";
import { activeProjects, put, storageBytes, usage } from "../lib/policy";

test("MySQL preserves large media and counts only unexpired 3D projects", async () => {
  test.skip(
    process.env.TEST_WORKSPACES !== "1",
    "Requires an isolated MySQL database",
  );
  const url = new URL(process.env.DATABASE_URL!);
  expect(url.protocol).toBe("mysql:");
  expect(url.pathname).toMatch(/verify|test/);
  const company = (await resolveCompany("forma"))!;
  const id = randomUUID();
  const rollback = new Error("rollback test fixtures");
  try {
    await scoped(company, async (scope) => {
      const { tx, tenantId } = scope;
      const before = await usage(scope);
      const data = Buffer.alloc(128 * 1024, 0xab);
      await tx.media.create({
        data: {
          id,
          tenantId,
          mime: "image/png",
          data,
          original: data,
          thumb: data,
        },
      });
      const row = await tx.media.findUniqueOrThrow({ where: { id } });
      expect(Buffer.from(row.data).equals(data)).toBeTruthy();
      await put(scope, "3d:share:" + id, { expires: Date.now() + 86400000 });
      await put(scope, "3d:share:expired-" + id, {
        expires: Date.now() - 86400000,
      });
      const after = await usage(scope);
      expect(after.projects3d).toBe(before.projects3d + 1);
      expect(await activeProjects(scope, true)).toBe(after.projects3d);
      expect(
        await tx.applicationSetting.count({
          where: { key: "3d:share:expired-" + id },
        }),
      ).toBe(0);
      expect(after.storage - before.storage).toBeCloseTo(0.375, 6);
      // A shared catalog scene references existing files. Only inline images
      // and masks consume the company's upload allowance.
      const priorBytes = await storageBytes(scope);
      const inline = "data:image/webp;base64," + data.toString("base64");
      await tx.visualization.create({
        data: {
          id,
          tenantId,
          expiresAt: new Date(Date.now() + 60000),
          scene: {
            image: "/rooms/sample.webp",
            surfaces: [{ mask: inline, shadow: inline }],
          },
        },
      });
      expect(await storageBytes(scope)).toBe(priorBytes + 2 * inline.length);
      const entry = await tx.auditLog.create({
        data: { tenantId, target: id, action: "Test" },
      });
      expect(entry.requestId).toBeTruthy();
      expect(() => tx.auditLog.delete({ where: { id: entry.id } })).toThrow(
        "read-only",
      );
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  }
  expect(
    await scoped(company, ({ tx }) => tx.media.count({ where: { id } })),
  ).toBe(0);
});
