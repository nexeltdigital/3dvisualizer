import type { Product } from "../types";
export type Surface3 = {
  id: string;
  title: string;
  tag: string;
  group: string;
  area: number;
  sku: string;
  dims: number[];
};
export type Coat = {
  width?: number;
  height?: number;
  depth?: number;
  move?: number;
  turn?: number;
  hide?: boolean;
  sku: string;
  finish?: string;
  angle?: number;
  scale?: number;
  relief?: number;
  rough?: number;
  coat?: number;
  offset?: number;
  grout?: number;
  line?: string;
  pattern?: string;
  lock?: boolean;
};
export type Look = Record<string, Coat>;
export type Pose = {
  eye: number[];
  target: number[];
  ortho?: boolean;
  zoom?: number;
};
export type Light = {
  name: string;
  intensity: number;
  exposure: number;
  ambient: number;
  tint: string;
};
export const lights: Record<string, Light> = Object.fromEntries(
  (
    [
      ["Original", 2.35, 1.05, 1.4, "#fff1db"],
      ["Daylight", 3.2, 1.1, 1.4, "#fffbf5"],
      ["Morning", 2.5, 1, 1.23, "#ffe0ac"],
      ["Afternoon", 3.6, 1, 1.32, "#fff4d7"],
      ["Evening", 1.56, 0.88, 0.74, "#ffb579"],
      ["Night", 0.25, 0.9, 0.18, "#adbdff"],
      ["Warm white", 2, 1.1, 1.1, "#ffd092"],
      ["Cool white", 2, 1, 1.1, "#c9e7ff"],
      ["Neutral white", 2, 1, 1.1, "#ffffff"],
      ["Studio", 3.4, 1.04, 2.27, "#fffafa"],
    ] as const
  ).map(([name, intensity, exposure, ambient, tint]) => [
    name,
    { name, intensity, exposure, ambient, tint },
  ]),
);
export const daylight: Light = {
  name: "Daylight",
  intensity: 2.35,
  exposure: 1.05,
  ambient: 1.4,
  tint: "#fff1db",
};
export const views: Record<string, Pose> = {
  Entry: { eye: [2.16, 1.72, 4.04], target: [0, 1.28, -0.68] },
  Front: { eye: [0, 1.54, 3.98], target: [0, 1.32, -1.2] },
  Left: { eye: [-2.65, 1.7, 2.33], target: [0.48, 1.22, -0.86] },
  Right: { eye: [2.65, 1.7, 2.33], target: [-0.48, 1.22, -0.86] },
  Top: { eye: [0, 7, 0.001], target: [0, 0, 0], ortho: true },
  Isometric: { eye: [4.7, 4.9, 6.7], target: [0, 0.95, 0], ortho: true },
  Rear: { eye: [0, 1.62, -1.6], target: [0, 1, 1.2] },
};
export const rooms3 = [
  { slug: "kitchen", title: "Linea Kitchen", category: "Modular Kitchen" },
  { slug: "living", title: "Alba Lounge", category: "Living Room" },
  { slug: "bedroom", title: "Linen Retreat", category: "Bedroom" },
  { slug: "cove", title: "Cove Kitchen", category: "Kitchen & dining" },
];
export const accepts = (p: Product, s: Surface3) =>
  p.application.includes(s.tag) ||
  (s.tag === "Kitchen Backsplash" && p.application.includes("Wall")) ||
  (s.tag === "Wardrobe" && p.application.includes("Cabinet"));
export type Project = {
  version: 1;
  scene: string;
  revision: number;
  title: string;
  looks: Look[];
  names: string[];
  active: number;
  divider?: number;
  pose: Pose;
  light: Light;
  selection: string[];
};
export type StudioProps = {
  spec: import("./scenes").Spec;
  directory: typeof rooms3;
  limit: number;
  origins: string[];
  showroom?: boolean;
  initial?: Project;
  slug: string;
  scene: string;
  products: Product[];
  brand: string;
  logo?: string;
  primary?: string;
  watermark: boolean;
  disabled: string[];
  embedded: boolean;
};
