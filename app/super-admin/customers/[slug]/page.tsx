import { Workspace } from "@/components/Workspace";
export const dynamic = "force-dynamic";
export default async function Customer({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ section?: string }>;
}) {
  const { slug } = await params;
  return (
    <Workspace
      key={slug}
      slug={slug}
      master
      initial={(await searchParams).section}
    />
  );
}
