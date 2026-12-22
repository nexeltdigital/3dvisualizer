import { staff } from "@/auth";
import { control, scoped } from "@/lib/tenant";
import { setting, policy } from "@/lib/policy";
import { library } from "@/lib/atelier/manage";
import { Management } from "@/components/atelier/Management";
import { Login } from "@/components/Login";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ company?: string; room?: string }>;
}) {
  const user = await staff();
  if (!user) return <Login mode="platform" />;
  if (user.platformRole !== "SUPER_ADMIN")
    return <main className="empty">Platform access denied.</main>;
  const { company, room } = await searchParams;
  if (company) return <Management slug={company} room={room} master />;
  const companies = await control.tenant.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, name: true, slug: true },
  });
  const stats = [];
  for (const c of companies)
    stats.push(
      await scoped(c, async (s) => ({
        name: c.name,
        slug: c.slug,
        enabled: !(await policy(s)).disabled.includes("studio3d"),
        rooms: (await library(s)).published.length,
        counts: await setting<Record<string, number>>(s, "3d:events", {}),
      })),
    );
  return (
    <main className="min-h-dvh bg-slate-950 text-white p-8">
      <a className="text-indigo-200" href="/super-admin">
        ← Platform
      </a>
      <h1 className="my-6">3D studios</h1>
      <div className="grid gap-4">
        {stats.map((c) => (
          <section key={c.slug} className="p-6 bg-slate-900 rounded-xl">
            <h2>{c.name}</h2>
            <div className="my-4">
              {c.rooms} published · {c.counts.Loaded || 0} loads ·{" "}
              {c.counts.Applied || 0} applications · {c.counts.Enquiry || 0}{" "}
              enquiries
            </div>
            <a href={"?company=" + c.slug} style={{ color: "#c2baff" }}>
              {c.enabled ? "Manage scenes" : "View restrictions"}
            </a>{" "}
            ·{" "}
            <a
              style={{ color: "#c2baff" }}
              href={
                "/super-admin/customers/" +
                c.slug +
                "?section=Feature%20permissions"
              }
            >
              Permissions and limits
            </a>
          </section>
        ))}
      </div>
    </main>
  );
}
