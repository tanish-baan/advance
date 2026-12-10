import { isAddress } from "viem";
import { context, handle, HttpError } from "@/server/http";
import { orders } from "@/server/history";

/** GET /api/orders?payer=0x…&chainId=… — the buyer's own purchases, newest first. */
export async function GET(req: Request) {
  return handle(async () => {
    const q = new URL(req.url).searchParams,
      payer = q.get("payer"),
      id = q.get("chainId");
    if (!payer || !isAddress(payer)) throw new HttpError(400, "Pass the buyer's address.");
    const c = context(id ? Number(id) : undefined);
    const rows = await orders(c, payer, await c.client.getBlockNumber());
    return rows.slice(-20).reverse();
  });
}
