import { describe, it, expect } from "vitest";
import { assess, clamp, money, bps, type Features } from "./index";
const p = {
  minUniquePayers: 3,
  maxFeeBps: 1200,
  minSplitBps: 1000,
  maxSplitBps: 3000,
  maxTermSeconds: 172800,
};
const f: Features = {
  quoteMax: 5_000_000n,
  uniquePayers: 10,
  volume: 36_000_000n,
  bucketSeconds: 600,
  buckets: Array<bigint>(36).fill(1_000_000n),
  topShareBps: 1000,
  hhiBps: 1000,
  repeatBps: 5000,
  averageTicket: 1_000_000n,
  growthBps: 0,
  open: false,
  defaulted: false,
};
describe("underwriting", () => {
  it.each([
    { open: true },
    { defaulted: true },
    { uniquePayers: 2 },
    { topShareBps: 6001 },
    { buckets: [1n, 0n, 0n] },
    { quoteMax: 0n },
  ])("declines %j".replace("%j", "ineligible history"), (change) => {
    expect(assess({ ...f, ...change }, p).approved).toBe(false);
  });
  it("prices three bands and rounds payoff time up", () => {
    const a = assess(f, p);
    expect(a.approved && [a.band, a.proposal.termSeconds]).toEqual(["A", 63600]);
    const sparse = { ...f, buckets: [0n, 0n, 1n], topShareBps: 3500, uniquePayers: 5 };
    expect(assess(sparse, p)).toMatchObject({ band: "B" });
    expect(assess({ ...sparse, topShareBps: 6000, uniquePayers: 3 }, p)).toMatchObject({ band: "C" });
  });
  it("bounds changes by both the model and policy", () => {
    const base = { principal: 100n, feeBps: 1200, splitBps: 1000, termSeconds: 1000 };
    expect(clamp(base, { principal: 999n, feeBps: 9000, splitBps: 1, termSeconds: 5 }, 109n, p)).toEqual({
      ...base,
      principal: 109n,
      termSeconds: 800,
    });
    expect(money(bps(1_000_001n, 2500))).toBe("0.25");
  });
});
