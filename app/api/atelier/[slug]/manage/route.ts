import { saveScene } from "@/lib/atelier/manage";
import { sameOrigin, failure, ensure } from "@/lib/tenant";
import { limited } from "@/lib/rate";
export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    sameOrigin(req);
    ensure(!limited(req.headers, "scene-change", 45), "Try later", 429);
    return Response.json(await saveScene(req, (await params).slug));
  } catch (e) {
    return failure(e);
  }
}
