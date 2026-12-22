const limits = new Map<string, { until: number; count: number }>();
export function limited(headers: Headers, action: string, max: number) {
  const ip =
    process.env.TRUST_PROXY === "1" ? headers.get("x-real-ip") : "local";
  const now = Date.now(),
    key = action + ":" + ip;
  if (limits.size > 1000)
    for (const [k, v] of limits) if (v.until <= now) limits.delete(k);
  const entry = limits.get(key);
  if (!entry || entry.until <= now) {
    limits.set(key, { count: 1, until: now + 60000 });
    return false;
  }
  return ++entry.count > max;
}
