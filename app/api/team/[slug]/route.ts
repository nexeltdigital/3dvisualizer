import { team, rejected } from "@/lib/administration";
export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    return Response.json(await team(req, (await params).slug));
  } catch (e) {
    return rejected(e);
  }
}
