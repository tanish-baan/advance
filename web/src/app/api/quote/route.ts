import { randomBytes } from "node:crypto";
import { z } from "zod";
import { revenueRouterAbi } from "@aevum-kit/aevum";
import { quoteData, type Quote } from "@advance/core";
import { context, handle, merchantInput, HttpError } from "@/server/http";
import { catalog } from "@/server/catalog";
import { signer } from "@/server/keys";
const input = merchantInput.extend({ sku: z.enum(["espresso", "filter", "beans"]) });
export async function POST(req: Request) {
  return handle(async () => {
    const { chainId, merchant, sku } = input.parse(await req.json());
    const { net, client, router } = context(chainId);
    const account = signer("QUOTE_SIGNER", net.chain.id);
    const registered = await client.readContract({
      address: router,
      abi: revenueRouterAbi,
      functionName: "quoteSignerOf",
      args: [merchant],
    });
    if (registered.toLowerCase() !== account.address.toLowerCase())
      throw new HttpError(409, "Merchant has not enabled hosted checkout.");
    const quote: Quote = {
      merchant,
      orderId: `0x${randomBytes(32).toString("hex")}`,
      amount: catalog[sku].price,
      expiresAt: BigInt(Math.floor(Date.now() / 1000) + 900),
    };
    return { quote, signature: await account.signTypedData(quoteData(net.chain.id, router, quote)) };
  });
}
export async function GET(req: Request) {
  return handle(async () => {
    const id = new URL(req.url).searchParams.get("chainId");
    const { net } = context(id ? Number(id) : undefined);
    return { signer: signer("QUOTE_SIGNER", net.chain.id).address, catalog };
  });
}
