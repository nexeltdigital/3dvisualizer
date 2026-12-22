import palette from "./decors.json";
import type { Product } from "../types";
export const decors: Product[] = palette.map(
  ([code, name, color, collection]) => ({
    name,
    color,
    collection,
    sku: "FM-L" + code,
    slug: "forma-decor-" + code,
    brand: "Forma",
    category: "Laminates",
    material: "Laminates",
    application: ["Cabinet", "Wardrobe"],
    width: 1220,
    height: 2440,
    thickness: 1,
    finish:
      collection === "Cut timber"
        ? "Woodgrain"
        : collection === "Woven"
          ? "Textured"
          : collection === "Silk satin"
            ? "Satin"
            : "Matte",
    thumbnail: "/tiles/cove-" + code + "-small.webp",
    textures: ["/tiles/cove-" + code + ".webp"],
    description:
      "Forma studio sample · " +
      name +
      " / " +
      collection +
      ". Illustrative finish for cabinetry.",
    displayOrder: 100 + Number(code),
    published: true,
  }),
);
