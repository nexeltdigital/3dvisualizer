import { Entry } from "@/components/atelier/Entry";
import { notFound } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string; scene?: string[] }>;
}) {
  const { slug, scene } = await params;
  if (scene && scene.length > 1) notFound();
  return <Entry embedded slug={slug} scene={scene?.[0]} />;
}
