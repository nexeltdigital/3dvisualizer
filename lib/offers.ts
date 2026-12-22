import { z } from "zod";
export const features = {
  visualizer: "Public 2D visualizer",
  studio3d: "Interactive 3D studio",
  static3d: "Static render",
  pbr3d: "Advanced materials",
  laminate3d: "Laminate controls",
  pattern3d: "3D patterns",
  compare3d: "Compare looks",
  four3d: "Four looks",
  furniture3d: "Furniture",
  measure3d: "Measurement",
  estimate3d: "Quantity estimate",
  cost3d: "Cost estimate",
  light3d: "Lighting studio",
  walk3d: "Walkthrough",
  showroom3d: "Showroom",
  animation3d: "Animation recording",
  upload3d: "3D model upload",
  editor3d: "Scene editor",
  premium3d: "Premium scenes",
  parametric3d: "Parametric configuration",
  upload: "Room photo upload",
  ai: "AI analysis",
  editor: "Surface editing",
  products: "Product changes",
  rooms: "Room changes",
  media: "Media upload",
  import: "CSV product import",
  export: "Catalog export",
  branding: "Brand settings",
  embed: "Website embedding",
  domains: "Custom domain registration",
  team: "Team management",
  analytics: "Usage analytics",
  share: "Saved designs & sharing",
  enquiry: "Customer enquiries",
  compare: "Before / after",
  favorites: "Favorites",
  download: "Image downloads",
  hd: "HD export",
  rotation: "Tile rotation",
  pattern: "Tile layouts",
  floor: "Floor surfaces",
  wall: "Wall surfaces",
  panorama: "Panorama link",
  whatsapp: "WhatsApp sharing",
};
export const resources = {
  scenes3d: "3D scenes",
  models3d: "Uploaded 3D models",
  modelMB: "Model size (MiB)",
  storage3d: "3D model storage (MiB)",
  projects3d: "Active shared 3D designs",
  pixels3d: "Image export width",
  animations3d: "Monthly video exports",
  showrooms3d: "Virtual showrooms",
  products: "Products",
  rooms: "Room scenes",
  members: "Active members",
  storage: "Media storage (MiB)",
  ai: "Monthly AI requests",
  domains: "Registered domains",
};
export type Feature = keyof typeof features;
export type Resource = keyof typeof resources;
export const keys = Object.keys(features) as Feature[],
  meters = Object.keys(resources) as Resource[];
const switches = z.partialRecord(z.enum(keys), z.boolean());
const caps = z.partialRecord(
  z.enum(meters),
  z.number().int().min(0).max(1000000000),
);
const amount = z.number().min(0).max(1000000000).multipleOf(0.01);
export const offer = z.object({
  name: z.string().trim().min(2).max(80),
  monthly: amount,
  quarterly: amount,
  annual: amount,
  setup: amount,
  trial: z.number().int().min(0).max(730),
  gst: z.number().min(0).max(100),
  flags: switches,
  limits: caps,
  watermark: z.boolean(),
});
export type Plan = z.infer<typeof offer> & {
  key: string;
  version: number;
  family: string;
  archived: boolean;
};
export const agreement = z.object({
  plan: z.string().min(1).max(120),
  status: z.enum(["Trial", "Active", "Suspended", "Cancelled"]),
  expires: z.iso.date(),
  grace: z.number().int().min(0).max(180),
  price: amount.optional(),
  discount: z.number().min(0).max(100),
  cancel: z.boolean(),
});
export const rules = z.object({
  flags: switches,
  limits: caps,
  public: z.boolean(),
  maintenance: z.boolean(),
  admin: z.boolean(),
});
export const baseline: Rules = {
  flags: {},
  limits: {},
  public: true,
  maintenance: false,
  admin: true,
};
export type Rules = z.infer<typeof rules>;
export const globalSchema = z.object({
  flags: switches,
  name: z.string().trim().min(1).max(80),
  maintenance: z.boolean(),
});
export type Global = z.infer<typeof globalSchema>;
export const baseGlobal: Global = {
  flags: {},
  name: "Forma",
  maintenance: false,
};
export type Agreement = z.infer<typeof agreement>;
export const receipt = z.object({
  amount: amount.positive(),
  method: z.enum(["Bank transfer", "UPI", "Cheque", "Cash", "Other"]),
  reference: z.string().trim().min(2).max(100),
  date: z.iso.date(),
});
export type Receipt = z.infer<typeof receipt>;
export type Policy = {
  global: Global;
  rules: Rules;
  plan?: Plan;
  agreement?: Agreement;
  state: string;
  disabled: Feature[];
  limits: Rules["limits"];
  blocked: boolean;
  offline: boolean;
};
export function effective(
  global: Global,
  rules: Rules,
  plan?: Plan,
  a?: Agreement,
): Policy {
  let state: string = a?.status || "Unassigned";
  if (a && (state === "Active" || state === "Trial")) {
    const end = Date.parse(a.expires) + 86400000;
    if (Date.now() >= end)
      state = a.cancel
        ? "Cancelled"
        : Date.now() < end + a.grace * 86400000
          ? "Grace"
          : "Expired";
  }
  const blocked =
    !!a && (!plan || !["Active", "Trial", "Grace"].includes(state));
  const offline =
    blocked || global.maintenance || rules.maintenance || !rules.public;
  const disabled = keys.filter(
    (k) =>
      global.flags[k] === false || !(rules.flags[k] ?? plan?.flags[k] ?? true),
  );
  return {
    global,
    rules,
    agreement: a,
    plan,
    state,
    disabled,
    blocked,
    offline,
    limits: { ...plan?.limits, ...rules.limits },
  };
}
export const month = () => new Date().toISOString().slice(0, 7);
export const stages = [
  "Subscription",
  "Feature permissions",
  "Usage limits",
  "Account controls",
  "Payments",
  "Activity logs",
];
