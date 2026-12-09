import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Bounds, Features, Proposal } from "../src";
vi.mock("../../../web/node_modules/server-only/index.js", () => ({}));
const base: Proposal = { principal: 1000000n, feeBps: 600, splitBps: 1000, termSeconds: 86400 };
const features: Features = {
  buckets: [10000000n],
  volume: 10000000n,
  quoteMax: 1000000n,
  uniquePayers: 8,
  topShareBps: 2000,
  hhiBps: 1500,
  repeatBps: 1000,
  averageTicket: 500000n,
  growthBps: 1000,
  open: false,
  defaulted: false,
  bucketSeconds: 600,
};
const bounds: Bounds = {
  minUniquePayers: 3,
  minSplitBps: 1000,
  maxSplitBps: 3000,
  maxFeeBps: 1200,
  maxTermSeconds: 172800,
};
async function ask() {
  const { advise } = await import("../../../web/src/server/underwriter/llm");
  return advise(base, features, bounds, "Coffee shop");
}
beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("OPENROUTER_API_KEY", "test-only");
  vi.stubEnv("LLM_PROVIDER", "openrouter");
  vi.stubEnv("LLM_MODELS", "openrouter/free");
  vi.stubEnv("LLM_DAILY_CALL_LIMIT", "40");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("skips paid models and disabled providers", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  vi.stubEnv("LLM_MODELS", "example/paid");
  expect((await ask()).mode).toBe("deterministic");
  vi.stubEnv("LLM_PROVIDER", "none");
  expect((await ask()).mode).toBe("deterministic");
  expect(fetch).not.toHaveBeenCalled();
});
it("falls back on rate limits, invalid output and timeouts", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(
      Response.json({ model: "free", choices: [{ message: { content: "invalid JSON" } }] }),
    )
    .mockRejectedValueOnce(new Error("timed out"));
  vi.stubGlobal("fetch", fetch);
  for (let i = 0; i < 3; i++) expect((await ask()).proposal).toEqual(base);
});
it("clamps valid suggestions and reserves the daily budget", async () => {
  vi.stubEnv("LLM_DAILY_CALL_LIMIT", "1");
  const result = {
    decision: "approve",
    principal: "9999999",
    feeBps: 9999,
    splitBps: 50,
    termDays: 3,
    rationale: "Regular sales support the offer.",
    riskFlags: [],
  };
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ model: "example:free", choices: [{ message: { content: JSON.stringify(result) } }] }),
    );
  vi.stubGlobal("fetch", fetch);
  const first = await ask();
  expect(first.mode).toBe("ai");
  expect(first.proposal).toEqual({ ...base, feeBps: 720, termSeconds: 103680 });
  expect((await ask()).mode).toBe("deterministic");
  expect(fetch).toHaveBeenCalledTimes(1);
});
