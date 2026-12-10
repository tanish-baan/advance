import "server-only";
import { advanceVaultAbi, getLogsChunked, revenueRouterAbi } from "@aevum-kit/aevum";
import { getAbiItem, type Address, type Hex } from "viem";
import { HttpError, type Context } from "./http";

type Payment = {
  orderId: Hex;
  payer: Address;
  amount: bigint;
  toLender: bigint;
  blockNumber: bigint;
  hash: Hex;
  timestamp: bigint;
  creditEligible: boolean;
};
type History = { last: bigint; hash: Hex | null; payments: Payment[]; payout?: Address };
const cache = new Map<string, History>();

export async function history(c: Context, merchant: Address, end: bigint) {
  if (c.net.deployBlock === undefined) throw new HttpError(503, "Set the deployment block to index sales.");
  const key = [c.net.chain.id, c.router, merchant.toLowerCase()].join("/");
  let previous = cache.get(key);
  if (
    previous &&
    (previous.last > end || (await c.client.getBlock({ blockNumber: previous.last })).hash !== previous.hash)
  )
    previous = undefined;
  if (previous?.last === end) return previous;
  const range = {
    address: c.router,
    args: { merchant },
    fromBlock: previous ? previous.last + 1n : c.net.deployBlock,
    toBlock: end,
  };
  const [sales, registrations, changes] = await Promise.all([
    getLogsChunked(c.client, { ...range, event: getAbiItem({ abi: revenueRouterAbi, name: "Paid" }) }),
    getLogsChunked(c.client, {
      ...range,
      event: getAbiItem({ abi: revenueRouterAbi, name: "MerchantRegistered" }),
    }),
    getLogsChunked(c.client, {
      ...range,
      event: getAbiItem({ abi: revenueRouterAbi, name: "PayoutChanged" }),
    }),
  ]);
  const logs = [...sales, ...registrations, ...changes].sort(
    (a, b) => Number(a.blockNumber! - b.blockNumber!) || a.logIndex! - b.logIndex!,
  );
  const payments = [...(previous?.payments ?? [])];
  const times = new Map<bigint, bigint>();
  let payout = previous?.payout;
  for (const l of logs) {
    if ("payout" in l.args && l.args.payout) {
      payout = l.args.payout;
      continue;
    }
    if (!("payer" in l.args)) continue;
    const { payer, orderId, amount, toLender } = l.args;
    if (
      !payer ||
      !orderId ||
      amount === undefined ||
      toLender === undefined ||
      l.blockNumber === null ||
      !l.transactionHash
    )
      continue;
    if (!payout) throw new HttpError(409, "The deployment block omits merchant registration.");
    let timestamp = times.get(l.blockNumber);
    if (timestamp === undefined) {
      timestamp = (await c.client.getBlock({ blockNumber: l.blockNumber })).timestamp;
      times.set(l.blockNumber, timestamp);
    }
    payments.push({
      payer,
      orderId,
      amount,
      toLender,
      blockNumber: l.blockNumber,
      hash: l.transactionHash,
      timestamp,
      creditEligible:
        payer.toLowerCase() !== merchant.toLowerCase() && payer.toLowerCase() !== payout.toLowerCase(),
    });
  }
  const value = { last: end, hash: (await c.client.getBlock({ blockNumber: end })).hash, payments, payout };
  if (!cache.has(key) && cache.size >= 100) cache.delete(cache.keys().next().value!);
  cache.set(key, value);
  return value;
}

