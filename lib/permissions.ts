export const permissions = [
  "view",
  "create",
  "edit",
  "delete",
  "publish",
  "import",
  "export",
  "billing",
  "team",
  "analytics",
  "branding",
  "api",
  "products",
  "rooms",
  "media",
  "leads",
  "settings",
] as const;
export type Permission = (typeof permissions)[number];
export const roles: Record<string, readonly Permission[]> = {
  "Company Owner": permissions,
  "Company Admin": permissions.filter((x) => x !== "billing"),
  "Product Manager": [
    "view",
    "products",
    "media",
    "create",
    "edit",
    "publish",
    "import",
    "export",
  ],
  "Room Designer": ["view", "rooms", "media", "create", "edit", "publish"],
  "Marketing Manager": [
    "view",
    "branding",
    "analytics",
    "media",
    "create",
    "edit",
    "export",
  ],
  "Sales Manager": ["view", "leads", "export", "analytics"],
  Viewer: ["view"],
};
export const builtin = (role: string) =>
  Object.hasOwn(roles, role) ? roles[role] : undefined;
export type Access = {
  master?: boolean;
  id: string;
  role: string;
  permissions: readonly Permission[];
  support?: { reason: string; expires: string };
};
export function allows(a: Access, ...required: Permission[]) {
  return required.every((k) => a.permissions.includes(k));
}
export const DEFAULT = "forma";
export const endpoint = (slug: string, action: string) =>
  slug === DEFAULT
    ? "/api/" + action
    : "/api/t/" + encodeURIComponent(slug) + "/" + action;
export const studioPath = (slug: string) =>
  slug === DEFAULT ? "/visualizer" : "/v/" + encodeURIComponent(slug);
export function imagePath(src: string, slug: string) {
  const base = endpoint(slug, "media") + "/";
  return src.startsWith(base)
    ? "/api/master/" + slug + "/media/" + src.slice(base.length)
    : src;
}
export const masterEndpoint = (slug: string, action: string) =>
  "/api/master/" + slug + "/" + action;
export function clientEndpoint(action: string) {
  const managed = location.pathname.match(
    /^\/super-admin\/customers\/([a-z0-9-]+)\/?$/,
  );
  if (managed) return masterEndpoint(managed[1], action);
  const match = location.pathname.match(
    /^\/(?:app|v|embed\/v)\/([a-z0-9-]+)(?:\/|$)/,
  );
  return endpoint(match?.[1] || DEFAULT, action);
}
