import { Entry } from "@/components/atelier/Entry";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ room?: string }>;
}) {
  return (
    <Entry
      slug={(await params).slug}
      scene={(await searchParams).room}
      showroom
    />
  );
}
