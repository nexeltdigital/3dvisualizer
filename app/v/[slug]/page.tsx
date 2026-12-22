import { PublicStudio } from "@/components/PublicStudio";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ share?: string }>;
}) {
  return (
    <PublicStudio
      slug={(await params).slug}
      share={(await searchParams).share}
    />
  );
}
