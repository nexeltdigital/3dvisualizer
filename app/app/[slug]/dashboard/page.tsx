import { Workspace } from "@/components/Workspace";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return <Workspace slug={(await params).slug} />;
}
