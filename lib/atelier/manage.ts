import { resolveCompany, scoped, ensure, type Scope } from "../tenant";
import { authorize, requireGrant, log } from "../access";
import { masterAccess } from "../master";
import { put, lock, policy, setting, gate } from "../policy";
import { original, spec, sceneID, type Library, type Spec } from "./scenes";
import { secret } from "../access";
import { cleanModel } from "./validate";
import type { Policy } from "../offers";
import { read } from "../actions";
import { DEFAULT } from "../permissions";
const showcase = {
  ...original,
  home: "cove",
  published: [...original.published].sort(
    (a, b) => Number(b.slug === "cove") - Number(a.slug === "cove"),
  ),
};
export const library = (s: Scope) =>
  setting<Library>(s, "3d:library", s.slug === DEFAULT ? showcase : original);
export function visible(lib: Library, p: Policy) {
  return lib.published
    .filter(
      (r) =>
        (!r.premium || !p.disabled.includes("premium3d")) &&
        (!r.source.startsWith("file_") || !p.disabled.includes("upload3d")),
    )
    .slice(0, p.limits.scenes3d ?? 100);
}
export async function manage(slug: string, master: boolean, action: string) {
  const c = await resolveCompany(slug);
  ensure(c, "Company unavailable", 404);
  const a = master ? await masterAccess(c, action) : await authorize(c);
  requireGrant(a, "view", "rooms", "edit");
  ensure(!a.support, "Read only", 403);
  return { a, c };
}
export function editorPolicy(p: Policy, master: boolean) {
  gate(p, "room", master);
  ensure(
    !p.disabled.includes("studio3d") && !p.disabled.includes("editor3d"),
    "3D editor disabled",
    403,
  );
}
export async function saveScene(req: Request, slug: string) {
  const url = new URL(req.url),
    master = url.searchParams.get("edit") === "master";
  const { a, c } = await manage(slug, master, "Edit 3D library");
  const action = url.searchParams.get("action") || "draft";
  ensure(
    [
      "upload",
      "draft",
      "publish",
      "unpublish",
      "home",
      "duplicate",
      "delete",
    ].includes(action),
    "Invalid action",
  );
  if (["publish", "unpublish", "home"].includes(action))
    requireGrant(a, "publish");
  if (["duplicate", "upload"].includes(action)) requireGrant(a, "create");
  if (action === "delete") requireGrant(a, "delete");
  const upload = action === "upload";
  const before = await scoped(c, policy);
  editorPolicy(before, master);
  if (upload) {
    requireGrant(a, "media");
    ensure(
      !before.disabled.includes("upload3d") &&
        !before.disabled.includes("media"),
      "Model upload disabled",
      403,
    );
  }
  const body = await read(
    req,
    upload ? Math.min(before.limits.modelMB ?? 8, 16) * 1048576 : 400000,
  );
  const bytes = upload ? cleanModel(body) : undefined;
  const input = upload ? null : spec.parse(JSON.parse(body.toString()));
  return scoped(c, async (s) => {
    await lock(s);
    const p = await policy(s);
    editorPolicy(p, master);
    const lib = await library(s),
      list = [...lib.drafts, ...lib.published];
    const names = new Set(list.map((x) => x.slug));
    const { tx, tenantId } = s;
    let item: Spec;
    if (bytes) {
      ensure(
        !p.disabled.includes("upload3d") &&
          !p.disabled.includes("media") &&
          body.length <= (p.limits.modelMB ?? 8) * 1048576,
        "Model unavailable",
        403,
      );
      const key = "file_" + secret().slice(0, 24);
      const where = { tenantId, key: { startsWith: "3d:model:" } };
      const count = await tx.applicationSetting.count({ where });
      ensure(count < (p.limits.models3d ?? 30), "Model quota reached", 409);
      const [row] = await tx.$queryRaw<
        { n: bigint }[]
      >`SELECT COALESCE(SUM(OCTET_LENGTH(CAST(value AS CHAR))),0) AS n FROM ApplicationSetting WHERE tenantId=${tenantId} AND \`key\` LIKE '3d:model:%'`;
      ensure(
        Number(row.n) + bytes.toString("base64").length <=
          (p.limits.storage3d ?? 100) * 1048576,
        "3D storage quota reached",
        409,
      );
      const keySlug = sceneID.parse(url.searchParams.get("slug"));
      ensure(!names.has(keySlug), "Slug exists", 409);
      await put(s, "3d:model:" + key, bytes.toString("base64"));
      item = {
        ...original.published[0],
        slug: keySlug,
        title: keySlug,
        source: key,
        category: "Custom Room",
      };
    } else {
      item = input!;
      if (item.premium)
        ensure(
          !p.disabled.includes("premium3d"),
          "Premium rooms disabled",
          403,
        );
      const old = list.find((r) => r.slug === item.slug);
      ensure(old && old.source === item.source, "Unknown model", 404);
      if (action === "duplicate") {
        const next = sceneID.parse(url.searchParams.get("slug"));
        ensure(!names.has(next), "Slug exists", 409);
        item = { ...item, slug: next, revision: 1 };
      } else if (action === "publish") {
        const previous = lib.published.find((r) => r.slug === item.slug);
        if (previous)
          await put(
            s,
            "3d:version:" + item.slug + ":" + previous.revision,
            previous,
          );
        if (previous)
          ensure(
            item.revision <= previous.revision,
            "Revision unavailable",
            409,
          );
        item.revision =
          (previous?.revision ?? (item.revision > 1 ? item.revision : 0)) + 1;
        lib.published = lib.published
          .filter((r) => r.slug !== item.slug)
          .concat(item);
      } else if (action === "unpublish" || action === "delete") {
        if (lib.published.some((x) => x.slug === item.slug))
          requireGrant(a, "publish");
        lib.published = lib.published.filter((r) => r.slug !== item.slug);
      } else if (action === "home") {
        ensure(
          lib.published.some((r) => r.slug === item.slug),
          "Publish first",
        );
        lib.home = item.slug;
      }
    }
    if (!names.has(item.slug))
      ensure(
        names.size < (p.limits.scenes3d ?? 100),
        "Scene quota reached",
        409,
      );
    if (action === "publish")
      ensure(
        lib.published.length <= (p.limits.scenes3d ?? 100),
        "Scene quota reached",
        409,
      );
    if (action !== "home") {
      lib.drafts = lib.drafts.filter((r) => r.slug !== item.slug);
      if (!["publish", "delete"].includes(action)) lib.drafts.push(item);
    }
    if (action === "delete") {
      ensure(
        lib.drafts.length + lib.published.length,
        "Keep at least one room",
        409,
      );
      await tx.applicationSetting.deleteMany({
        where: {
          tenantId,
          key: { startsWith: "3d:version:" + item.slug + ":" },
        },
      });
      if (
        item.source.startsWith("file_") &&
        ![...lib.published, ...lib.drafts].some((x) => x.source === item.source)
      )
        await tx.applicationSetting.deleteMany({
          where: { tenantId, key: "3d:model:" + item.source },
        });
    }
    if (!lib.published.some((r) => r.slug === lib.home))
      lib.home = lib.published[0]?.slug || "";
    await put(s, "3d:library", lib);
    await log(s, a.id, "3D " + action, item.slug);
    return { slug: item.slug, revision: item.revision };
  });
}
