import { Prisma, PrismaClient, type Tenant } from "@prisma/client";
const g = globalThis as unknown as { prisma?: PrismaClient };
export const control =
  g.prisma ??
  (g.prisma = new PrismaClient({
    // Read the latest committed counters after waiting for a workspace row lock.
    transactionOptions: {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      maxWait: 15000,
      timeout: 30000,
    },
  }));
export type Tx = Prisma.TransactionClient;
export type Scope = { tx: Tx; tenantId: string; slug: string };
export class Fault extends Error {
  constructor(
    message: string,
    public code = 400,
  ) {
    super(message);
  }
}
export function ensure(v: unknown, message: string, code = 400): asserts v {
  if (!v) throw new Fault(message, code);
}
export function failure(e: unknown) {
  if (e instanceof Fault)
    return Response.json({ error: e.message }, { status: e.code });
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2002")
      return Response.json(
        { error: "This identifier is already in use." },
        { status: 409 },
      );
    if (e.code === "P2025")
      return Response.json({ error: "Record unavailable" }, { status: 404 });
  }
  console.error(
    "Workspace request rejected",
    e instanceof Prisma.PrismaClientKnownRequestError
      ? e.code
      : e instanceof Error
        ? e.name
        : "Unknown error",
  );
  return Response.json(
    { error: "Check the submitted fields and try again." },
    { status: 400 },
  );
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  ensure(
    !origin ||
      (URL.canParse(origin) &&
        new URL(origin).host === req.headers.get("host")),
    "Origin rejected",
    403,
  );
  ensure(
    req.headers.get("sec-fetch-site") !== "cross-site",
    "Origin rejected",
    403,
  );
}
export async function resolveCompany(slug: string) {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  return control.tenant.findFirst({
    where: { slug, status: "ACTIVE" },
    select: { id: true, slug: true, name: true },
  });
}
export type Company = Pick<Tenant, "id" | "slug" | "name">;
// MySQL has no row policies. Derive the scoped delegates from the schema so a
// newly added tenant table is covered too. Raw SQL must scope its own predicates.
const scopedModels = new Map(
  Prisma.dmmf.datamodel.models
    .filter((m) => m.fields.some((f) => f.name === "tenantId"))
    .map((m) => [
      m.name[0].toLowerCase() + m.name.slice(1),
      m.fields.filter((f) => f.kind === "object").map((f) => f.name),
    ]),
);

function tenantClient(tx: Tx, tenantId: string): Tx {
  return new Proxy(tx, {
    get(client, model) {
      const delegate = Reflect.get(client, model);
      const relations = typeof model === "string" && scopedModels.get(model);
      if (!relations) return delegate;
      return new Proxy(delegate, {
        get(target, operation) {
          const call = Reflect.get(target, operation);
          if (typeof call !== "function" || typeof operation !== "string")
            return call;
          return (input: Record<string, unknown> = {}) => {
            const args = { ...input };
            const creating = operation.startsWith("create");
            if (
              model === "auditLog" &&
              /^(update|delete|upsert)/.test(operation)
            )
              throw new Fault("Audit entries are read-only", 403);
            for (const key of ["data", "create", "update"]) {
              const data = args[key];
              if (!data) continue;
              for (const row of Array.isArray(data) ? data : [data]) {
                ensure(
                  (creating || key === "create"
                    ? row.tenantId === tenantId
                    : !("tenantId" in row)) &&
                    !relations.some((field) => field in row),
                  "Invalid workspace write",
                  403,
                );
              }
            }
            if (!creating) {
              const where = (args.where ?? {}) as Record<string, unknown>;
              // Keep unique selectors at the top level and intersect existing filters.
              args.where =
                where.tenantId === undefined || where.tenantId === tenantId
                  ? { ...where, tenantId }
                  : {
                      ...where,
                      AND: [
                        ...(Array.isArray(where.AND)
                          ? where.AND
                          : where.AND
                            ? [where.AND]
                            : []),
                        { tenantId },
                      ],
                    };
            }
            return call.call(target, args);
          };
        },
      });
    },
  });
}
// Only call after resolving a company through the control plane. Never use a request body as a scope.
export async function bind(tx: Tx, company: Company): Promise<Scope> {
  return {
    tx: tenantClient(tx, company.id),
    tenantId: company.id,
    slug: company.slug,
  };
}
export function scoped<T>(
  company: Company,
  run: (s: Scope) => Promise<T>,
  maintenance = false,
) {
  return control.$transaction(
    async (tx) => {
      if (!maintenance) {
        const found = await tx.tenant.findFirst({
          where: { id: company.id, slug: company.slug, status: "ACTIVE" },
          select: { id: true },
        });
        ensure(found, "Workspace unavailable", 404);
      }
      return run(await bind(tx, company));
    },
    { timeout: 60000, maxWait: 15000 },
  );
}
export async function sweep() {
  const companies = await control.tenant.findMany({
    select: { id: true, name: true, slug: true },
  });
  for (const c of companies)
    await scoped(
      c,
      ({ tx, tenantId }) =>
        tx.visualization.deleteMany({
          where: { tenantId, expiresAt: { lte: new Date() } },
        }),
      true,
    );
}
