import "server-only";
import { randomBytes } from "node:crypto";
import { bps, offerData, type Proposal, type Offer } from "@advance/core";
import { advanceVaultAbi } from "@aevum-kit/aevum";
import type { Address } from "viem";
import { signer } from "../keys";
import { HttpError, type Context } from "../http";
export async function signOffer(c: Context, merchant: Address, p: Proposal) {
  const account = signer("UNDERWRITER", c.net.chain.id);
  const active = await c.client.readContract({
    address: c.vault,
    abi: advanceVaultAbi,
    functionName: "underwriter",
  });
  if (active.toLowerCase() !== account.address.toLowerCase())
    throw new HttpError(503, "Underwriter signing is unavailable.");
  const offer: Offer = {
    merchant,
    principal: p.principal,
    fee: bps(p.principal, p.feeBps),
    splitBps: p.splitBps,
    termSeconds: p.termSeconds,
    expiresAt: BigInt(Math.floor(Date.now() / 1000) + 900),
    nonce: BigInt("0x" + randomBytes(32).toString("hex")),
  };
  return { offer, signature: await account.signTypedData(offerData(c.net.chain.id, c.vault, offer)) };
}
