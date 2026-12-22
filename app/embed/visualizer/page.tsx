import { PublicStudio } from "@/components/PublicStudio";
export const dynamic = "force-dynamic";
export default async function Embedded({
  searchParams,
}: {
  searchParams: Promise<{ share?: string }>;
}) {
  return (
    <PublicStudio embedded slug="forma" share={(await searchParams).share} />
  );
}
