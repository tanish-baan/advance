import "server-only";
const hits = new Map<string, number[]>();
export function limited(bucket: string, max: number): boolean {
  const now = Date.now();
  const recent = (hits.get(bucket) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= max) return true;
  if (!hits.has(bucket) && hits.size >= 10_000) {
    for (const [key, times] of hits) if (now - times[times.length - 1] >= 60_000) hits.delete(key);
    if (hits.size >= 10_000) return true;
  }
  recent.push(now);
  hits.set(bucket, recent);
  return false;
}

export function clientIp(req: Request): string {
  const trusted = process.env.TRUSTED_IP_HEADER?.trim().toLowerCase();
  if (trusted) return req.headers.get(trusted)?.split(",")[0]?.trim() || "unknown";
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",").at(-1)?.trim() || "unknown";
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}
