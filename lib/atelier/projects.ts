import { z } from "zod";
import { ensure, type Scope } from "../tenant";
import { digest } from "../access";
import { setting } from "../policy";
import type { Policy } from "../offers";
import type { Project } from "./model";
const id = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/)
  .refine((v) => !["constructor", "prototype"].includes(v));
const sku = z.union([id, z.literal("")]),
  unit = z.number().min(0).max(1),
  vec = z
    .tuple([z.number(), z.number(), z.number()])
    .refine((v) => v.every((n) => Math.abs(n) < 80)),
  color = z.string().regex(/^#[a-f0-9]{6}$/i);
const coat = z.object({
  sku,
  width: z.number().min(2.5).max(3.6).optional(),
  height: z.number().min(0.85).max(1.12).optional(),
  depth: z.number().min(1).max(1.55).optional(),
  move: z.number().min(-1).max(1).optional(),
  turn: z.number().min(-90).max(90).optional(),
  hide: z.boolean().optional(),
  finish: z.string().max(100).optional(),
  angle: z.number().min(0).max(360).optional(),
  scale: z.number().min(0.25).max(3).optional(),
  rough: unit.optional(),
  coat: unit.optional(),
  relief: unit.optional(),
  offset: unit.optional(),
  pattern: z.string().max(28).optional(),
  line: color.optional(),
  grout: z.number().max(15).min(0).optional(),
  lock: z.boolean().optional(),
});
export const projectSchema = z
  .object({
    version: z.literal(1),
    scene: id,
    revision: z.number().int().positive(),
    title: z.string().trim().min(1).max(90),
    looks: z.array(z.record(id, coat)).min(1).max(4),
    names: z.array(z.string().max(40)).min(1).max(4),
    active: z.number().int().min(0).max(3),
    divider: z.number().int().min(2).max(98).optional(),
    pose: z.object({
      eye: vec,
      target: vec,
      ortho: z.boolean().optional(),
      zoom: z.number().min(0.1).max(12).optional(),
    }),
    light: z.object({
      name: z.string().max(40),
      intensity: z.number().min(0).max(6),
      exposure: z.number().min(0.1).max(3),
      ambient: z.number().min(0).max(5),
      tint: color,
    }),
    selection: z.array(id).max(200),
  })
  .refine(
    (v) =>
      v.active < v.looks.length &&
      v.names.length === v.looks.length &&
      (v.divider === undefined || (v.looks.length >= 2 && v.active <= 1)),
  );
export type Saved = { project: Project; expires: number; remove: string };
export const projectKey = (token: string) => "3d:share:" + digest(token);
export function permitted(p: Policy) {
  return !p.offline && !p.disabled.includes("studio3d");
}
export function checkProject(data: Project, p: Policy) {
  ensure(
    data.divider === undefined ||
      (!p.disabled.includes("compare") && !p.disabled.includes("compare3d")),
    "Comparison disabled",
    403,
  );
  ensure(
    data.looks.length < 3 || !p.disabled.includes("four3d"),
    "Four looks disabled",
    403,
  );
  for (const look of data.looks)
    for (const c of Object.values(look)) {
      if (p.disabled.includes("parametric3d"))
        ensure(
          !c.width && !c.height && !c.depth,
          "Parametric tools disabled",
          403,
        );
      if (p.disabled.includes("furniture3d"))
        ensure(!c.move && !c.turn && !c.hide, "Furniture tools disabled", 403);
      if (p.disabled.includes("pbr3d"))
        ensure(
          !(c.relief || c.rough !== undefined || c.coat !== undefined),
          "Material controls disabled",
          403,
        );
      if (p.disabled.includes("pattern3d") || p.disabled.includes("pattern"))
        ensure(!c.pattern, "Pattern disabled", 403);
      if (p.disabled.includes("rotation"))
        ensure(!c.angle, "Rotation disabled", 403);
    }
}
export async function restore(s: Scope, token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return;
  const row = await setting<Saved | null>(s, projectKey(token), null);
  if (row && row.expires > Date.now()) return projectSchema.parse(row.project);
}
export const eventNames = [
  "Opened",
  "Loaded",
  "Failed",
  "Selected",
  "Applied",
  "Finish",
  "Lighting",
  "Compare",
  "Surprise",
  "Saved",
  "Render",
  "Rendered",
  "Downloaded",
  "Showroom",
  "Enquiry",
  "Shared",
] as const;
export async function count(s: Scope, event: string) {
  const totals = await setting<Record<string, number>>(s, "3d:events", {});
  await s.tx.applicationSetting.upsert({
    where: { tenantId_key: { tenantId: s.tenantId, key: "3d:events" } },
    create: { tenantId: s.tenantId, key: "3d:events", value: { [event]: 1 } },
    update: { value: { ...totals, [event]: (totals[event] || 0) + 1 } },
  });
}
