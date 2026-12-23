import { resolveTxt } from "node:dns/promises";
type Domain = { host: string; token: string; verifiedAt?: string };
import { z } from "zod";
import { randomUUID } from "node:crypto";
import {
  control,
  resolveCompany,
  ensure,
  scoped,
  type Company,
} from "./tenant";
import { masterActor, masterAccess } from "./master";
import { bodyOf } from "./administration";
import { samples, json } from "./db";
import {
  agreement,
  offer,
  rules,
  receipt,
  globalSchema,
  baseGlobal,
  type Rules,
  type Receipt,
  type Plan,
  type Global,
} from "./offers";
import { setting, put, policy, usage, lock } from "./policy";
import { log } from "./access";
const reason = z.string().trim().min(5).max(300);
export async function systemData() {
  const records = await control.masterSetting.findMany({
    orderBy: { updatedAt: "desc" },
  });
  return {
    global:
      (records.find((r) => r.key === "global")?.value as Global) || baseGlobal,
    plans: records
      .filter((r) => r.key.startsWith("plan:"))
      .map((r) => r.value as Plan),
  };
}
export async function optionsFor() {
  const list = await control.tenant.findMany({
    where: { status: "ACTIVE" },
    orderBy: { name: "asc" },
  });
  return Promise.all(
    list.map((c) =>
      scoped(c, async (s) => {
        const profile = c.profile as Record<string, string>;
        const owner = await s.tx.tenantMember.findFirst({
          where: { tenantId: s.tenantId, active: true, role: "Company Owner" },
          select: { user: { select: { email: true } } },
        });
        return {
          slug: c.slug,
          name: c.name,
          id: c.id,
          logo: profile.logo,
          search: [profile.email, profile.website, owner?.user.email].join(" "),
          state: (await policy(s)).state,
        };
      }),
    ),
  );
}
export async function centerData(c: Company) {
  const { plans } = await systemData();
  const row = await control.tenant.findUniqueOrThrow({ where: { id: c.id } });
  return scoped(c, async (s) => ({
    domains: await setting<Domain[]>(s, "domains", []),
    templates: (
      await s.tx.masterSetting.findMany({
        where: { key: { startsWith: "template:" } },
      })
    ).map((t) => ({ key: t.key, flags: t.value as Rules["flags"] })),
    leads: await setting<
      Record<string, { stage: string; assignee: string; notes: string }>
    >(s, "crm", {}),
    agents: (
      await s.tx.tenantMember.findMany({
        where: { tenantId: s.tenantId, active: true },
        select: { user: { select: { email: true } } },
      })
    ).map((x) => x.user.email),
    samples: samples.map((x) => ({ id: x.id, name: x.name })),
    plans,
    profile: row.profile as Record<string, string>,
    company: c.name,
    policy: await policy(s),
    usage: await usage(s),
    receipts: await setting<Receipt[]>(s, "receipts", []),
    history: await setting<
      {
        at: string;
        by: string;
        action: string;
        reason: string;
        value: unknown;
      }[]
    >(s, "history", []),
    logs: await s.tx.auditLog.findMany({
      where: { tenantId: c.id },
      take: 150,
      orderBy: { createdAt: "desc" },
      select: {
        createdAt: true,
        action: true,
        target: true,
        actorId: true,
        requestId: true,
      },
    }),
  }));
}
export type CenterData = Awaited<ReturnType<typeof centerData>>;
export async function changes(req: Request, slug: string) {
  const actor = await masterActor(),
    b = await bodyOf(req),
    why = reason.parse(b.reason),
    action = z
      .enum([
        "plan",
        "archivePlan",
        "global",
        "subscription",
        "access",
        "receipt",
        "sessions",
        "domains",
        "template",
        "lead",
        "copyFlags",
      ])
      .parse(b.action);
  if (action === "plan" || action === "archivePlan" || action === "global") {
    ensure(slug === "platform", "Use platform scope");
    return control.$transaction(async (tx) => {
      // Acquire the same row lock even on the first edit of an empty installation.
      await tx.$executeRaw`INSERT INTO MasterSetting (\`key\`, value, updatedAt)
        VALUES ('global', ${JSON.stringify(baseGlobal)}, UTC_TIMESTAMP(3))
        ON DUPLICATE KEY UPDATE \`key\` = 'global'`;
      let key = "global",
        value: Global | Plan;
      if (action === "global") value = globalSchema.parse(b.value);
      else {
        const existing = b.key
          ? await tx.masterSetting.findUniqueOrThrow({
              where: { key: z.string().startsWith("plan:").parse(b.key) },
            })
          : null;
        const prev = existing?.value as Plan | undefined;
        if (action === "archivePlan") {
          ensure(prev, "Unknown plan");
          key = prev.key;
          value = { ...prev, archived: true };
        } else {
          const family = prev?.family || randomUUID();
          const version =
            1 +
            (await tx.masterSetting.count({
              where: { key: { startsWith: "plan:" + family + ":" } },
            }));
          key = "plan:" + family + ":" + version;
          value = {
            ...offer.parse(b.value),
            key,
            family,
            version,
            archived: false,
          };
        }
      }
      await tx.masterSetting.upsert({
        where: { key },
        create: { key, value: json(value) },
        update: { value: json(value) },
      });
      await tx.platformEvent.create({
        data: {
          actorId: actor.id,
          action,
          detail: JSON.stringify({ key, reason: why, value }),
        },
      });
      return { ok: true, key };
    });
  }
  const company = await resolveCompany(slug);
  ensure(company, "Company unavailable", 404);
  await masterAccess(company, action + " · " + why);
  if (action === "template") {
    const name = z.string().trim().min(2).max(60).parse(b.value);
    const flags = (await scoped(company, policy)).rules.flags;
    await control.$transaction(async (tx) => {
      await tx.masterSetting.create({
        data: { key: "template:" + name, value: json(flags) },
      });
      await tx.platformEvent.create({
        data: {
          actorId: actor.id,
          tenantId: company.id,
          action: "Saved feature template",
          detail: name + " · " + why,
        },
      });
    });
    return { ok: true };
  }
  if (action === "copyFlags") {
    const source = await resolveCompany(z.string().parse(b.value));
    ensure(source && source.id !== company.id, "Select another company");
    await masterAccess(source, "Copy overrides to " + slug);
    const flags = (await scoped(source, policy)).rules.flags;
    await scoped(company, async (s) => {
      await lock(s);
      const current = (await policy(s)).rules;
      await put(s, "access", { ...current, flags });
      await log(
        s,
        actor.id,
        "Master · copied feature overrides",
        source.slug + " · " + why,
      );
    });
    return { ok: true };
  }
  if (action === "lead") {
    const { id, ...lead } = z
      .object({
        id: z.string().min(1),
        stage: z.enum(["New", "Contacted", "Qualified", "Won", "Closed"]),
        notes: z.string().max(3000),
        assignee: z.string(),
      })
      .parse(b.value);
    return scoped(company, async (s) => {
      await lock(s);
      const { tx, tenantId } = s;
      ensure(
        await tx.enquiry.count({ where: { tenantId, id } }),
        "Enquiry unavailable",
        404,
      );
      if (lead.assignee)
        ensure(
          await tx.tenantMember.count({
            where: { tenantId, active: true, user: { email: lead.assignee } },
          }),
          "Unknown member",
        );
      const crm = await setting(s, "crm", {});
      await put(s, "crm", { ...crm, [id]: lead });
      await log(
        s,
        actor.id,
        "Master · enquiry " + lead.stage,
        id + " · " + why,
      );
      return { ok: true };
    });
  }
  if (action === "domains") {
    const { host, mode } = z
      .object({
        host: z
          .string()
          .toLowerCase()
          .max(220)
          .regex(/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/),
        mode: z.enum(["add", "verify", "remove"]),
      })
      .parse(b.value);
    let answers: string[] = [];
    if (mode === "verify")
      answers = await resolveTxt("_forma." + host)
        .then((rows) => rows.map((r) => r.join("")))
        .catch(() => []);
    return scoped(company, async (s) => {
      await lock(s);
      const pol = await policy(s);
      const domains = await setting<Domain[]>(s, "domains", []),
        row = domains.find((x) => x.host === host);
      if (mode === "add") {
        ensure(!pol.disabled.includes("domains"), "Domains disabled", 403);
        ensure(!row, "Domain already registered", 409);
        ensure(
          domains.length < (pol.limits.domains ?? Infinity),
          "Domain limit exceeded",
          409,
        );
        domains.push({ host, token: "forma=" + randomUUID() });
      } else {
        ensure(row, "Domain unavailable");
        if (mode === "verify") {
          ensure(!pol.disabled.includes("domains"), "Domains disabled", 403);
          ensure(
            answers.includes(row.token),
            "TXT record has not been verified",
          );
          row.verifiedAt = new Date().toISOString();
        } else domains.splice(domains.indexOf(row), 1);
      }
      await put(s, "domains", domains);
      await log(s, actor.id, "Master · domain " + mode, host + " · " + why);
      return { ok: true };
    });
  }
  if (action === "sessions") {
    const users = await scoped(company, (s) =>
      s.tx.tenantMember.findMany({
        where: { tenantId: company.id },
        select: { userId: true },
      }),
    );
    return control.$transaction(async (tx) => {
      const result = await tx.user.updateMany({
        where: { id: { in: users.map((m) => m.userId) }, platformRole: null },
        data: { sessionVersion: { increment: 1 } },
      });
      await tx.platformEvent.create({
        data: {
          actorId: actor.id,
          tenantId: company.id,
          action: "Revoked non-platform member sessions",
          detail: why,
        },
      });
      return { ok: true, count: result.count };
    });
  }
  return scoped(company, async (s) => {
    await lock(s);
    const history = await setting<unknown[]>(s, "history", []);
    let value;
    if (action === "subscription") {
      value = agreement.parse(b.value);
      const plan = await s.tx.masterSetting.findUnique({
        where: { key: value.plan },
      });
      ensure(
        plan?.key.startsWith("plan:") &&
          (!(plan.value as Plan).archived ||
            (await policy(s)).agreement?.plan === plan.key),
        "Select an available plan",
      );
      await put(s, "subscription", value);
    } else if (action === "access") {
      value = rules.parse(b.value);
      await put(s, "access", value);
    } else {
      value = receipt.parse(b.value);
      ensure(
        value.date <= new Date().toISOString().slice(0, 10),
        "Future payment",
      );
      const rows = await setting<Receipt[]>(s, "receipts", []);
      const ref = value.reference.toLowerCase();
      ensure(
        !rows.some((r) => r.reference.toLowerCase() === ref),
        "Payment reference already recorded",
        409,
      );
      await put(s, "receipts", [value, ...rows]);
    }
    await put(s, "history", [
      {
        at: new Date().toISOString(),
        by: actor.id,
        action,
        reason: why,
        value,
      },
      ...history,
    ]);
    await log(s, actor.id, "Master · " + action, why);
    return { ok: true };
  });
}
