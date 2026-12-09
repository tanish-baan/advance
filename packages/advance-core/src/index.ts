import type { Address, Hex } from "viem";
import { formatUnits } from "viem";
export const BPS = 10_000n;
export const money = (units: bigint) => formatUnits(units, 6);
export const bps = (amount: bigint, rate: number) => (amount * BigInt(rate)) / BPS;
export type Quote = { merchant: Address; orderId: Hex; amount: bigint; expiresAt: bigint };
export type Offer = {
  merchant: Address;
  principal: bigint;
  fee: bigint;
  splitBps: number;
  termSeconds: number;
  expiresAt: bigint;
  nonce: bigint;
};
export const quoteTypes = {
  Quote: [
    { name: "merchant", type: "address" },
    { name: "orderId", type: "bytes32" },
    { name: "amount", type: "uint256" },
    { name: "expiresAt", type: "uint64" },
  ],
} as const;
export const offerTypes = {
  Offer: [
    { name: "merchant", type: "address" },
    { name: "principal", type: "uint128" },
    { name: "fee", type: "uint128" },
    { name: "splitBps", type: "uint16" },
    { name: "termSeconds", type: "uint32" },
    { name: "expiresAt", type: "uint64" },
    { name: "nonce", type: "uint256" },
  ],
} as const;
export function quoteData(chainId: number, verifyingContract: Address, message: Quote) {
  return {
    domain: { name: "RevenueRouter", version: "1", chainId, verifyingContract },
    types: quoteTypes,
    primaryType: "Quote",
    message,
  } as const;
}
export function offerData(chainId: number, verifyingContract: Address, message: Offer) {
  return {
    domain: { name: "Advance", version: "1", chainId, verifyingContract },
    types: offerTypes,
    primaryType: "Offer",
    message,
  } as const;
}
export type Features = {
  quoteMax: bigint;
  uniquePayers: number;
  volume: bigint;
  bucketSeconds: number;
  buckets: readonly bigint[];
  topShareBps: number;
  hhiBps: number;
  repeatBps: number;
  averageTicket: bigint;
  growthBps: number;
  open: boolean;
  defaulted: boolean;
};
export type Bounds = {
  minUniquePayers: number;
  maxFeeBps: number;
  minSplitBps: number;
  maxSplitBps: number;
  maxTermSeconds: number;
};
export type Proposal = { principal: bigint; feeBps: number; splitBps: number; termSeconds: number };
const limit = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));
export function assess(f: Features, p: Bounds) {
  const riskFlags: string[] = [];
  if (f.open) riskFlags.push("An advance is still open.");
  if (f.defaulted) riskFlags.push("A previous advance defaulted.");
  if (f.uniquePayers < p.minUniquePayers) riskFlags.push("More distinct payers are required.");
  if (f.topShareBps > 6000) riskFlags.push("One payer accounts for over 60% of sales.");
  if (!f.buckets.slice(-Math.ceil(f.buckets.length / 3)).some((v) => v > 0n))
    riskFlags.push("No recent sales.");
  if (f.quoteMax === 0n || f.volume === 0n) riskFlags.push("No principal is available.");
  if (riskFlags.length) return { approved: false, riskFlags } as const;
  const active = f.buckets.filter((v) => v > 0n).length;
  const score = limit(
    Math.floor(
      (35 * (10000 - f.topShareBps)) / 10000 +
        (35 * active) / f.buckets.length +
        Math.min(20, f.uniquePayers * 3) +
        limit(f.growthBps / 1000, 0, 10),
    ),
    0,
    100,
  );
  const band = score >= 70 ? "A" : score >= 45 ? "B" : "C";
  const [factor, fee, split] = { A: [10000, 600, 1000], B: [7000, 900, 1500], C: [4000, 1200, 2000] }[band];
  const principal = bps(f.quoteMax, factor);
  if (principal === 0n)
    return { approved: false, riskFlags: ["Available principal is below one token unit."] } as const;
  const feeBps = Math.min(fee, p.maxFeeBps),
    splitBps = limit(split, p.minSplitBps, p.maxSplitBps);
  const numerator =
    2n * (principal + bps(principal, feeBps)) * BigInt(f.bucketSeconds) * BigInt(f.buckets.length) * BPS;
  const denominator = f.volume * BigInt(splitBps);
  const seconds = (numerator + denominator - 1n) / denominator;
  const termSeconds = Number(seconds > BigInt(p.maxTermSeconds) ? BigInt(p.maxTermSeconds) : seconds);
  return {
    approved: true,
    score,
    band,
    proposal: { principal, feeBps, splitBps, termSeconds },
    riskFlags,
  } as const;
}
export function clamp(base: Proposal, model: Proposal, max: bigint, p: Bounds): Proposal {
  const bounded = (v: number, b: number, lo: number, hi: number) =>
    limit(v, Math.max(lo, Math.ceil(b * 0.8)), Math.min(hi, Math.floor(b * 1.2)));
  const floor = (base.principal * 8n + 9n) / 10n,
    ceil = (base.principal * 12n) / 10n;
  const principal = model.principal < floor ? floor : model.principal > ceil ? ceil : model.principal;
  return {
    principal: principal > max ? max : principal,
    feeBps: bounded(model.feeBps, base.feeBps, 0, p.maxFeeBps),
    splitBps: bounded(model.splitBps, base.splitBps, p.minSplitBps, p.maxSplitBps),
    termSeconds: bounded(model.termSeconds, base.termSeconds, 1, p.maxTermSeconds),
  };
}
