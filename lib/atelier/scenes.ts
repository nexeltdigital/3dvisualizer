import { z } from "zod";
import { rooms3, views, daylight } from "./model";
const key = z
  .string()
  .regex(/^[A-Za-z0-9][\w-]{0,90}$/)
  .refine((k) => !["constructor", "prototype"].includes(k));
const text = z.string().trim().min(1).max(88);
export const sceneID = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{0,55}$/)
  .refine((v) => v !== "constructor");
const n = z.number().min(-50).max(50),
  point = z.array(n).length(3);
const camera = z.object({
  eye: point,
  target: point,
  zoom: z.number().min(0.1).max(12).optional(),
  ortho: z.boolean().optional(),
});
export const mapping = z.object({
  title: text,
  tag: z.enum([
    "Floor",
    "Wall",
    "Cabinet",
    "Countertop",
    "Wardrobe",
    "Kitchen Backsplash",
    "Fabric",
    "Ceiling",
  ]),
  group: text,
  sku: z.string().max(80),
  area: z.number().min(0).max(10000),
  hidden: z.boolean(),
  locked: z.boolean(),
  angle: z.number().min(0).max(360),
  scale: z.number().min(0.25).max(3),
});
export const spec = z.object({
  slug: sceneID,
  title: text,
  category: text,
  source: key,
  revision: z.number().int().min(1),
  camera,
  lighting: z.object({
    name: text,
    intensity: z.number().min(0).max(6),
    exposure: z.number().min(0.1).max(3),
    ambient: z.number().min(0).max(5),
    tint: z.string().regex(/^#[\da-fA-F]{6}$/),
  }),
  surface: z.record(key, mapping),
  cameras: z.array(z.object({ title: text, pose: camera })).max(12),
  premium: z.boolean(),
  thumbnail: z
    .string()
    .max(140000)
    .regex(/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/)
    .optional(),
});
export type Spec = z.infer<typeof spec>;
export type Map3 = z.infer<typeof mapping>;
export type Library = { drafts: Spec[]; published: Spec[]; home: string };
export const original: Library = {
  drafts: [],
  published: rooms3.map((r) => ({
    ...r,
    source: r.slug,
    revision: 1,
    camera:
      r.slug === "cove"
        ? { eye: [-0.58, 1.69, 3.92], target: [0, 1.29, -1.48] }
        : views.Entry,
    lighting: daylight,
    surface: {},
    cameras: [],
    premium: false,
  })),
  home: "kitchen",
};
export function modelPath(slug: string, spec: Spec, admin = "") {
  return (
    "/api/atelier/" +
    slug +
    "/model/" +
    spec.source +
    "?room=" +
    spec.slug +
    (admin ? "&edit=" + admin : "")
  );
}
