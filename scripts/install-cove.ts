// Idempotent, additive update for the Forma sample workspace only.
import "dotenv/config";
import { resolveCompany, scoped } from "../lib/tenant";
import { writeProduct } from "../lib/db";
import { DEFAULT } from "../lib/permissions";
import { lock, policy, put, setting } from "../lib/policy";
import { productSchema } from "../lib/validation";
import { decors } from "../lib/atelier/decors";
import { original, type Library } from "../lib/atelier/scenes";
import { existsSync } from "node:fs";
async function run() {
  const company = await resolveCompany(DEFAULT);
  if (!company) throw new Error("Forma workspace unavailable");
  const result = await scoped(company, async (s) => {
    await lock(s);
    const p = await policy(s);
    const old = await s.tx.product.findMany({
      where: { tenantId: s.tenantId },
      select: { sku: true },
    });
    const missing = decors.filter((d) => !old.some((x) => x.sku === d.sku));
    if (old.length + missing.length > (p.limits.products ?? Infinity))
      throw new Error("Product quota reached");
    for (const d of missing) {
      if (
        ![d.thumbnail, ...d.textures].every((src) => existsSync("public" + src))
      )
        throw new Error("Run node scripts/decors.mjs first");
      await writeProduct(productSchema.parse(d), s);
    }
    await s.tx.attribute.createMany({
      skipDuplicates: true,
      data: missing.flatMap((d) => [
        { kind: "Colors", name: d.color, tenantId: s.tenantId },
        { kind: "Finishes", name: d.finish, tenantId: s.tenantId },
      ]),
    });
    const lib = await setting<Library | null>(s, "3d:library", null);
    if (
      lib &&
      ![...lib.drafts, ...lib.published].some((r) => r.slug === "cove")
    ) {
      if (
        new Set([...lib.drafts, ...lib.published].map((r) => r.slug)).size >=
        (p.limits.scenes3d ?? 100)
      )
        throw new Error("Scene quota reached");
      lib.published.unshift(original.published.find((r) => r.slug === "cove")!);
      await put(s, "3d:library", lib);
    }
    return missing.length;
  });
  console.log("New Forma cabinet samples", result);
}
run().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
