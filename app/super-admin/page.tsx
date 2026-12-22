import { systemData } from "@/lib/controls";
import { storageBytes, policy, setting } from "@/lib/policy";
import { baseGlobal, month, type Receipt } from "@/lib/offers";
import { staff } from "@/auth";
import { control, scoped } from "@/lib/tenant";
import { Login, AccountExit } from "@/components/Login";
import { Platform } from "@/components/Platform";
import "../workspace.css";
export const dynamic = "force-dynamic";
export default async function Page() {
  const user = await staff();
  if (!user) return <Login mode="platform" />;
  if (!user.platformRole)
    return (
      <main className="empty">
        <div>Platform access denied.</div>
        <AccountExit mode="platform" />
      </main>
    );
  const superuser = user.platformRole === "SUPER_ADMIN";
  const finance = user.platformRole === "FINANCE_ADMIN";
  const tenants = await control.tenant.findMany({
    orderBy: { createdAt: "desc" },
  });
  const list = [];
  for (const c of tenants) {
    const usage = await scoped(
      c,
      async (scope) => {
        const { tx, tenantId } = scope;
        const where = { tenantId };
        const [products, rooms, members, storage] = await Promise.all([
          tx.product.count({ where }),
          tx.roomScene.count({ where }),
          tx.tenantMember.count({ where: { tenantId, active: true } }),
          storageBytes(scope),
        ]);
        const p = await policy(scope);
        const owner = superuser
          ? await tx.tenantMember.findFirst({
              where: { ...where, role: "Company Owner", active: true },
              select: { user: { select: { email: true } } },
            })
          : null;
        const stats = await Promise.all([
          tx.product.count({ where: { ...where, published: true } }),
          tx.enquiry.count({ where }),
          tx.visualization.count({
            where: { ...where, expiresAt: { gt: new Date() } },
          }),
          setting(scope, "ai:" + month(), 0),
          tx.auditLog.findFirst({
            where,
            orderBy: { createdAt: "desc" },
            select: { createdAt: true },
          }),
        ]);
        const [items, scenes, people] = superuser
          ? await Promise.all([
              tx.product.findMany({
                where,
                select: { name: true, sku: true, published: true },
              }),
              tx.roomScene.findMany({
                where,
                select: { id: true, name: true, published: true },
              }),
              tx.tenantMember.findMany({
                where,
                select: {
                  role: true,
                  active: true,
                  user: { select: { email: true } },
                },
              }),
            ])
          : [[], [], []];
        const paid =
          superuser || finance
            ? await setting<Receipt[]>(scope, "receipts", [])
            : [];
        return {
          id: c.id,
          owner: owner?.user.email || "",
          items,
          scenes,
          people: people.map((x) => ({
            email: x.user.email,
            role: x.role,
            active: x.active,
          })),
          published: stats[0],
          enquiries: stats[1],
          shares: stats[2],
          attempts: stats[3],
          last: stats[4]?.createdAt.toISOString() || "",
          state: p.state,
          plan: p.plan ? p.plan.name + " v" + p.plan.version : "",
          expires: p.agreement?.expires || "",
          paid: paid.map((x) => ({ amount: x.amount, date: x.date })),
          products,
          rooms,
          members,
          bytes: storage,
        };
      },
      true,
    );
    list.push({
      ...usage,
      slug: c.slug,
      name: c.name,
      status: c.status,
      profile: (superuser || finance ? c.profile : {}) as Record<
        string,
        string
      >,
      created: c.createdAt.toISOString(),
      deleteAfter: c.deleteAfter?.toISOString() ?? "",
    });
  }
  const events = superuser
    ? await control.platformEvent.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          actor: { select: { email: true } },
          company: { select: { name: true } },
        },
      })
    : [];
  const users = superuser
    ? await control.user.findMany({
        where: { platformRole: { not: null } },
        select: { email: true, platformRole: true },
      })
    : [];
  return (
    <Platform
      system={
        superuser ? await systemData() : { plans: [], global: baseGlobal }
      }
      user={user}
      companies={list}
      events={events.map((e) => ({
        id: e.requestId || e.id,
        who: e.actor?.email || "System",
        company: e.company?.name || "",
        detail: e.detail,
        action: e.action,
        date: e.createdAt.toISOString(),
      }))}
      users={users}
    />
  );
}
