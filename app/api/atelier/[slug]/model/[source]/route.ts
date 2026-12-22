import { readFile } from "node:fs/promises";
import { resolveCompany, scoped, failure, ensure } from "@/lib/tenant";
import { policy, setting } from "@/lib/policy";
import { manage, editorPolicy, library, visible } from "@/lib/atelier/manage";
import { permitted } from "@/lib/atelier/projects";
import { rooms3 } from "@/lib/atelier/model";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string; source: string }> },
) {
  try {
    const { slug, source } = await params,
      url = new URL(req.url),
      edit = url.searchParams.get("edit"),
      room = url.searchParams.get("room");
    const c = edit
      ? (await manage(slug, edit === "master", "3D model preview")).c
      : await resolveCompany(slug);
    ensure(c, "Unknown workspace", 404);
    const bytes = await scoped(c, async (s) => {
      const p = await policy(s),
        lib = await library(s);
      if (edit) editorPolicy(p, edit === "master");
      else ensure(permitted(p), "Disabled", 403);
      const list = edit ? [...lib.drafts, ...lib.published] : visible(lib, p);
      ensure(
        list.some((x) => x.slug === room && x.source === source),
        "Unknown model",
        404,
      );
      if (rooms3.some((r) => r.slug === source))
        return readFile("assets/atelier/" + source + ".glb");
      const data = await setting(s, "3d:model:" + source, "");
      ensure(data, "Missing model", 404);
      return Buffer.from(data, "base64");
    });
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "model/gltf-binary",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    return failure(e);
  }
}
