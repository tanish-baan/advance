import { address, context, handle } from "@/server/http";
import { history, liens } from "@/server/history";
export async function GET(req: Request, { params }: { params: Promise<{ address: string }> }) {
  return handle(async () => {
    const m = address.parse((await params).address),
      id = new URL(req.url).searchParams.get("chainId"),
      c = context(id ? Number(id) : undefined);
    const end = await c.client.getBlockNumber();
    const [h, advances] = await Promise.all([history(c, m, end), liens(c, end)]);
    const payers: Record<string, bigint> = {};
    for (const p of h.payments) payers[p.payer] = (payers[p.payer] ?? 0n) + p.amount;
    return {
      liens: advances.filter((row) => row.merchant.toLowerCase() === m.toLowerCase()),
      lastScannedBlock: h.last,
      payments: h.payments.slice(-50).reverse(),
      payers,
    };
  });
}
