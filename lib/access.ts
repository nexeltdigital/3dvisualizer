import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { staff } from "@/auth";
import {
  builtin,
  permissions,
  type Access,
  type Permission,
  allows,
} from "./permissions";
import { control, scoped, ensure, type Scope, type Company } from "./tenant";
export type Identity = NonNullable<Awaited<ReturnType<typeof staff>>>;
export const digest = (v: string) =>
  createHash("sha256").update(v).digest("hex");
export const secret = () => randomBytes(32).toString("hex");
export const supportCookie = "forma-support";
export function requireGrant(a: Access, ...required: Permission[]) {
  ensure(allows(a, ...required), "Insufficient workspace permissions", 403);
}
export async function membership(s: Scope, id: string): Promise<Access | null> {
  const row = await s.tx.tenantMember.findUnique({
    where: { tenantId_userId: { tenantId: s.tenantId, userId: id } },
  });
  if (!row?.active) return null;
  const custom =
    builtin(row.role) ??
    (
      await s.tx.customRole.findUnique({
        where: { tenantId_name: { tenantId: s.tenantId, name: row.role } },
      })
    )?.permissions;
  if (!custom) return null;
  return {
    id,
    role: row.role,
    permissions: permissions.filter((p) =>
      (custom as readonly string[]).includes(p),
    ),
  };
}
export async function access(
  company: Company,
  user: Identity,
): Promise<Access | null> {
  if (
    user.platformRole === "SUPER_ADMIN" ||
    user.platformRole === "SUPPORT_ADMIN"
  ) {
    const key = (await cookies()).get(supportCookie)?.value;
    if (key) {
      const g = await control.supportGrant.findFirst({
        where: {
          tenantId: company.id,
          actorId: user.id,
          digest: digest(key),
          endedAt: null,
          expiresAt: { gt: new Date() },
        },
      });
      if (g)
        return {
          id: user.id,
          role: "Support",
          permissions: ["view"],
          support: { reason: g.reason, expires: g.expiresAt.toISOString() },
        };
    }
  }
  return scoped(company, (s) => membership(s, user.id));
}
export async function authorize(company: Company) {
  const user = await staff();
  ensure(user, "Sign in", 401);
  const a = await access(company, user);
  ensure(a, "Workspace access denied", 403);
  requireGrant(a, "view");
  return a;
}
export async function log(
  s: Scope,
  actorId: string,
  action: string,
  target: string,
) {
  await s.tx.auditLog.create({
    data: {
      tenantId: s.tenantId,
      actorId,
      action,
      target: target.slice(0, 180),
    },
  });
}
