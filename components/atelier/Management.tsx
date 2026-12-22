import { staff } from "@/auth";
import { scoped, Fault } from "@/lib/tenant";
import { policy, setting } from "@/lib/policy";
import { library, manage, editorPolicy } from "@/lib/atelier/manage";
import { original, type Spec } from "@/lib/atelier/scenes";
import { readCatalog } from "@/lib/db";
import { Login } from "../Login";
import Editor3 from "./Editor3";
export async function Management({
  slug,
  room,
  master = false,
}: {
  slug: string;
  room?: string;
  master?: boolean;
}) {
  if (!(await staff())) return <Login mode={master ? "platform" : "company"} />;
  try {
    const { c, a } = await manage(slug, master, "3D editor");
    const data = await scoped(c, async (s) => {
      const p = await policy(s);
      editorPolicy(p, master);
      const lib = await library(s);
      const current =
        [...lib.drafts, ...lib.published].find(
          (r) => r.slug === (room || lib.home),
        ) ||
        lib.drafts[0] ||
        lib.published[0] ||
        original.published[0];
      const versions = await s.tx.applicationSetting.findMany({
        where: {
          tenantId: s.tenantId,
          key: { startsWith: "3d:version:" + current.slug + ":" },
        },
        orderBy: { updatedAt: "desc" },
        take: 10,
      });
      const { products, config } = await readCatalog(s, false, {
        omitRooms: true,
      });
      return {
        lib,
        current,
        products,
        config,
        versions: versions.map((r) => r.value as unknown as Spec),
        disabled: p.disabled,
        events:
          p.disabled.includes("analytics") ||
          !a.permissions.includes("analytics")
            ? {}
            : await setting<Record<string, number>>(s, "3d:events", {}),
      };
    });
    return (
      <Editor3
        key={data.current.slug}
        {...data}
        slug={slug}
        master={master}
        access={a}
      />
    );
  } catch (e) {
    if (e instanceof Fault) return <main className="empty">{e.message}</main>;
    throw e;
  }
}
