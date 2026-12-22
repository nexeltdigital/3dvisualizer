import { staff } from "@/auth";
import { resolveCompany } from "@/lib/tenant";
import { notFound } from "next/navigation";
import { Join } from "@/components/WorkspaceForms";
import "../../workspace.css";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const company = await resolveCompany((await params).slug);
  if (!company) notFound();
  const user = await staff();
  return (
    <Join slug={company.slug} name={company.name} signedIn={user?.email} />
  );
}
