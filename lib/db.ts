import { Prisma } from "@prisma/client";
import type { Product, Room, Surface, Config, Catalog } from "./types";
import { publishedRoom } from "./types";
import { loft, products } from "./sample";
import scenes from "./rooms.json";
import { type Scope, scoped, resolveCompany, ensure } from "./tenant";
import { DEFAULT } from "./permissions";
export const defaults: Config = {
  brand: "Forma",
  origins: [],
  retention: 7,
  uploadMB: 12,
};
export const samples = [loft, ...(scenes as unknown as Room[])];
export const json = (v: unknown) =>
  JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue;
const key = (tenantId: string, name: string) => ({
  where: { tenantId_name: { tenantId, name } },
  create: { tenantId, name },
  update: {},
});
export async function writeProduct(p: Product, { tenantId, tx }: Scope) {
  const { sku, brand, category, collection, textures, ...rest } = p;
  const brandId = (await tx.brand.upsert(key(tenantId, brand))).id;
  const categoryId = (await tx.category.upsert(key(tenantId, category))).id;
  const collectionId = (await tx.collection.upsert(key(tenantId, collection)))
    .id;
  const data = {
    ...rest,
    brandId,
    categoryId,
    collectionId,
    price: p.price ?? null,
    url: p.url || null,
    normal: p.normal || null,
    roughness: p.roughness || null,
  };
  await tx.product.upsert({
    where: { tenantId_sku: { tenantId, sku } },
    create: { ...data, tenantId, sku },
    update: data,
  });
  await tx.productTexture.deleteMany({ where: { tenantId, sku } });
  await tx.productTexture.createMany({
    data: textures.map((src, position) => ({ tenantId, sku, src, position })),
  });
}
export async function writeRoom(r: Room, { tenantId, tx }: Scope) {
  const { category, surfaces, id, panorama, ...rest } = r;
  const categoryId = (await tx.roomCategory.upsert(key(tenantId, category))).id;
  const data = {
    ...rest,
    defaultProduct: r.defaultProduct || null,
    description: r.description ?? "",
    thumbnail: r.thumbnail || null,
    categoryId,
  };
  await tx.roomScene.upsert({
    where: { tenantId_id: { tenantId, id } },
    create: { ...data, tenantId, id },
    update: data,
  });
  await tx.roomSurface.deleteMany({ where: { tenantId, roomId: id } });
  for (const [
    position,
    { id: key, name, mask, shadow, occlusion, lighting, ...geometry },
  ] of surfaces.entries()) {
    const surface = await tx.roomSurface.create({
      data: {
        tenantId,
        key,
        name,
        roomId: id,
        position,
        geometry: json(geometry),
      },
    });
    const data = Object.entries({ mask, shadow, occlusion, lighting }).flatMap(
      ([kind, src]) =>
        src ? [{ src, kind, surfaceId: surface.id, tenantId }] : [],
    );
    if (data.length) await tx.surfaceMask.createMany({ data });
  }
}
export async function settings({ tx, tenantId }: Scope) {
  const c = await tx.applicationSetting.findUnique({
    where: { tenantId_key: { tenantId, key: "config" } },
  });
  return { ...defaults, ...(c?.value as Partial<Config>) };
}
export async function config(slug = DEFAULT) {
  if (!process.env.DATABASE_URL) return defaults;
  const company = await resolveCompany(slug);
  return company ? scoped(company, settings) : defaults;
}
export async function catalog(): Promise<Catalog> {
  if (!process.env.DATABASE_URL)
    return { products, rooms: samples, config: defaults };
  const c = await resolveCompany(DEFAULT);
  ensure(c, "Workspace unavailable", 404);
  return scoped(c, (s) => readCatalog(s));
}
export type PageFilters = {
  products?: Prisma.ProductWhereInput;
  rooms?: Prisma.RoomSceneWhereInput;
  take?: number;
  skip?: number;
  sort?: Prisma.ProductOrderByWithRelationInput[];
  omitRooms?: boolean;
  omitProducts?: boolean;
};
export async function readCatalog(
  scope: Scope,
  admin = false,
  filter: PageFilters = {},
): Promise<Catalog> {
  const { tx: db, tenantId } = scope;
  const where = admin ? { tenantId } : { tenantId, published: true };
  const [ps, rs, cfg] = await Promise.all([
    db.product.findMany({
      where: { ...filter.products, ...where },
      take: filter.omitProducts ? 0 : filter.take,
      skip: filter.skip,
      orderBy: filter.sort ?? [
        { featured: "desc" },
        { displayOrder: "asc" },
        { sku: "asc" },
      ],
      include: {
        brand: true,
        category: true,
        collection: true,
        textures: { orderBy: { position: "asc" } },
      },
    }),
    db.roomScene.findMany({
      where: { ...filter.rooms, ...where },
      take: filter.omitRooms ? 0 : filter.take,
      skip: filter.skip,
      orderBy: [
        { featured: "desc" },
        { displayOrder: "asc" },
        { createdAt: "asc" },
      ],
      include: {
        category: true,
        surfaces: { orderBy: { position: "asc" }, include: { masks: true } },
      },
    }),
    settings(scope),
  ]);
  return {
    config: cfg,
    products: ps.map(
      ({
        tenantId,
        brandId,
        categoryId,
        collectionId,
        createdAt,
        updatedAt,
        brand,
        category,
        collection,
        textures,
        url,
        price,
        normal,
        roughness,
        ...p
      }) => ({
        ...p,
        application: Array.isArray(p.application)
          ? (p.application as string[])
          : [],
        slug: p.slug ?? undefined,
        brand: brand.name,
        category: category.name,
        collection: collection.name,
        textures: textures.map((t) => t.src),
        url: url ?? undefined,
        price: price ?? undefined,
        normal: normal ?? undefined,
        roughness: roughness ?? undefined,
      }),
    ),
    rooms: rs
      .map((r) => ({
        id: r.id,
        name: r.name,
        image: r.image,
        description: r.description,
        slug: r.slug ?? undefined,
        imageWidth: r.imageWidth ?? undefined,
        imageHeight: r.imageHeight ?? undefined,
        defaultProduct: r.defaultProduct ?? undefined,
        featured: r.featured,
        displayOrder: r.displayOrder,
        category: r.category.name,
        published: r.published,
        thumbnail: r.thumbnail ?? undefined,
        surfaces: r.surfaces.map(
          (s) =>
            ({
              ...(s.geometry as object),
              id: s.key,
              name: s.name,
              ...Object.fromEntries(s.masks.map((m) => [m.kind, m.src])),
            }) as Surface,
        ),
      }))
      .map((r) => (admin ? r : publishedRoom(r, cfg)))
      .filter((r) => admin || r.surfaces.length),
  };
}
