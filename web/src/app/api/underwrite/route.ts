import { assess } from "@advance/core";
import { z } from "zod";
import { clientIp, limited } from "@/server/limits";
import { context, handle, HttpError, merchantInput } from "@/server/http";
import { creditFile } from "@/server/underwriter/features";
import { advise } from "@/server/underwriter/llm";
import { signOffer } from "@/server/underwriter/sign";
const input = merchantInput.extend({ description: z.string().max(1000).default("") });
const cache = new Map<string, { until: number; value: Promise<unknown> }>();
export async function POST(req: Request) {
  return handle(async () => {
    if (limited("underwrite:" + clientIp(req), 10)) throw new HttpError(429, "Try again in a minute.");
    const { chainId, merchant, description } = input.parse(await req.json()),
      c = context(chainId);
    // UNDERWRITE_ALLOWLIST (comma-separated addresses): when set, only these merchants are offered advances, so
    // wash-traded merchants cannot draw on a public demo vault. Unset means every eligible merchant.
    const allow = (process.env.UNDERWRITE_ALLOWLIST ?? "").split(",").map((a) => a.trim().toLowerCase()).filter(Boolean);
    if (allow.length && !allow.includes(merchant.toLowerCase()))
      throw new HttpError(403, "This demo underwrites its approved merchants only.");
    const { features, bounds } = await creditFile(c, merchant),
      assessment = assess(features, bounds);
    if (!assessment.approved)
      return { approved: false, features, bounds, riskFlags: assessment.riskFlags, mode: "deterministic" };
    const key = JSON.stringify(
      [chainId, c.vault, merchant.toLowerCase(), description, features, bounds],
      (_, v: unknown) => (typeof v === "bigint" ? v.toString() : v),
    );
    const now = Date.now();
    for (const [k, v] of cache) if (v.until <= now) cache.delete(k);
    const hit = cache.get(key);
    if (hit) return hit.value;
    const value = (async () => {
      const result = await advise(assessment.proposal, features, bounds, description);
      const signed = result.approved ? await signOffer(c, merchant, result.proposal) : {};
      return { ...signed, ...result, features, bounds, band: assessment.band, score: assessment.score };
    })();
    cache.set(key, { until: now + 600000, value });
    try {
      return await value;
    } catch (e) {
      cache.delete(key);
      throw e;
    }
  });
}
