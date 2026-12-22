import { mediaResponse } from "@/lib/assets";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string; slug: string }> },
) {
  const { slug, id } = await params;
  return mediaResponse(slug, id);
}
