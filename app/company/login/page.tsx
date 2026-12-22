import { staff } from "@/auth";
import { redirect } from "next/navigation";
import { Login, AccountExit } from "@/components/Login";
import { control, scoped } from "@/lib/tenant";
import { membership } from "@/lib/access";
import { allows } from "@/lib/permissions";
export const metadata = { title: "Company Admin login · Forma" };
export default async function Page() {
  const user = await staff();
  if (!user) return <Login mode="company" />;
  const options = [];
  const companies = await control.tenant.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, slug: true, name: true },
    orderBy: { name: "asc" },
  });
  for (const c of companies) {
    const a = await scoped(c, (s) => membership(s, user.id));
    if (a && allows(a, "view")) options.push(c);
  }
  if (options.length === 1) redirect("/app/" + options[0].slug + "/dashboard");
  return (
    <main className="entry companyEntry choiceEntry">
      <section className="entryBody">
        <h1>
          {options.length ? "Choose your company" : "No active workspace"}
        </h1>
        {options.map((c) => (
          <a
            className="entrySubmit"
            key={c.id}
            href={"/app/" + c.slug + "/dashboard"}
          >
            {c.name} ↗
          </a>
        ))}
        <a href="/login">User panel</a>
        <AccountExit mode="company" />
      </section>
    </main>
  );
}
