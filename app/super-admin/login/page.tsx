import { staff } from "@/auth";
import { redirect } from "next/navigation";
import { Login } from "@/components/Login";
export const metadata = { title: "Super Admin login · Forma" };
export default async function Page() {
  if (await staff()) redirect("/super-admin");
  return <Login mode="platform" />;
}
