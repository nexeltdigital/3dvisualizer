import type { Surface3, Look } from "./model";
import type { Product } from "../types";
export function estimate(
  surfaces: Surface3[],
  look: Look,
  products: Product[],
  waste: number,
  pack: number,
) {
  return surfaces.flatMap((s) => {
    const coat = look[s.id],
      product = products.find((p) => p.sku === (coat?.sku ?? s.sku));
    if (!product || s.area <= 0) return [];
    const multiplier = 1 + waste / 100;
    let units = (s.area * 1e6) / (product.width * product.height);
    if (["Laminates", "Wallpaper", "Wall Panels"].includes(product.material)) {
      const [w, h] = [Math.max(s.dims[0], s.dims[2]) * 1000, s.dims[1] * 1000];
      const r = ((coat?.angle || 0) * Math.PI) / 180,
        a = Math.abs(Math.cos(r)),
        b = Math.abs(Math.sin(r));
      units =
        Math.ceil((a * w + b * h) / product.width - 0.00001) *
        Math.ceil((a * h + b * w) / product.height - 0.00001);
    }
    const count = Math.ceil(units * multiplier - 1e-7);
    return [
      {
        s,
        product,
        count,
        boxes: Math.ceil(count / pack),
        cost: product.price === undefined ? undefined : count * product.price,
      },
    ];
  });
}
