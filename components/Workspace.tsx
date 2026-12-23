import { policy } from "@/lib/policy";
import { masterAccess } from "@/lib/master";
import { MasterBanner } from "./CustomerPicker";
import { centerData, optionsFor } from "@/lib/controls";
import { staff } from "@/auth";
import { scoped, resolveCompany } from "@/lib/tenant";
import { access } from "@/lib/access";
import { readCatalog } from "@/lib/db";
import { allows, endpoint } from "@/lib/permissions";
import { Login } from "./Login";
import { notFound } from "next/navigation";
import Admin from "./Admin";
import { WorkspaceBar } from "./WorkspaceForms";
import "@/app/workspace.css";
export async function Workspace({
  slug,
  master = false,
  initial,
}: {
  slug: string;
  master?: boolean;
  initial?: string;
}) {
  const user = await staff();
  if (!user) return <Login mode={master ? "platform" : "company"} />;
  const company = await resolveCompany(slug);
  if (!company) notFound();
  if (master && user.platformRole !== "SUPER_ADMIN")
    return <main className="empty">Platform access denied.</main>;
  const a = master
    ? await masterAccess(company, "Customer workspace")
    : await access(company, user);
  if (!a || !allows(a, "view"))
    return <main className="empty">Workspace access denied.</main>;
  const pol = await scoped(company, policy);
  if (!master && (pol.blocked || !pol.rules.admin || pol.global.maintenance))
    return <main className="empty">Customer admin restricted.</main>;
  const denied = new Set(
    pol.disabled.flatMap((k) => (k === "editor" ? ["rooms"] : [k])),
  );
  a.permissions = a.permissions.filter((k) => !denied.has(k));
  const team = allows(a, "team"),
    sales = allows(a, "leads");
  const props = await scoped(company, async (s) => {
    const { tx, tenantId } = s,
      where = { tenantId };
    const data = await readCatalog(s, true);
    const [
      brands,
      categories,
      collections,
      types,
      media,
      enquiries,
      shares,
      members,
      custom,
      invitations,
      events,
    ] = await Promise.all([
      tx.brand.findMany({ where }),
      tx.category.findMany({ where }),
      tx.collection.findMany({ where }),
      tx.roomCategory.findMany({ where }),
      tx.media.findMany({
        where,
        select: { id: true },
        orderBy: { createdAt: "desc" },
      }),
      sales
        ? tx.enquiry.findMany({
            where,
            orderBy: { createdAt: "desc" },
            take: 300,
          })
        : [],
      sales
        ? tx.visualization.findMany({
            select: { id: true, expiresAt: true },
            where: { tenantId, expiresAt: { gt: new Date() } },
            orderBy: { createdAt: "desc" },
            take: 300,
          })
        : [],
      team
        ? tx.tenantMember.findMany({
            where,
            select: {
              role: true,
              userId: true,
              active: true,
              user: { select: { email: true } },
            },
          })
        : [],
      team
        ? tx.customRole.findMany({
            where,
            select: { name: true, permissions: true },
          })
        : [],
      team
        ? tx.invitation.findMany({
            where: {
              tenantId,
              acceptedAt: null,
              expiresAt: { gt: new Date() },
            },
            select: { email: true, id: true, role: true },
          })
        : [],
      team
        ? tx.auditLog.findMany({
            where,
            orderBy: { createdAt: "desc" },
            take: 40,
            select: {
              action: true,
              target: true,
              createdAt: true,
              actor: { select: { email: true } },
            },
          })
        : [],
    ]);
    return {
      catalog: {
        data,
        disabled: pol.disabled,
        admin: allows(a, "delete"),
        tables: {
          Brands: brands.map((x) => x.name),
          "Product categories": categories.map((x) => x.name),
          Collections: collections.map((x) => x.name),
          "Room categories": types.map((x) => x.name),
        },
        media: media.map((x) => endpoint(slug, "media") + "/" + x.id),
        enquiries,
        shares,
      },
      team: {
        members,
        custom: custom.map((r) => ({
          ...r,
          permissions: Array.isArray(r.permissions)
            ? (r.permissions as string[])
            : [],
        })),
        invitations,
        events,
      },
    };
  });
  return (
    <div className={"workspaceShell" + (master ? " managing" : "")}>
      {master && <MasterBanner slug={slug} options={await optionsFor()} />}
      <WorkspaceBar
        slug={slug}
        company={company.name}
        platform={!!user.platformRole}
        access={a}
        {...props.team}
      />
      <Admin
        key={slug}
        center={master ? await centerData(company) : undefined}
        initial={initial}
        {...props.catalog}
        slug={slug}
        access={a}
      />
    </div>
  );
}
