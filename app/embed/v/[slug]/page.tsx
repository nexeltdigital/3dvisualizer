import { PublicStudio } from "@/components/PublicStudio";
export const dynamic = "force-dynamic";
export default async function Embedded({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ share?: string }>;
}) {
  return (
    <PublicStudio
      embedded
      slug={(await params).slug}
      share={(await searchParams).share}
    />
  );
}
