import { PublicStudio } from "@/components/PublicStudio";
import { DEFAULT } from "@/lib/permissions";
export const dynamic = "force-dynamic";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ share?: string }>;
}) {
  return <PublicStudio slug={DEFAULT} share={(await searchParams).share} />;
}
