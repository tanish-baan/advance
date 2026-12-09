import { isAddress, type Address, type Hex } from "viem";
import { z } from "zod";
const address = z.custom<Address>((v) => typeof v === "string" && isAddress(v));
export const hex = z.custom<Hex>((v) => typeof v === "string" && /^0x[\da-f]+$/i.test(v));
const units = z
  .string()
  .regex(/^\d+$/)
  .transform((v) => BigInt(v));
export const quoteWire = z.object({
  quote: z.object({ merchant: address, orderId: hex, amount: units, expiresAt: units }),
  signature: hex,
});
export const offerWire = z.object({
  offer: z.object({
    merchant: address,
    principal: units,
    fee: units,
    splitBps: z.number(),
    termSeconds: z.number(),
    expiresAt: units,
    nonce: units,
  }),
  signature: hex,
  rationale: z.string(),
  mode: z.string(),
  model: z.string().nullable(),
  riskFlags: z.array(z.string()),
  features: z.object({ quoteMax: units }),
});
export async function post(path: string, data: unknown): Promise<unknown> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data, (_, v: unknown) => (typeof v === "bigint" ? v.toString() : v)),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(typeof body?.error === "string" ? body.error : "Request failed.");
  return body;
}
