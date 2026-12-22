import { handle } from "@/lib/actions";
import { DEFAULT } from "@/lib/permissions";
export async function POST(
  req: Request,
  { params }: { params: Promise<{ action: string }> },
) {
  return handle(req, DEFAULT, (await params).action);
}
