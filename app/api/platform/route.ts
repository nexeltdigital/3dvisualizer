import { platform, rejected } from "@/lib/administration";
export async function POST(req: Request) {
  try {
    return Response.json(await platform(req));
  } catch (e) {
    return rejected(e);
  }
}
