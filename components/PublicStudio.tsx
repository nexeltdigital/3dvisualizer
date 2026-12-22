import { policy } from "@/lib/policy";
import { notFound } from "next/navigation";
import DesignGallery from "./DesignGallery";
import Studio from "./Studio";
import { catalog, readCatalog } from "@/lib/db";
import { scoped, resolveCompany } from "@/lib/tenant";
import { shareSchema } from "@/lib/validation";
import { DEFAULT } from "@/lib/permissions";
export async function PublicStudio({
  slug,
  share,
  gallery,
  embedded = false,
}: {
  slug: string;
  share?: string;
  gallery?: string;
  embedded?: boolean;
}) {
  if (!process.env.DATABASE_URL && slug === DEFAULT && !share)
    return <Studio catalog={await catalog()} />;
  const tenant = await resolveCompany(slug);
  if (!tenant) notFound();
  const p = await scoped(tenant, policy);
  if (
    p.offline ||
    p.disabled.includes("visualizer") ||
    (embedded && p.disabled.includes("embed"))
  )
    notFound();
  if (share && p.disabled.includes("share")) notFound();
  const { data, record } = await scoped(tenant, async (scope) => ({
    data: await readCatalog(scope),
    record: share
      ? await scope.tx.visualization.findFirst({
          where: {
            tenantId: scope.tenantId,
            id: share,
            expiresAt: { gt: new Date() },
          },
          include: { surfaces: true },
        })
      : null,
  }));
  if (share && !record)
    return <main className="empty">Design unavailable or expired.</main>;
  const shared = record
    ? shareSchema.parse({
        room: record.scene,
        design: Object.fromEntries(
          record.surfaces.map((s) => [s.surface, s.finish]),
        ),
      })
    : undefined;
  data.config.watermark = !!p.plan?.watermark || data.config.watermark;
  const usable = (s: { name: string; type?: string }) =>
    !(
      (p.disabled.includes("floor") && /floor/i.test(s.type || s.name)) ||
      (p.disabled.includes("wall") && /wall/i.test(s.type || s.name))
    );
  data.rooms = data.rooms
    .map((r) => ({ ...r, surfaces: r.surfaces.filter(usable) }))
    .filter((r) => r.surfaces.length);
  if (shared) {
    shared.room.surfaces = shared.room.surfaces.filter(usable);
    if (!shared.room.surfaces.length) notFound();
  }
  if (gallery)
    return (
      <DesignGallery
        catalog={data}
        slug={slug}
        email={gallery}
        likes={!p.disabled.includes("favorites")}
      />
    );
  return (
    <Studio
      embedded={embedded}
      key={slug}
      slug={slug}
      catalog={data}
      disabled={p.disabled}
      shared={shared}
    />
  );
}
