import { mediaResponse } from "@/lib/assets";
import { masterActor } from "@/lib/master";
import { failure } from "@/lib/tenant";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string; id: string }> },
) {
  try {
    await masterActor();
    const { slug, id } = await params;
    return await mediaResponse(slug, id, true);
  } catch (e) {
    return failure(e);
  }
}
