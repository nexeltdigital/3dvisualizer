import { Management } from "@/components/atelier/Management";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ room?: string }>;
}) {
  return (
    <Management slug={(await params).slug} room={(await searchParams).room} />
  );
}
