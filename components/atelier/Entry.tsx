import { notFound } from "next/navigation";
import { resolveCompany, scoped } from "@/lib/tenant";
import { policy } from "@/lib/policy";
import { readCatalog } from "@/lib/db";
import { restore, checkProject } from "@/lib/atelier/projects";
import { visible, library } from "@/lib/atelier/manage";
import { setting } from "@/lib/policy";
import type { Spec } from "@/lib/atelier/scenes";
import Atelier from "./Atelier";
export async function Entry({
  slug,
  scene,
  embedded = false,
  token,
  showroom = false,
}: {
  showroom?: boolean;
  slug: string;
  token?: string;
  scene?: string;
  embedded?: boolean;
}) {
  const c = await resolveCompany(slug);
  if (!c) notFound();
  const props = await scoped(c, async (s) => {
    const p = await policy(s);
    if (
      (showroom &&
        (p.disabled.includes("showroom3d") || p.limits.showrooms3d === 0)) ||
      p.offline ||
      p.disabled.includes("studio3d") ||
      (embedded && p.disabled.includes("embed"))
    )
      return null;
    const { products, config } = await readCatalog(s, false, {
      omitRooms: true,
    });
    const lib = await library(s),
      rooms = visible(lib, p);
    const selected =
      rooms.find((r) => r.slug === (scene || lib.home)) ||
      (!scene ? rooms[0] : undefined);
    if (!selected) return null;
    const initial = token ? await restore(s, token) : undefined;
    if (
      token &&
      (p.disabled.includes("share") || initial?.scene !== selected.slug)
    )
      return null;
    if (initial) {
      try {
        checkProject(initial, p);
      } catch {
        return null;
      }
    }
    const spec =
      initial && initial.revision !== selected.revision
        ? await setting<Spec | null>(
            s,
            "3d:version:" + selected.slug + ":" + initial.revision,
            null,
          )
        : selected;
    if (!spec || spec.source !== selected.source) return null;
    return {
      spec,
      showroom,
      directory: rooms.map(({ title, slug, category }) => ({
        title,
        slug,
        category,
      })),
      origins: config.origins,
      limit: p.limits.pixels3d ?? 3840,
      initial,
      products,
      logo: config.logo,
      primary: config.primary,
      brand: config.brand,
      disabled: p.disabled,
      watermark: !!(config.watermark || p.plan?.watermark),
    };
  });
  if (!props) notFound();
  return (
    <Atelier
      key={props.spec.slug}
      slug={slug}
      scene={props.spec.slug}
      embedded={embedded}
      {...props}
    />
  );
}
