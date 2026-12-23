import { readFileSync, existsSync } from "node:fs";
try {
  if (existsSync(".env")) {
    for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
      const m = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
      if (m && process.env[m[1]] === undefined)
        process.env[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, "");
    }
  }
} catch {}
import { control, scoped } from "../lib/tenant";
import { writeProduct, writeRoom, readCatalog, samples } from "../lib/db";
import { products } from "../lib/sample";
import { decors } from "../lib/atelier/decors";
import { hash, verify } from "../lib/password";
import { surfaceNames } from "../lib/types";
import { DEFAULT } from "../lib/permissions";
import legacy from "./legacy-rooms.json";
import { isDeepStrictEqual } from "node:util";
function normalized(value: unknown) {
  return JSON.parse(
    JSON.stringify(value, (_, v) =>
      typeof v === "number" ? Number(v.toFixed(10)) : v,
    ),
  );
}
async function main() {
  const email = process.env.ADMIN_EMAIL?.toLowerCase(),
    pass = process.env.ADMIN_PASSWORD;
  if (!email || !pass || pass.length < 14)
    throw Error("Set ADMIN_EMAIL and a strong ADMIN_PASSWORD");
  const company = await control.tenant.upsert({
    where: { slug: DEFAULT },
    update: {},
    create: { slug: DEFAULT, name: "Forma", profile: {} },
  });
  if (!(await control.user.count({ where: { platformRole: "SUPER_ADMIN" } }))) {
    const user = await control.user.findUnique({ where: { email } });
    if (
      user &&
      (!user.active || !verify(pass, user.hash) || user.role === "EDITOR")
    )
      throw Error("Bootstrap requires the existing administrator credentials.");
    const owner = await control.user.upsert({
      where: { email },
      update: { platformRole: "SUPER_ADMIN" },
      create: {
        email,
        hash: hash(pass),
        platformRole: "SUPER_ADMIN",
        role: "SUPER_ADMIN",
      },
    });
    await scoped(company, ({ tx, tenantId }) =>
      tx.tenantMember.upsert({
        where: { tenantId_userId: { tenantId, userId: owner.id } },
        create: { tenantId, userId: owner.id, role: "Company Owner" },
        update: { role: "Company Owner", active: true },
      }),
    );
  }
  await scoped(company, async (scope) => {
    const { tx, tenantId } = scope;
    const old = await readCatalog(scope, true);
    for (const p of [...products, ...decors])
      if (!old.products.some((x) => x.sku === p.sku))
        await writeProduct(
          { ...p, slug: p.slug ?? p.sku.toLowerCase() },
          scope,
        );
    for (const r of samples) {
      const current = old.rooms.find((a) => a.id === r.id);
      const prev = legacy.find((a) => a.id === r.id);
      if (!current)
        await writeRoom(
          { ...r, slug: r.id, imageWidth: 1536, imageHeight: 1024 },
          scope,
        );
      else if (
        prev &&
        current.image === prev.image &&
        !current.thumbnail &&
        isDeepStrictEqual(
          normalized(current.surfaces),
          normalized(prev.surfaces),
        )
      )
        await writeRoom(
          {
            ...current,
            image: r.image,
            thumbnail: r.thumbnail,
            surfaces: r.surfaces,
            imageWidth: 1536,
            imageHeight: 1024,
          },
          scope,
        );
    }
    const rows = await tx.product.findMany({ where: { tenantId } });
    await tx.attribute.createMany({
      skipDuplicates: true,
      data: [
        ...rows.flatMap((p) => [
          { kind: "Materials", name: p.material },
          { kind: "Colors", name: p.color },
          { kind: "Finishes", name: p.finish },
          ...(Array.isArray(p.application)
            ? (p.application as string[])
            : []
          ).map((name) => ({ kind: "Applications", name })),
        ]),
        ...surfaceNames.map((name) => ({ kind: "Applications", name })),
      ].map((row) => ({ ...row, tenantId })),
    });
  });
  console.log("Default workspace seeded");
}
main().finally(() => control.$disconnect());
