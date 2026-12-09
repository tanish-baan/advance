import "server-only";
import { advanceVaultAbi, revenueRouterAbi } from "@aevum-kit/aevum";
import { zeroAddress, type Address } from "viem";
import type { Bounds, Features } from "@advance/core";
import { history } from "../history";
import { HttpError, type Context } from "../http";
export async function creditFile(c: Context, m: Address) {
  const r = { address: c.router, abi: revenueRouterAbi } as const,
    v = { address: c.vault, abi: advanceVaultAbi } as const;
  const block = await c.client.getBlock();
  const read = { blockNumber: block.number, allowFailure: false, deployless: c.net.key === "local" } as const;
  const window = await c.client.readContract({
    ...r,
    blockNumber: block.number,
    functionName: "windowBuckets",
  });
  const [profile, [volume, count], unique, buckets, seconds, open, defaulted, policy, quoteMax] =
    await c.client.multicall({
      ...read,
      contracts: [
        { ...r, functionName: "merchantOf", args: [m] },
        { ...r, functionName: "trailingVolume", args: [m] },
        { ...r, functionName: "uniquePayersOf", args: [m] },
        { ...r, functionName: "bucketsOf", args: [m, window] },
        { ...r, functionName: "bucketSeconds" },
        { ...v, functionName: "hasOpenLien", args: [m] },
        { ...v, functionName: "hasDefaulted", args: [m] },
        { ...v, functionName: "policy" },
        { ...v, functionName: "quoteMax", args: [m] },
      ],
    });
  if (profile.payout === zeroAddress) throw new HttpError(404, "Register this merchant first.");
  const h = await history(c, m, block.number);
  const totals = new Map<string, { amount: bigint; count: number }>();
  const start = (block.timestamp / seconds - window + 1n) * seconds;
  for (const sale of h.payments) {
    const payer = sale.payer.toLowerCase();
    if (sale.timestamp < start || !sale.creditEligible) continue;
    const total = totals.get(payer) ?? { amount: 0n, count: 0 };
    total.amount += sale.amount;
    total.count++;
    totals.set(payer, total);
  }
  const distribution = [...totals.values()],
    sum = distribution.reduce((a, b) => a + b.amount, 0n);
  // Fail closed if the history is incomplete, before making an offer.
  if (sum !== volume) throw new HttpError(409, "Credit history is being reconciled.");
  const shares = distribution.map((p) => Number((p.amount * 10000n) / (sum || 1n)));
  const sales = buckets.map((b) => b.volume),
    mid = Math.floor(sales.length / 2);
  const total = (a: readonly bigint[]) => a.reduce((x, y) => x + y, 0n);
  const first = total(sales.slice(0, mid)),
    second = total(sales.slice(mid));
  const features: Features = {
    volume,
    quoteMax,
    uniquePayers: Number(unique),
    bucketSeconds: Number(seconds),
    buckets: sales,
    topShareBps: Math.max(0, ...shares),
    hhiBps: Math.round(shares.reduce((x, y) => x + y * y, 0) / 10000),
    repeatBps: Math.floor(
      (distribution.filter((x) => x.count > 1).length * 10000) / (distribution.length || 1),
    ),
    averageTicket: count ? volume / count : 0n,
    growthBps: first ? Number(((second - first) * 10000n) / first) : second ? 10000 : 0,
    open,
    defaulted,
  };
  const bounds: Bounds = {
    maxFeeBps: policy[1],
    minSplitBps: policy[2],
    maxSplitBps: policy[3],
    maxTermSeconds: policy[4],
    minUniquePayers: policy[5],
  };
  return { features, bounds, volumeCap: (volume * BigInt(policy[0])) / 10000n, blockNumber: block.number };
}