type LienRow = {
  merchant: Address;
  principal: bigint;
  fee: bigint;
  nonce: bigint;
  status: "Active" | "Repaid" | "Defaulted";
  hash: Hex;
};
type Liens = { block: bigint; hash: Hex | null; rows: LienRow[] };
const lienCache = new Map<string, Liens>();
export async function liens(c: Context, end: bigint) {
  if (c.net.deployBlock === undefined) throw new HttpError(503, "Configure the vault deployment block.");
  const key = c.net.chain.id + "/" + c.vault;
  let previous = lienCache.get(key);
  if (
    previous &&
    (previous.block > end ||
      (await c.client.getBlock({ blockNumber: previous.block })).hash !== previous.hash)
  )
    previous = undefined;
  if (previous?.block === end) return previous.rows;
  const range = {
    address: c.vault,
    fromBlock: previous ? previous.block + 1n : c.net.deployBlock,
    toBlock: end,
  };
  const [accepted, repaid, defaulted] = await Promise.all([
    getLogsChunked(c.client, {
      ...range,
      event: getAbiItem({ abi: advanceVaultAbi, name: "OfferAccepted" }),
    }),
    getLogsChunked(c.client, { ...range, event: getAbiItem({ abi: advanceVaultAbi, name: "LienRepaid" }) }),
    getLogsChunked(c.client, {
      ...range,
      event: getAbiItem({ abi: advanceVaultAbi, name: "LienDefaulted" }),
    }),
  ]);
  const rows = previous?.rows.map((row) => ({ ...row })) ?? [];
  const latest = new Map(rows.map((row, i) => [row.merchant.toLowerCase(), i]));
  for (const l of [...accepted, ...repaid, ...defaulted].sort(
    (a, b) => Number(a.blockNumber! - b.blockNumber!) || a.logIndex! - b.logIndex!,
  )) {
    const m = l.args.merchant;
    if (!m || !l.transactionHash) continue;
    if (
      "principal" in l.args &&
      l.args.principal !== undefined &&
      l.args.fee !== undefined &&
      l.args.nonce !== undefined
    ) {
      latest.set(m.toLowerCase(), rows.length);
      rows.push({
        merchant: m,
        principal: l.args.principal,
        fee: l.args.fee,
        nonce: l.args.nonce,
        status: "Active",
        hash: l.transactionHash,
      });
    } else {
      const i = latest.get(m.toLowerCase());
      if (i !== undefined) {
        rows[i].status = l.eventName === "LienDefaulted" ? "Defaulted" : "Repaid";
        rows[i].hash = l.transactionHash;
      }
    }
  }
  lienCache.set(key, { block: end, hash: (await c.client.getBlock({ blockNumber: end })).hash, rows });
  return rows;
}

/** Every registered merchant, scanned once from the deployment block and then only the new blocks. */
const merchantCache = new Map<string, { block: bigint; hash: Hex; rows: { merchant: Address; block: bigint }[] }>();
export async function merchants(c: Context, end: bigint) {
  if (c.net.deployBlock === undefined) throw new HttpError(503, "Configure the router deployment block.");
  const key = c.net.chain.id + "/" + c.router;
  let previous = merchantCache.get(key);
  if (
    previous &&
    (previous.block > end || (await c.client.getBlock({ blockNumber: previous.block })).hash !== previous.hash)
  )
    previous = undefined;
  if (previous?.block === end) return previous.rows;
  const logs = await getLogsChunked(c.client, {
    address: c.router,
    event: getAbiItem({ abi: revenueRouterAbi, name: "MerchantRegistered" }),
    fromBlock: previous ? previous.block + 1n : c.net.deployBlock,
    toBlock: end,
  });
  const rows = [...(previous?.rows ?? [])];
  for (const l of logs) if (l.args.merchant && l.blockNumber !== null) rows.push({ merchant: l.args.merchant, block: l.blockNumber });
  merchantCache.set(key, { block: end, hash: (await c.client.getBlock({ blockNumber: end })).hash, rows });
  return rows;
}

type Order = { merchant: Address; orderId: Hex; amount: bigint; toLender: bigint; hash: Hex; timestamp: bigint };
/** One buyer's purchases across every merchant: Paid logs filtered by the indexed payer, then only new blocks. */
const orderCache = new Map<string, { block: bigint; hash: Hex; rows: Order[] }>();
export async function orders(c: Context, payer: Address, end: bigint) {
  if (c.net.deployBlock === undefined) throw new HttpError(503, "Configure the router deployment block.");
  const key = [c.net.chain.id, c.router, payer.toLowerCase()].join("/");
  let previous = orderCache.get(key);
  if (
    previous &&
    (previous.block > end || (await c.client.getBlock({ blockNumber: previous.block })).hash !== previous.hash)
  )
    previous = undefined;
  if (previous?.block === end) return previous.rows;
  const logs = await getLogsChunked(c.client, {
    address: c.router,
    event: getAbiItem({ abi: revenueRouterAbi, name: "Paid" }),
    args: { payer },
    fromBlock: previous ? previous.block + 1n : c.net.deployBlock,
    toBlock: end,
  });
  const rows = [...(previous?.rows ?? [])];
  const times = new Map<bigint, bigint>();
  for (const l of logs) {
    const { merchant, orderId, amount, toLender } = l.args;
    if (!merchant || !orderId || amount === undefined || toLender === undefined || l.blockNumber === null || !l.transactionHash)
      continue;
    let timestamp = times.get(l.blockNumber);
    if (timestamp === undefined) {
      timestamp = (await c.client.getBlock({ blockNumber: l.blockNumber })).timestamp;
      times.set(l.blockNumber, timestamp);
    }
    rows.push({ merchant, orderId, amount, toLender, hash: l.transactionHash, timestamp });
  }
  if (!orderCache.has(key) && orderCache.size >= 200) orderCache.delete(orderCache.keys().next().value!);
  orderCache.set(key, { block: end, hash: (await c.client.getBlock({ blockNumber: end })).hash, rows });
  return rows;
}
