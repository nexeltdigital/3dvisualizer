import { staff } from "@/auth";
import { PublicStudio } from "@/components/PublicStudio";
import { Login } from "@/components/Login";
export const metadata = { title: "Design gallery · Forma" };
export default async function Gallery({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await staff();
  if (!user) return <Login mode="user" />;
  return <PublicStudio slug={(await params).slug} gallery={user.email} />;
}
