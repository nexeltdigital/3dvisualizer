import { staff } from "@/auth";
import { redirect } from "next/navigation";
import { Login } from "@/components/Login";
export const metadata = { title: "User login · Forma" };
export default async function Page() {
  if (await staff()) redirect("/user/forma");
  return <Login mode="user" />;
}
