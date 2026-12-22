import { handle, inspect } from "@/lib/actions";
type Args = { params: Promise<{ action: string; slug: string }> };
export async function POST(req: Request, { params }: Args) {
  const { slug, action } = await params;
  return handle(req, slug, action);
}
export async function GET(req: Request, { params }: Args) {
  const { slug, action } = await params;
  return inspect(slug, action);
}
