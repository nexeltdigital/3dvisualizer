import { z } from "zod";
import { patterns, surfaceNames } from "./types";
import { homography } from "./projection";
const name = z.string().trim().min(1).max(100);
const key = z
  .string()
  .regex(/^[a-zA-Z0-9][-a-zA-Z0-9_]{0,78}$/)
  .refine((v) => !["constructor", "prototype", "__proto__"].includes(v));
const src = z
  .string()
  .regex(/^\/(?:rooms|tiles|api\/(?:t\/[a-z0-9-]+\/)?media)\/[\w.-]+$/);
const local = z
  .string()
  .max(18000000)
  .regex(/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/);
const image = src.or(local);
const point = z.tuple([
  z.number().min(-20).max(20),
  z.number().min(-20).max(20),
]);
const length = z.number().int().positive().max(100000);
const listing = {
  slug: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .max(120)
    .optional(),
  featured: z.boolean().optional(),
  displayOrder: z.number().int().min(0).max(1000000).optional(),
};
const hex = z.string().regex(/^#[a-f0-9]{6}$/i);
export const productSchema = z.object({
  ...listing,
  sku: key,
  name,
  brand: name,
  category: name,
  collection: name,
  material: name,
  application: z.array(name).min(1).max(15),
  width: length,
  height: length,
  finish: name,
  color: name,
  thickness: z.number().min(0).max(500),
  thumbnail: src,
  textures: z.array(src).min(1).max(12),
  normal: src.optional(),
  roughness: src.optional(),
  price: z.number().nonnegative().optional(),
  description: z.string().max(3000),
  url: z.url({ protocol: /^https?$/ }).optional(),
  published: z.boolean(),
});
const strength = z.number().min(0).max(3).optional();
export const roomSchema = z.object({
  ...listing,
  description: z.string().max(3000).optional(),
  imageWidth: length.optional(),
  imageHeight: length.optional(),
  defaultProduct: key.optional(),
  id: key,
  name,
  category: name,
  image,
  thumbnail: image.optional(),
  published: z.boolean().optional(),
  surfaces: z
    .array(
      z.object({
        id: key,
        name,
        type: name.optional(),
        occlusion: image.optional(),
        lighting: image.optional(),
        lightStrength: strength,
        shadowStrength: strength,
        ambient: strength,
        order: z.number().int().min(-1000).max(1000).optional(),
        visible: z.boolean().optional(),
        categories: z.array(name).max(200).optional(),
        defaults: z
          .object({
            width: length.optional(),
            height: length.optional(),
            pattern: z.enum(patterns).optional(),
            color: hex.optional(),
            grout: z.number().min(0).max(25).optional(),
            angle: z.number().min(-360).max(360).optional(),
            x: z.number().optional(),
            y: z.number().optional(),
            scale: z.number().min(0.1).max(5).optional(),
          })
          .optional(),
        polygon: z.array(point).min(3).max(5000),
        quad: z
          .array(point)
          .length(4)
          .refine((q) => {
            try {
              homography(q);
              return true;
            } catch {
              return false;
            }
          }),
        width: length,
        height: length,
        angle: z.number().min(-360).max(360),
        light: z.number().min(0.03).max(1.5),
        mask: image.optional(),
        shadow: image.optional(),
        pin: point.optional(),
        vp: point.optional(),
        confidence: z.number().optional(),
      }),
    )
    .min(1)
    .max(20)
    .refine((a) => new Set(a.map((s) => s.id)).size === a.length),
});
export const shareSchema = z.object({
  room: roomSchema,
  design: z.record(
    key,
    z.object({
      sku: key,
      width: length,
      height: length,
      pattern: z.enum(patterns),
      angle: z.number(),
      x: z.number(),
      y: z.number(),
      scale: z.number().min(0.1).max(5),
      color: z.string().regex(/^#[0-9a-f]{6}$/i),
      grout: z.number().min(0).max(25),
      variation: z.boolean(),
      align: name,
    }),
  ),
});
export const configSchema = z.object({
  logo: src.optional(),
  primary: hex.optional(),
  defaultRoom: key.optional(),
  defaultProduct: key.optional(),
  enabled: z.array(name).max(100).optional(),
  pattern: z.enum(patterns).optional(),
  grout: z.number().min(0).max(25).optional(),
  groutColor: hex.optional(),
  resolution: z
    .union([z.literal(0), z.literal(1920), z.literal(3840)])
    .optional(),
  watermark: z.boolean().optional(),
  watermarkText: name.optional(),
  brand: name,
  retention: z.number().int().min(1).max(365),
  uploadMB: z.number().int().min(1).max(24),
  origins: z
    .array(
      z.string().refine((s) => {
        try {
          const u = new URL(s);
          return (
            (u.protocol === "https:" ||
              (u.hostname === "localhost" && u.protocol === "http:")) &&
            s === u.origin &&
            u.hostname
              .split(".")
              .every((label) =>
                /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label),
              )
          );
        } catch {
          return false;
        }
      }),
    )
    .max(40),
});
export const enquirySchema = z.object({
  email: z.email().max(254),
  name,
  sku: key,
  message: z.string().trim().min(2).max(2000),
});
