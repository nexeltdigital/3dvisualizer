import { handle, inspect } from "@/lib/actions";
import { team, rejected } from "@/lib/administration";
import { masterActor } from "@/lib/master";
import { sameOrigin } from "@/lib/tenant";
import { transfer } from "@/lib/transfer";
import { changes } from "@/lib/controls";
type Args = { params: Promise<{ slug: string; action: string }> };
export async function POST(req: Request, { params }: Args) {
  try {
    sameOrigin(req);
    await masterActor();
    const { slug, action } = await params;
    if (action === "copy") return Response.json(await transfer(req, slug));
    if (action === "team") return Response.json(await team(req, slug, true));
    if (action === "control") return Response.json(await changes(req, slug));
    return await handle(req, slug, action, true);
  } catch (e) {
    return rejected(e);
  }
}
export async function GET(req: Request, { params }: Args) {
  try {
    await masterActor();
    const { slug, action } = await params;
    return await inspect(slug, action, true);
  } catch (e) {
    return rejected(e);
  }
}
