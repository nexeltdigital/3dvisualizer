import { mediaResponse } from "@/lib/assets";
import { DEFAULT } from "@/lib/permissions";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return mediaResponse(DEFAULT, (await params).id);
}
