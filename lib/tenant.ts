import { Prisma, PrismaClient, type Tenant } from "@prisma/client";
const g = globalThis as unknown as { prisma?: PrismaClient };
export const control = g.prisma ?? (g.prisma = new PrismaClient());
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
    e instanceof Error ? e.name : "Unknown error",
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
// Only call after resolving a company through the control plane. Never use a request body as a scope.
export async function bind(tx: Tx, company: Company): Promise<Scope> {
  await tx.$executeRaw`SET LOCAL ROLE forma_workspace`;
  await tx.$queryRaw`SELECT set_config('forma.tenant_id',${company.id},true)`;
  return { tx, tenantId: company.id, slug: company.slug };
}
export function scoped<T>(
  company: Company,
  run: (s: Scope) => Promise<T>,
  maintenance = false,
) {
  return control.$transaction(
    async (tx) => {
      if (!maintenance) {
        const found = await tx.$queryRaw<
          { id: string }[]
        >`SELECT id FROM "Tenant" WHERE id=${company.id} AND slug=${company.slug} AND status='ACTIVE' FOR SHARE`;
        ensure(found.length, "Workspace unavailable", 404);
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
