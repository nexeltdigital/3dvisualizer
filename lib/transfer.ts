import { z } from "zod";
import { randomBytes, randomUUID } from "node:crypto";
import { bodyOf } from "./administration";
import { masterAccess } from "./master";
import { ensure, resolveCompany, scoped } from "./tenant";
import { readCatalog, writeProduct, writeRoom, samples } from "./db";
import { roomAssets, productAssets } from "./assets";
import { policy, lock, gate, checkLimit } from "./policy";
import { endpoint } from "./permissions";
import { log } from "./access";
import type { Room, Product } from "./types";
export async function transfer(req: Request, slug: string) {
  const b = z
    .object({
      id: z.string().min(1).max(90),
      source: z.string(),
      kind: z.enum(["product", "room"]),
      licensed: z.literal(true),
      library: z.boolean().optional(),
    })
    .parse(await bodyOf(req));
  const dest = await resolveCompany(slug);
  ensure(dest, "Destination unavailable", 404);
  const actor = await masterAccess(
    dest,
    "Licensed " + b.kind + " copy from " + b.source + " / " + b.id,
  );
  const read = async () => {
    if (b.library) {
      const item = samples.find((x) => x.id === b.id);
      ensure(b.kind === "room" && item, "Unknown sample");
      return { item, files: [] };
    }
    const source = await resolveCompany(b.source);
    ensure(
      source && source.id !== dest.id,
      "Choose a different active customer",
    );
    await masterAccess(source, "Licensed copy to " + slug + " / " + b.id);
    return scoped(source, async (s) => {
      gate(await policy(s), "export", true);
      const { rooms, products } = await readCatalog(
        s,
        true,
        b.kind === "room"
          ? { rooms: { id: b.id }, omitProducts: true }
          : { products: { sku: b.id }, omitRooms: true },
      );
      const item = b.kind === "room" ? rooms[0] : products[0];
      ensure(item, "Missing record", 404);
      const urls = "sku" in item ? productAssets(item) : roomAssets(item);
      const files = [];
      for (const src of new Set(urls)) {
        if (!src?.startsWith("/api/")) continue;
        const prefix = endpoint(s.slug, "media") + "/";
        ensure(src.startsWith(prefix), "Invalid file reference");
        const data = await s.tx.media.findFirstOrThrow({
          where: { tenantId: s.tenantId, id: src.slice(prefix.length) },
          select: {
            data: true,
            name: true,
            width: true,
            height: true,
            mime: true,
          },
        });
        files.push({ src, data });
      }
      return { item, files };
    });
  };
  const { item, files } = await read();
  return scoped(dest, async (s) => {
    await lock(s);
    const p = await policy(s);
    gate(p, b.kind, true);
    let raw = JSON.stringify(item);
    for (const { src, data } of files) {
      gate(p, "media", true);
      const id = randomBytes(24).toString("hex");
      await s.tx.media.create({ data: { ...data, id, tenantId: s.tenantId } });
      raw = raw.replaceAll(
        JSON.stringify(src),
        JSON.stringify(endpoint(slug, "media") + "/" + id),
      );
    }

    const id = "copy-" + randomUUID();
    if (b.kind === "room") {
      const room = JSON.parse(raw) as Room;
      await writeRoom(
        { ...room, id, slug: id, defaultProduct: undefined, published: false },
        s,
      );
      await checkLimit(s, p, "rooms");
    } else {
      const product = JSON.parse(raw) as Product;
      await writeProduct(
        { ...product, sku: id, slug: id, published: false },
        s,
      );
      await checkLimit(s, p, "products");
    }
    await checkLimit(s, p, "storage");
    await log(
      s,
      actor.id,
      "Master · licensed " + b.kind + " copy",
      b.source + "/" + b.id + " → " + id,
    );
    return { id };
  });
}
