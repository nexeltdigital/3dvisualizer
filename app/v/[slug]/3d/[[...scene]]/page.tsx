import { Entry } from "@/components/atelier/Entry";
import { notFound } from "next/navigation";
export const dynamic = "force-dynamic";
export const metadata = { title: "3D Studio" };
export default async function Page({
  params,
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
  params: Promise<{ slug: string; scene?: string[] }>;
}) {
  const { slug, scene } = await params;
  if (scene && scene.length > 1) notFound();
  return (
    <Entry
      token={(await searchParams).project}
      slug={slug}
      scene={scene?.[0]}
    />
  );
}
