import { gate, lock, policy, checkLimit, usage } from "./policy";
import { masterAccess } from "./master";
import { z } from "zod";
import { cookies } from "next/headers";
import { staff } from "@/auth";
import {
  scoped,
  control,
  ensure,
  failure,
  sameOrigin,
  resolveCompany,
  bind,
  type Scope,
  type Tx,
} from "./tenant";
import { hash, verify } from "./password";
import {
  access,
  digest,
  secret,
  log,
  requireGrant,
  membership,
  supportCookie,
  type Identity,
} from "./access";
import { builtin, permissions, DEFAULT } from "./permissions";
import { limited } from "./rate";
import { read } from "./actions";
const key = z.string().min(1).max(90);
const email = z
  .email()
  .max(254)
  .transform((v) => v.toLowerCase());
const password = z.string().min(14).max(256);
const roleName = z
  .string()
  .trim()
  .regex(/^[A-Za-z][A-Za-z0-9 -]{0,48}$/);
const profile = z
  .object({
    industry: z.string(),
    contact: z.string(),
    email: z.email().or(z.literal("")),
    phone: z.string(),
    website: z.url({ protocol: /^https?$/ }).or(z.literal("")),
    address: z.string(),
    country: z.string(),
    gstin: z.string(),
    billing: z.string(),
    logo: z.url({ protocol: /^https$/ }).or(z.literal("")),
  })
  .partial();
const companySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .max(60)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  profile,
});
const record = (
  tx: Tx,
  actorId: string,
  action: string,
  detail: string,
  tenantId?: string,
) => tx.platformEvent.create({ data: { actorId, action, detail, tenantId } });
export async function bodyOf(req: Request) {
  sameOrigin(req);
  ensure(
    req.headers.get("content-type")?.startsWith("application/json"),
    "Use JSON",
    415,
  );
  return z
    .record(z.string(), z.unknown())
    .parse(JSON.parse((await read(req, 64000)).toString()));
}
export function rejected(e: unknown) {
  if (e instanceof z.ZodError)
    return Response.json(
      {
        error: e.issues
          .map((i) => i.path.join(".") + " " + i.message)
          .slice(0, 2)
          .join(" · "),
      },
      { status: 400 },
    );
  return failure(e);
}
async function invite(
  s: Scope,
  address: string,
  role: string,
  actorId: string,
) {
  const token = secret();
  const where = { tenantId: s.tenantId, email: address, acceptedAt: null };
  await s.tx.invitation.deleteMany({ where });
  await s.tx.invitation.create({
    data: {
      tenantId: s.tenantId,
      email: address,
      role,
      digest: digest(token),
      expiresAt: new Date(Date.now() + 2 * 86400000),
    },
  });
  await log(s, actorId, "Invitation created", address + " / " + role);
  return { link: "/invite/" + s.slug + "#" + token };
}
export async function redeem(req: Request, slug: string) {
  const body = await bodyOf(req);
  ensure(!limited(req.headers, "join:" + slug, 20), "Try again later", 429);
  const tenant = await resolveCompany(slug);
  ensure(tenant, "Invitation unavailable", 404);
  const token = z.string().length(64).parse(body.token),
    address = email.parse(body.email);
  const valid = await scoped(tenant, ({ tx, tenantId }) =>
    tx.invitation.count({
      where: {
        tenantId,
        email: address,
        digest: digest(token),
        expiresAt: { gt: new Date() },
        acceptedAt: null,
      },
    }),
  );
  ensure(valid, "Expired or invalid invitation", 403);
  const session = await staff();
  return control.$transaction(async (tx) => {
    const people = await tx.user.findUnique({
      where: { email: address },
      select: { id: true, active: true },
    });
    if (people)
      ensure(
        people.active && session?.id === people.id,
        "Sign in with the invited email before joining.",
        403,
      );
    // New identities are part of the same transaction as single-use redemption.
    const user =
      people ??
      (await tx.user.create({
        data: { email: address, hash: hash(password.parse(body.password)) },
      }));
    const s = await bind(tx, tenant);
    await lock(s);
    const pol = await policy(s);
    gate(pol, "team");
    const where = {
      tenantId: s.tenantId,
      email: address,
      digest: digest(token),
      expiresAt: { gt: new Date() },
      acceptedAt: null,
    };
    const invitation = await tx.invitation.findFirst({ where });
    ensure(
      invitation &&
        (
          await tx.invitation.updateMany({
            where,
            data: { acceptedAt: new Date() },
          })
        ).count === 1,
      "Expired or invalid invitation",
      403,
    );
    const existing = await tx.tenantMember.findUnique({
      where: { tenantId_userId: { tenantId: s.tenantId, userId: user.id } },
    });
    ensure(
      !existing,
      "Already a member. Ask your owner to manage access.",
      409,
    );
    await tx.tenantMember.create({
      data: { role: invitation.role, userId: user.id, tenantId: s.tenantId },
    });
    await checkLimit(s, pol, "members");
    await log(s, user.id, "Accepted invitation", invitation.role);
    return { ok: true };
  });
}
export async function team(req: Request, slug: string, master = false) {
  const u = await staff();
  ensure(u, "Sign in", 401);
  const company = await resolveCompany(slug);
  ensure(company, "Company unavailable", 404);
  const grant = master
    ? await masterAccess(company, "Team management")
    : await access(company, u);
  ensure(grant && !grant.support, "Membership required", 403);
  const b = await bodyOf(req);
  if (b.action === "password") {
    ensure(!master, "Change passwords from your own account", 403);
    ensure(!limited(req.headers, "password:" + u.id, 5), "Try later", 429);
    const row = await control.user.findUniqueOrThrow({ where: { id: u.id } });
    ensure(
      verify(z.string().max(256).parse(b.current), row.hash),
      "Check the current password",
      403,
    );
    await control.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: u.id, sessionVersion: row.sessionVersion },
        data: {
          hash: hash(password.parse(b.password)),
          sessionVersion: { increment: 1 },
        },
      });
      await record(
        tx,
        u.id,
        "Password changed",
        "Sessions revoked",
        company.id,
      );
    });
    return { ok: true };
  }
  return scoped(company, async (s) => {
    await lock(s);
    const pol = await policy(s);
    gate(pol, "team", master);
    const a = master ? grant : await membership(s, u.id);
    ensure(a, "Access denied", 403);
    requireGrant(a, "view", "team");
    const { tx, tenantId } = s;
    const owner = master || a.role === "Company Owner",
      admin = a.role === "Company Admin";
    if (b.action === "role") {
      ensure(
        owner || admin,
        "Only workspace owners and admins manage custom roles",
        403,
      );
      const name = roleName.parse(b.name),
        perms = z
          .array(z.enum(permissions))
          .max(permissions.length)
          .parse(b.permissions);
      ensure(
        !builtin(name) &&
          perms.includes("view") &&
          perms.every((p) => a.permissions.includes(p)),
        "Invalid grants",
        403,
      );
      const where = { tenantId_name: { tenantId, name } };
      const old = await tx.customRole.findUnique({ where });
      ensure(
        !old ||
          (Array.isArray(old.permissions) &&
            old.permissions.every((p) =>
              a.permissions.includes(p as (typeof permissions)[number]),
            )),
        "Cannot edit a higher role",
        403,
      );
      await tx.customRole.upsert({
        where,
        create: { tenantId, name, permissions: perms },
        update: { permissions: perms },
      });
      await log(s, u.id, "Saved role", name);
      return { ok: true };
    }
    if (b.action === "revoke") {
      const id = key.parse(b.id);
      await tx.invitation.deleteMany({
        where: {
          tenantId,
          id,
          role: { notIn: owner ? [] : ["Company Owner", "Company Admin"] },
        },
      });
      await log(s, u.id, "Cancelled invitation", id);
      return { ok: true };
    }
    const role = roleName.parse(b.role);
    const rawPerms =
      builtin(role) ??
      (
        await tx.customRole.findUnique({
          where: { tenantId_name: { tenantId, name: role } },
        })
      )?.permissions;
    ensure(
      Array.isArray(rawPerms) &&
        rawPerms.every((p) =>
          a.permissions.includes(p as (typeof permissions)[number]),
        ),
      "Invalid or higher role",
      403,
    );
    ensure(
      owner || !(role === "Company Owner" || role === "Company Admin"),
      "Owner only",
      403,
    );
    if (b.action === "invite")
      return invite(s, email.parse(b.email), role, u.id);
    ensure(b.action === "member", "Unknown action");
    const userId = key.parse(b.userId),
      active = z.boolean().parse(b.active);
    const target = await tx.tenantMember.findUnique({
      where: { tenantId_userId: { userId, tenantId } },
    });
    ensure(
      target &&
        userId !== u.id &&
        (master || target.role !== "Company Owner") &&
        (owner || target.role !== "Company Admin"),
      "Cannot change this member",
      403,
    );
    if (
      target.role === "Company Owner" &&
      target.active &&
      (!active || role !== "Company Owner")
    ) {
      ensure(
        (await tx.tenantMember.count({
          where: { tenantId, role: "Company Owner", active: true },
        })) > 1,
        "Keep an active owner. Promote another member first.",
      );
    }
    const old = await membership(s, userId);
    ensure(
      !old || old.permissions.every((p) => a.permissions.includes(p)),
      "Cannot change a higher role",
      403,
    );
    const before =
      pol.limits.members !== undefined ? (await usage(s)).members : 0;
    await tx.tenantMember.update({
      where: { tenantId_userId: { userId, tenantId } },
      data: { active, role },
    });
    await checkLimit(s, pol, "members", before);
    await log(
      s,
      u.id,
      "Updated member",
      userId + " / " + role + " / " + active,
    );
    return { ok: true };
  });
}
export async function platform(req: Request) {
  const u = await staff();
  ensure(u?.platformRole, "Platform access required", 403);
  const b = await bodyOf(req);
  const superuser = u.platformRole === "SUPER_ADMIN";
  if (b.action === "end") {
    const jar = await cookies(),
      value = jar.get(supportCookie)?.value;
    if (value)
      await control.$transaction(async (tx) => {
        await tx.supportGrant.updateMany({
          where: { actorId: u.id, digest: digest(value) },
          data: { endedAt: new Date() },
        });
        await record(tx, u.id, "Support ended", "Manual exit");
      });
    jar.delete(supportCookie);
    return { ok: true };
  }
  if (b.action === "support") {
    ensure(
      superuser || u.platformRole === "SUPPORT_ADMIN",
      "Support access required",
      403,
    );
    const company = await resolveCompany(key.parse(b.slug));
    ensure(company, "Company unavailable", 404);
    const reason = z.string().trim().min(10).max(300).parse(b.reason),
      token = secret();
    await control.$transaction(async (tx) => {
      await tx.supportGrant.updateMany({
        where: { actorId: u.id, endedAt: null },
        data: { endedAt: new Date() },
      });
      await tx.supportGrant.create({
        data: {
          digest: digest(token),
          actorId: u.id,
          tenantId: company.id,
          reason,
          expiresAt: new Date(Date.now() + 15 * 60000),
        },
      });
      await record(tx, u.id, "Read-only support started", reason, company.id);
    });
    (await cookies()).set(supportCookie, token, {
      httpOnly: true,
      secure:
        new URL(req.url).protocol === "https:" ||
        process.env.AUTH_URL?.startsWith("https://"),
      sameSite: "strict",
      path: "/",
      maxAge: 900,
    });
    return { ok: true };
  }
  ensure(superuser, "Platform Super Admin required", 403);
  if (b.action === "bulkStatus") {
    const slugs = z.array(key).min(1).max(100).parse(b.slugs),
      status = z.enum(["ACTIVE", "SUSPENDED"]).parse(b.status),
      reason = z.string().trim().min(5).max(300).parse(b.reason);
    await control.$transaction(async (tx) => {
      const rows = await tx.tenant.findMany({ where: { slug: { in: slugs } } });
      ensure(rows.length === slugs.length, "Invalid selection");
      const ids = rows.map((x) => x.id);
      await tx.tenant.updateMany({
        where: { id: { in: ids } },
        data: { status, deleteAfter: null },
      });
      await tx.supportGrant.updateMany({
        where: { tenantId: { in: ids }, endedAt: null },
        data: { endedAt: new Date() },
      });
      await tx.platformEvent.createMany({
        data: rows.map((row) => ({
          tenantId: row.id,
          actorId: u.id,
          action: "Company status",
          detail: row.status + " → " + status + " · " + reason,
        })),
      });
    });
    return { ok: true };
  }
  if (b.action === "export") {
    await control.platformEvent.create({
      data: {
        actorId: u.id,
        action: "CSV export",
        detail:
          z.string().max(70).parse(b.name) +
          " · " +
          z.number().int().parse(b.count),
      },
    });
    return { ok: true };
  }
  if (b.action === "platformRole") {
    const role = z
      .enum(["SUPER_ADMIN", "SUPPORT_ADMIN", "FINANCE_ADMIN"])
      .nullable()
      .parse(b.role);
    const address = email.parse(b.email);
    ensure(address !== u.email, "Cannot change your own access");
    await control.$transaction(async (tx) => {
      // MySQL: lock super-admin rows to serialize role changes (replaces PG advisory lock).
      await tx.$queryRaw`SELECT id FROM \`User\` WHERE platformRole = 'SUPER_ADMIN' FOR UPDATE`;
      ensure(
        (await tx.user.count({
          where: {
            email: { not: address },
            active: true,
            platformRole: "SUPER_ADMIN",
          },
        })) > 0,
        "Keep an active Super Admin",
      );
      await tx.user.update({
        where: { email: address },
        data: { platformRole: role, sessionVersion: { increment: 1 } },
      });
      await record(
        tx,
        u.id,
        "Platform role changed",
        address + " / " + (role || "Removed"),
      );
    });
    return { ok: true };
  }
  if (b.action === "create") {
    const details = companySchema.parse(b),
      address = email.parse(b.owner);
    return control.$transaction(async (tx) => {
      const company = await tx.tenant.create({ data: details });
      await record(tx, u.id, "Company created", company.name, company.id);
      const s = await bind(tx, company);
      await tx.applicationSetting.create({
        data: {
          tenantId: company.id,
          key: "config",
          value: { brand: company.name },
        },
      });
      return invite(s, address, "Company Owner", u.id);
    });
  }
  const c = await control.tenant.findUnique({
    where: { slug: key.parse(b.slug) },
  });
  ensure(c, "Unknown company", 404);
  if (b.action === "owner") {
    ensure(c.status === "ACTIVE", "Activate the company first.");
    const address = email.parse(b.owner);
    return control.$transaction(async (tx) => {
      await record(tx, u.id, "Owner invitation", address, c.id);
      return invite(await bind(tx, c), address, "Company Owner", u.id);
    });
  }
  await control.$transaction(async (tx) => {
    if (b.action === "edit") {
      const { name, profile } = companySchema.parse(b);
      await tx.tenant.update({ where: { id: c.id }, data: { name, profile } });
      await record(tx, u.id, "Company updated", name, c.id);
    } else {
      ensure(b.action === "status", "Unknown operation");
      const status = z
        .enum(["ACTIVE", "SUSPENDED", "ARCHIVED"])
        .parse(b.status);
      const deleteAfter = b.deleteAfter
        ? z.coerce.date().parse(b.deleteAfter)
        : null;
      ensure(
        !deleteAfter ||
          (status === "ARCHIVED" && deleteAfter.getTime() > Date.now()),
        "Choose a future retention date for an archived company",
      );
      await tx.tenant.update({
        where: { id: c.id },
        data: { status, deleteAfter },
      });
      if (status !== "ACTIVE")
        await tx.supportGrant.updateMany({
          where: { tenantId: c.id, endedAt: null },
          data: { endedAt: new Date() },
        });
      await record(
        tx,
        u.id,
        "Company status · " + z.string().trim().min(5).max(300).parse(b.reason),
        status +
          (deleteAfter
            ? " / review deletion " + deleteAfter.toISOString()
            : ""),
        c.id,
      );
    }
  });
  return { ok: true };
}
