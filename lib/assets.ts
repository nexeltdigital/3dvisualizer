import { endpoint } from "./permissions";
import type { Product, Room } from "./types";
import { ensure, scoped, resolveCompany, type Scope } from "./tenant";
import { access } from "./access";
import { policy } from "./policy";
import { masterAccess } from "./master";
import { staff } from "@/auth";
export const productAssets = (p: Product) => [
  p.thumbnail,
  ...p.textures,
  p.normal,
  p.roughness,
];
export const roomAssets = (r: Room) => [
  r.image,
  r.thumbnail,
  ...r.surfaces.flatMap((s) => [s.mask, s.shadow, s.lighting, s.occlusion]),
];
export async function isPublic({ tx, tenantId }: Scope, url: string) {
  const cfg = await tx.applicationSetting.findUnique({
    where: { tenantId_key: { tenantId, key: "config" } },
  });
  if ((cfg?.value as { logo?: string } | undefined)?.logo === url) return true;
  const product = await tx.product.findFirst({
    where: {
      tenantId,
      published: true,
      OR: [
        { thumbnail: url },
        { normal: url },
        { roughness: url },
        { textures: { some: { tenantId, src: url } } },
      ],
    },
    select: { sku: true },
  });
  if (product) return true;
  return !!(await tx.roomScene.findFirst({
    where: {
      tenantId,
      published: true,
      OR: [
        { image: url },
        { thumbnail: url },
        {
          surfaces: {
            some: { tenantId, masks: { some: { tenantId, src: url } } },
          },
        },
      ],
    },
    select: { id: true },
  }));
}
export async function checkFiles(
  s: Scope,
  urls: (string | undefined)[],
  published = false,
) {
  const base = endpoint(s.slug, "media") + "/";
  for (const url of new Set(urls)) {
    if (!url || !url.startsWith("/api/")) continue;
    ensure(url.startsWith(base), "Foreign media reference", 403);
    const id = url.slice(base.length);
    ensure(
      await s.tx.media.count({ where: { tenantId: s.tenantId, id } }),
      "Missing asset",
      404,
    );
    if (published) ensure(await isPublic(s, url), "Private asset", 403);
  }
}
export async function mediaResponse(slug: string, id: string, master = false) {
  const tenant = await resolveCompany(slug);
  if (!tenant) return new Response(null, { status: 404 });
  const url = endpoint(slug, "media") + "/" + id;
  const pol = await scoped(tenant, policy);
  const visible =
    !pol.offline &&
    !pol.disabled.includes("visualizer") &&
    (await scoped(tenant, (s) => isPublic(s, url)));
  if (!visible) {
    const user = await staff();
    const grant = master
      ? await masterAccess(tenant, "Private media " + id)
      : user && (await access(tenant, user));
    if (
      (!master &&
        (pol.blocked || !pol.rules.admin || pol.global.maintenance)) ||
      !grant?.permissions.includes("view")
    )
      return new Response(null, { status: 404 });
  }
  const file = await scoped(tenant, ({ tx, tenantId }) =>
    tx.media.findFirst({
      where: { tenantId, id },
      select: { mime: true, data: true },
    }),
  );
  return file
    ? new Response(new Uint8Array(file.data), {
        headers: {
          "Content-Type": file.mime,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private,no-store",
          "Cross-Origin-Resource-Policy": "same-origin",
        },
      })
    : new Response(null, { status: 404 });
}
