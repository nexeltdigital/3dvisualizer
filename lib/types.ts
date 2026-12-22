export type Point = [number, number];
export type Surface = {
  type?: string;
  occlusion?: string;
  lighting?: string;
  ambient?: number;
  lightStrength?: number;
  shadowStrength?: number;
  visible?: boolean;
  order?: number;
  categories?: string[];
  defaults?: Partial<Finish>;
  id: string;
  name: string;
  polygon: Point[];
  quad: Point[];
  mask?: string;
  shadow?: string;
  width: number;
  height: number;
  light: number;
  angle: number;
  pin?: Point;
  vp?: Point;
  confidence?: number;
};
type Listing = { slug?: string; featured?: boolean; displayOrder?: number };
export type Room = Listing & {
  description?: string;
  imageWidth?: number;
  imageHeight?: number;
  defaultProduct?: string;
  panorama?: boolean;
  id: string;
  name: string;
  category: string;
  image: string;
  thumbnail?: string;
  surfaces: Surface[];
  published?: boolean;
};
export type Product = Listing & {
  sku: string;
  name: string;
  brand: string;
  category: string;
  collection: string;
  material: string;
  application: string[];
  width: number;
  height: number;
  finish: string;
  color: string;
  thickness: number;
  thumbnail: string;
  textures: string[];
  normal?: string;
  roughness?: string;
  price?: number;
  description: string;
  url?: string;
  published?: boolean;
};
export const patterns = [
  "Straight",
  "Brick 50%",
  "Brick 33%",
  "Vertical",
  "Diagonal",
  "Herringbone",
  "Chevron",
  "Random",
  "Checkerboard",
];
export const materials = [
  "Ceramic Tiles",
  "Vitrified Tiles",
  "Porcelain Tiles",
  "Marble",
  "Granite",
  "Natural Stone",
  "Wooden Flooring",
  "Laminates",
  "Wallpaper",
  "Wall Panels",
  "Paint",
  "Vinyl Flooring",
  "SPC Flooring",
  "Carpet",
];
export const surfaceNames = [
  "Floor",
  "Left Wall",
  "Right Wall",
  "Back Wall",
  "Ceiling",
  "Kitchen Backsplash",
  "Countertop",
  "Cabinet",
  "Wardrobe",
  "Bathroom Wall",
  "Backsplash",
  "Custom Surface",
];
export const roomTypes = [
  "Living Room",
  "Bedroom",
  "Bathroom",
  "Kitchen",
  "Dining Room",
  "Office",
  "Commercial Space",
  "Outdoor",
  "Balcony",
];
export const sizes = [
  [300, 300],
  [300, 600],
  [600, 600],
  [600, 1200],
  [800, 800],
  [800, 1600],
  [1200, 1800],
];
export function compatible(p: Product, s: Surface) {
  const type = s.type || s.name;
  return (
    (!s.categories?.length || s.categories.includes(p.category)) &&
    (p.application.includes(type) ||
      (type.includes("Wall") && p.application.includes("Wall")) ||
      (type.endsWith("Backsplash") &&
        p.application.some((a) => a.endsWith("Backsplash"))))
  );
}
export const finishFor = (p: Product) => ({
  sku: p.sku,
  width: p.width,
  height: p.height,
  pattern: patterns[0],
  scale: 1,
  x: 0,
  y: 0,
  angle: 0,
  variation: true,
  grout: p.material === "Paint" ? 0 : 3,
  color: "#978e80",
  align: "Center",
});
export type Finish = ReturnType<typeof finishFor>;
export type Design = Record<string, Finish>;
export function preset(p: Product, s: Surface, c?: Config): Finish {
  return {
    ...finishFor(p),
    pattern: c?.pattern ?? patterns[0],
    color: c?.groutColor ?? "#978e80",
    grout: p.material === "Paint" ? 0 : (c?.grout ?? 3),
    ...s.defaults,
    sku: p.sku,
  };
}
export function publishedRoom(r: Room, c: Config) {
  return {
    ...r,
    surfaces: r.surfaces
      .filter(
        (s) =>
          s.visible !== false &&
          (!c.enabled?.length || c.enabled.includes(s.type || s.name)),
      )
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
  };
}
export type Config = {
  logo?: string;
  primary?: string;
  defaultRoom?: string;
  defaultProduct?: string;
  enabled?: string[];
  pattern?: string;
  grout?: number;
  groutColor?: string;
  resolution?: number;
  watermark?: boolean;
  watermarkText?: string;
  brand: string;
  origins: string[];
  retention: number;
  uploadMB: number;
};
export type Catalog = { rooms: Room[]; products: Product[]; config: Config };
