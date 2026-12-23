import { type Scope, ensure } from "./tenant";
import { json } from "./db";
import {
  effective,
  baseGlobal,
  baseline,
  month,
  type Plan,
  type Global,
  type Agreement,
  type Rules,
  type Resource,
  type Feature,
  type Policy,
} from "./offers";
export async function setting<T>(
  { tx, tenantId }: Scope,
  key: string,
  fallback: T,
): Promise<T> {
  const row = await tx.applicationSetting.findUnique({
    where: { tenantId_key: { tenantId, key } },
  });
  return row ? (row.value as T) : fallback;
}
export async function put({ tx, tenantId }: Scope, key: string, data: unknown) {
  const value = json(data);
  await tx.applicationSetting.upsert({
    where: { tenantId_key: { tenantId, key } },
    create: { key, value, tenantId },
    update: { value },
  });
}
export async function lock(s: Scope) {
  // MySQL: serialize per-tenant policy changes with a row lock (replaces PG advisory lock).
  await s.tx
    .$queryRaw`SELECT id FROM Tenant WHERE id = ${s.tenantId} FOR UPDATE`;
}
export async function policy(s: Scope) {
  const [global, customer, a] = await Promise.all([
    s.tx.masterSetting.findUnique({ where: { key: "global" } }),
    setting<Rules>(s, "access", baseline),
    setting<Agreement | undefined>(s, "subscription", undefined),
  ]);
  const plan = a
    ? ((await s.tx.masterSetting.findUnique({ where: { key: a.plan } }))
        ?.value as Plan | undefined)
    : undefined;
  return effective((global?.value as Global) || baseGlobal, customer, plan, a);
}
export function gate(
  p: Policy,
  action: string,
  master = false,
  publicRequest = false,
) {
  const map: Record<string, Feature[]> = {
    analyze: ["upload", "editor"],
    domains: ["domains"],
    bulk: ["products"],
    media: ["media"],
    room: ["rooms", "editor"],
    product: ["products"],
    import: ["products", "import"],
    analytics: ["analytics"],
    export: ["export"],
    config: ["branding"],
    team: ["team"],
    share: ["share"],
    enquiry: ["enquiry"],
    lead: ["enquiry"],
  };
  if (publicRequest)
    ensure(
      !p.offline && !p.disabled.includes("visualizer"),
      "Visualizer offline",
      403,
    );
  else if (!master)
    ensure(
      p.rules.admin && !p.blocked && !p.global.maintenance,
      "Customer admin restricted",
      403,
    );
  for (const k of map[action] || [])
    ensure(!p.disabled.includes(k), "Feature disabled: " + k, 403);
}
// Storage is measured as persisted bytes, including inline image strings.
export async function storageBytes({ tx, tenantId }: Scope) {
  const rows = await tx.$queryRaw<{ n: bigint | number }[]>`
 SELECT (
   COALESCE((SELECT SUM(OCTET_LENGTH(data)+COALESCE(OCTET_LENGTH(original),0)+COALESCE(OCTET_LENGTH(thumb),0)) FROM Media WHERE tenantId=${tenantId}),0)+
   COALESCE((SELECT SUM(CASE WHEN image LIKE 'data:%' THEN OCTET_LENGTH(image) ELSE 0 END + CASE WHEN thumbnail LIKE 'data:%' THEN OCTET_LENGTH(thumbnail) ELSE 0 END) FROM RoomScene WHERE tenantId=${tenantId}),0)+
   COALESCE((SELECT SUM(OCTET_LENGTH(src)) FROM SurfaceMask WHERE tenantId=${tenantId} AND src LIKE 'data:%'),0)+
   COALESCE((SELECT SUM(OCTET_LENGTH(CAST(scene AS CHAR)) -
     OCTET_LENGTH(REGEXP_REPLACE(CAST(scene AS CHAR), 'data:image/[^"]+', '')))
     FROM Visualization WHERE tenantId=${tenantId}),0)
 ) AS n`;
  return Number(rows[0]?.n ?? 0);
}
// Prisma's JSON number filter can skip millisecond timestamps in MySQL.
// Compare the extracted epoch as a number for both quota checks and expiry.
export async function activeProjects({ tx, tenantId }: Scope, purge = false) {
  const now = BigInt(Date.now());
  if (purge) {
    await tx.$executeRaw`DELETE FROM ApplicationSetting
      WHERE tenantId = ${tenantId} AND \`key\` LIKE '3d:share:%'
        AND CAST(JSON_UNQUOTE(JSON_EXTRACT(value, '$.expires')) AS DECIMAL(20,0)) <= ${now}`;
  }
  const [row] = await tx.$queryRaw<
    { n: bigint }[]
  >`SELECT COUNT(*) AS n FROM ApplicationSetting
    WHERE tenantId = ${tenantId} AND \`key\` LIKE '3d:share:%'
      AND CAST(JSON_UNQUOTE(JSON_EXTRACT(value, '$.expires')) AS DECIMAL(20,0)) > ${now}`;
  return Number(row.n);
}
export async function usage(s: Scope) {
  const { tx, tenantId } = s,
    where = { tenantId };
  const [products, rooms, members, bytes, ai] = await Promise.all([
    tx.product.count({ where }),
    tx.roomScene.count({ where }),
    tx.tenantMember.count({ where: { ...where, active: true } }),
    storageBytes(s),
    setting(s, "ai:" + month(), 0),
  ]);
  const lib = await setting<{
    drafts: { slug: string }[];
    published: { slug: string }[];
  } | null>(s, "3d:library", null);
  const files = await tx.$queryRaw<
    {
      models: bigint | number;
      total: bigint | number;
      largest: bigint | number;
    }[]
  >`SELECT COUNT(*) AS models, COALESCE(SUM(OCTET_LENGTH(CAST(value AS CHAR))),0) AS total, COALESCE(MAX(OCTET_LENGTH(CAST(value AS CHAR))),0) AS largest FROM ApplicationSetting WHERE tenantId=${tenantId} AND \`key\` LIKE '3d:model:%'`;
  const f = files[0] ?? { models: 0, total: 0, largest: 0 };
  return {
    scenes3d: lib
      ? new Set([...lib.drafts, ...lib.published].map((r) => r.slug)).size
      : 3,
    models3d: Number(f.models),
    modelMB: (Number(f.largest) * 0.75) / 1048576,
    storage3d: Number(f.total) / 1048576,
    projects3d: await activeProjects(s),
    pixels3d: 0,
    animations3d: await setting(s, "3d:videos:" + month(), 0),
    showrooms3d: await setting(s, "3d:showrooms", 0),
    domains: (await setting<unknown[]>(s, "domains", [])).length,
    products,
    rooms,
    members,
    storage: bytes / 1048576,
    ai,
  };
}
export async function checkLimit(
  s: Scope,
  p: Policy,
  k: Resource,
  previous = 0,
) {
  const cap = p.limits[k];
  if (cap !== undefined)
    ensure(
      (await usage(s))[k] <= Math.max(cap, previous),
      k + " limit exceeded",
      409,
    );
}
export async function reserveAI(s: Scope) {
  await lock(s);
  const p = await policy(s);
  if (p.disabled.includes("ai")) return false;
  const key = "ai:" + month(),
    used = await setting(s, key, 0);
  if (p.limits.ai !== undefined && used >= p.limits.ai) return false;
  await put(s, key, used + 1);
  return true;
}
