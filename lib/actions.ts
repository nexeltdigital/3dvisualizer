import {
  gate,
  lock,
  policy,
  checkLimit,
  usage,
  reserveAI,
  storageBytes,
  setting,
  put,
} from "./policy";
import { masterAccess } from "./master";
import { randomBytes } from "node:crypto";
import { parse } from "csv-parse/sync";
import sharp from "sharp";
import { z } from "zod";
import { checkFiles, productAssets, roomAssets } from "./assets";
import { authorize, log, requireGrant, membership } from "./access";
import {
  resolveCompany,
  scoped,
  sameOrigin,
  ensure,
  failure,
  type Scope,
} from "./tenant";
import { readCatalog, settings, writeProduct, writeRoom, json } from "./db";
import { endpoint, type Access } from "./permissions";
import { limited } from "./rate";
import {
  productSchema,
  roomSchema,
  shareSchema,
  enquirySchema,
  configSchema,
} from "./validation";
import type { Product } from "./types";
export async function read(req: Request, max: number) {
  const reader = req.body?.getReader(),
    chunks: Buffer[] = [];
  let total = 0;
  if (reader)
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > max) {
        await reader.cancel();
        ensure(false, "Upload too large", 413);
      }
      chunks.push(Buffer.from(value));
    }
  return Buffer.concat(chunks);
}
export async function inspect(slug: string, action: string, master = false) {
  try {
    const c = await resolveCompany(slug);
    ensure(c, "Workspace unavailable", 404);
    const a = master ? await masterAccess(c, action) : await authorize(c);
    const result = await scoped(c, async (s) => {
      const { tenantId, tx } = s;
      gate(await policy(s), action, master);
      switch (action) {
        case "products":
          return (await readCatalog(s, true, { omitRooms: true })).products;
        case "rooms":
          return (await readCatalog(s, true, { omitProducts: true })).rooms;
        case "analytics":
          requireGrant(a, "analytics");
          return {
            products: await tx.product.count({ where: { tenantId } }),
            rooms: await tx.roomScene.count({ where: { tenantId } }),
            enquiries: await tx.enquiry.count({ where: { tenantId } }),
            shares: await tx.visualization.count({
              where: { tenantId, expiresAt: { gt: new Date() } },
            }),
          };
        case "export":
          requireGrant(a, "export");
          return readCatalog(s, true);
        default:
          ensure(false, "Unknown resource", 404);
      }
    });
    return Response.json(result, {
      headers: { "Cache-Control": "private,no-store" },
    });
  } catch (e) {
    return failure(e);
  }
}
async function validateInline(urls: (string | undefined)[]) {
  for (const url of new Set(urls)) {
    if (!url?.startsWith("data:")) continue;
    const file = sharp(Buffer.from(url.split(",")[1], "base64"), {
      limitInputPixels: 17000000,
      failOn: "error",
    });
    const meta = await file.metadata();
    ensure(
      ["png", "jpeg", "webp"].includes(meta.format) &&
        url.startsWith("data:image/" + meta.format + ";") &&
        (meta.pages ?? 1) === 1,
      "Invalid image",
    );
    await file.resize(1, 1).raw().toBuffer();
  }
}
export async function handle(
  req: Request,
  slug: string,
  action: string,
  master = false,
) {
  try {
    sameOrigin(req);
    const c = await resolveCompany(slug);
    ensure(c, "Workspace unavailable", 404);
    const publicAction = ["share", "analyze", "enquiry"].includes(action);
    ensure(
      !limited(req.headers, c.id + ":" + action, publicAction ? 12 : 180),
      "Too many requests",
      429,
    );
    const actor = master
      ? await masterAccess(c, action)
      : publicAction
        ? null
        : await authorize(c);
    await scoped(c, async (s) =>
      gate(await policy(s), action, master, publicAction && !master),
    );
    if (action === "analyze" || action === "media") {
      if (action === "media" && actor) requireGrant(actor, "media", "create");
      const limit = (await scoped(c, settings)).uploadMB * 1048576;
      const body = await read(req, limit + 8192);
      const form = await new Response(new Uint8Array(body), {
        headers: { "Content-Type": req.headers.get("content-type") || "" },
      }).formData();
      const file = form.get("file");
      ensure(
        file instanceof File && file.size <= limit,
        "File missing or too large",
        413,
      );
      const original = Buffer.from(await file.arrayBuffer());
      const img = sharp(original, {
        limitInputPixels: 32000000,
        failOn: "error",
      });
      const meta = await img.metadata();
      ensure(
        ["png", "jpeg", "webp"].includes(meta.format) &&
          file.type === "image/" + meta.format &&
          (meta.pages ?? 1) === 1,
        "Invalid image",
      );
      const data = await img
        .rotate()
        .resize({
          width: 4096,
          height: 4096,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 95 })
        .toBuffer();
      if (action === "media" && actor) {
        const id = randomBytes(24).toString("hex");
        await scoped(c, async (s) => {
          await lock(s);
          const p = await policy(s);
          gate(p, "media", master);
          await s.tx.media.create({
            data: {
              tenantId: s.tenantId,
              id,
              name: file.name.slice(0, 150),
              width: meta.width,
              height: meta.height,
              mime: "image/webp",
              data: new Uint8Array(data),
              original: new Uint8Array(original),
              originalMime: file.type,
            },
          });
          await checkLimit(s, p, "storage");
          await log(s, actor.id, "Uploaded media", file.name);
        });
        return Response.json({ src: endpoint(slug, "media") + "/" + id });
      }
      let surfaces = [],
        warning = "";
      try {
        if (!(await scoped(c, reserveAI))) throw Error("Use manual editor");
        const f = new FormData();
        f.append(
          "file",
          new Blob([new Uint8Array(data)], { type: "image/webp" }),
          "room.webp",
        );
        const res = await fetch(
          (process.env.AI_URL || "http://127.0.0.1:8061") + "/analyze",
          { method: "POST", body: f, signal: AbortSignal.timeout(90000) },
        );
        if (!res.ok) throw Error();
        surfaces = (await res.json()).surfaces;
      } catch {
        warning = "Analysis unavailable. Trace the surface manually.";
      }
      return Response.json(
        {
          image: "data:image/webp;base64," + data.toString("base64"),
          surfaces,
          warning,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const body = JSON.parse(
      (await read(req, action === "enquiry" ? 12000 : 30000000)).toString(),
    );
    if (action === "share" || action === "room")
      await validateInline(
        roomAssets(roomSchema.parse(action === "room" ? body : body.room)),
      );
    const result = await scoped(c, async (s) => {
      const { tx, tenantId } = s;
      await lock(s);
      const pol = await policy(s);
      gate(pol, action, master, publicAction && !master);
      if (action === "taxonomy" || action === "delete") {
        if (body.kind === "room" || body.table === "Room categories")
          gate(pol, "room", master);
        else if (action === "taxonomy" || body.kind === "product")
          gate(pol, "product", master);
      }
      if (action === "enquiry") {
        const lead = enquirySchema.parse(body);
        ensure(
          await tx.product.count({
            where: { sku: lead.sku, tenantId, published: true },
          }),
          "Unknown product",
        );
        await tx.enquiry.create({ data: { ...lead, tenantId } });
      } else if (action === "share") {
        const { room, design } = shareSchema.parse(body);
        await checkFiles(s, roomAssets(room), true);
        const skus = Array.from(
          new Set(Object.values(design).map((x) => x.sku)),
        );
        ensure(
          (await tx.product.count({
            where: { tenantId, published: true, sku: { in: skus } },
          })) === skus.length,
          "Unavailable products",
        );
        const id = randomBytes(24).toString("hex");
        const cfg = await settings(s);
        await tx.visualization.create({
          data: {
            tenantId,
            id,
            scene: json(room),
            expiresAt: new Date(Date.now() + cfg.retention * 86400000),
          },
        });
        await tx.visualizationSurface.createMany({
          data: Object.entries(design).map(([surface, f]) => ({
            tenantId,
            visualizationId: id,
            surface,
            finish: json(f),
          })),
        });
        await checkLimit(s, pol, "storage");
        return { id };
      } else {
        ensure(actor && !actor.support, "No write access", 403);
        const a = actor.master ? actor : await membership(s, actor.id);
        ensure(a, "Access revoked", 403);
        const meter =
          action === "room"
            ? "rooms"
            : action === "product" || action === "import"
              ? "products"
              : null;
        const before =
          meter && pol.limits[meter] !== undefined
            ? (await usage(s))[meter]
            : 0;
        const previous =
          action === "room" && pol.limits.storage !== undefined
            ? (await storageBytes(s)) / 1048576
            : 0;
        await mutate(s, a, action, body);
        if (action === "room") await checkLimit(s, pol, "storage", previous);
        if (meter) await checkLimit(s, pol, meter, before);
      }
      return { ok: true };
    });
    return Response.json(result);
  } catch (e) {
    if (e instanceof z.ZodError)
      return Response.json(
        {
          error: e.issues
            .slice(0, 3)
            .map((i) => i.path.join(".") + " " + i.message)
            .join(" · "),
        },
        { status: 400 },
      );
    return failure(e);
  }
}
async function store(s: Scope, a: Access, p: Product) {
  const existing = await s.tx.product.findUnique({
    where: { tenantId_sku: { tenantId: s.tenantId, sku: p.sku } },
  });
  requireGrant(a, "products", existing ? "edit" : "create");
  if (p.published || existing?.published) requireGrant(a, "publish");
  await checkFiles(s, productAssets(p));
  await writeProduct(p, s);
}
async function mutate(
  s: Scope,
  a: Access,
  action: string,
  body: Record<string, unknown>,
) {
  const { tenantId, tx } = s;
  let subject = String(body.name || body.id || "");
  if (action === "bulk") {
    requireGrant(a, "products", "edit", "publish");
    const { skus, published } = z
      .object({
        skus: z.array(z.string()).min(1).max(500),
        published: z.boolean(),
      })
      .parse(body);
    const updated = await tx.product.updateMany({
      where: { tenantId, sku: { in: skus } },
      data: { published },
    });
    ensure(
      updated.count === new Set(skus).size,
      "Some products are unavailable",
    );
    subject = (published ? "Published " : "Unpublished ") + skus.join(",");
  } else if (action === "product") {
    await store(s, a, productSchema.parse(body));
  } else if (action === "room") {
    const room = roomSchema.parse(body);
    const old = await tx.roomScene.findUnique({
      where: { tenantId_id: { tenantId, id: room.id } },
    });
    requireGrant(a, "rooms", old ? "edit" : "create");
    if (room.published || old?.published) requireGrant(a, "publish");
    await checkFiles(s, roomAssets(room));
    await writeRoom(room, s);
  } else if (action === "import") {
    requireGrant(a, "products", "import");
    const rows = parse(z.string().parse(body.csv), {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
      max_record_size: 15000,
    }) as Record<string, string>[];
    ensure(
      rows.length && rows.length <= 500,
      "Import between 1 and 500 products",
    );
    for (const r of rows)
      await store(
        s,
        a,
        productSchema.parse({
          ...r,
          width: +r.width,
          height: +r.height,
          thickness: +r.thickness,
          textures: r.textures.split("|"),
          application: r.application.split("|"),
          published: r.published === "true",
          price: r.price ? +r.price : undefined,
          url: r.url || undefined,
        }),
      );
    subject = String(rows.length);
  } else if (action === "taxonomy") {
    const name = z.string().trim().min(1).max(100).parse(body.name),
      old = body.old ? String(body.old) : name;
    requireGrant(
      a,
      body.table === "Room categories" ? "rooms" : "products",
      body.old ? "edit" : "create",
    );
    const args = {
      where: { tenantId_name: { tenantId, name: old } },
      create: { tenantId, name },
      update: { name },
    };
    if (body.table === "Brands") await tx.brand.upsert(args);
    else if (body.table === "Collections") await tx.collection.upsert(args);
    else if (body.table === "Product categories")
      await tx.category.upsert(args);
    else if (body.table === "Room categories")
      await tx.roomCategory.upsert(args);
    else ensure(false, "Unknown taxonomy");
  } else if (action === "config") {
    const cfg = configSchema.parse(body),
      prev = await settings(s);
    requireGrant(a, "branding");
    if (!a.permissions.includes("settings"))
      ensure(
        cfg.uploadMB === prev.uploadMB &&
          cfg.retention === prev.retention &&
          JSON.stringify(cfg.origins) === JSON.stringify(prev.origins),
        "Settings permission required",
        403,
      );
    await checkFiles(s, [cfg.logo]);
    if (JSON.stringify(cfg.origins) !== JSON.stringify(prev.origins))
      ensure(
        !(await policy(s)).disabled.includes("embed"),
        "Embedding disabled",
        403,
      );
    const value = json(cfg);
    await tx.applicationSetting.upsert({
      where: { tenantId_key: { tenantId, key: "config" } },
      update: { value },
      create: { tenantId, key: "config", value },
    });
    subject = cfg.brand;
  } else if (action === "delete") {
    const id = String(body.id);
    requireGrant(a, "delete");
    if (body.kind === "product") {
      requireGrant(a, "products");
      await tx.enquiry.updateMany({
        where: { tenantId, sku: id },
        data: { sku: null },
      });
      await tx.roomScene.updateMany({
        where: { tenantId, defaultProduct: id },
        data: { defaultProduct: null },
      });
      await tx.product.delete({
        where: { tenantId_sku: { tenantId, sku: id } },
      });
    } else if (body.kind === "room") {
      requireGrant(a, "rooms");
      await tx.roomScene.delete({ where: { tenantId_id: { tenantId, id } } });
    } else if (body.kind === "share") {
      requireGrant(a, "leads");
      await tx.visualization.delete({ where: { tenantId, id } });
    } else if (body.kind === "enquiry") {
      requireGrant(a, "leads");
      await tx.enquiry.delete({ where: { tenantId, id } });
      const crm = await setting<Record<string, unknown>>(s, "crm", {});
      if (Object.hasOwn(crm, id)) {
        delete crm[id];
        await put(s, "crm", crm);
      }
    } else ensure(false, "Unknown record");
  } else ensure(false, "Unknown route", 404);
  await log(
    s,
    a.id,
    a.master ? "Master · " + action : action,
    [body.sku || body.id || body.table, subject].filter(Boolean).join(" / "),
  );
}
