import { advanceVaultAbi, revenueRouterAbi } from "@aevum-kit/aevum";
import { context, handle } from "@/server/http";
import { merchants } from "@/server/history";

const STATUS = ["None", "Active", "Repaid", "Defaulted"] as const;

/** The merchant directory: each registered merchant's credit file and advance, read live from the contracts. */
export async function GET(req: Request) {
  return handle(async () => {
    const id = new URL(req.url).searchParams.get("chainId"),
      c = context(id ? Number(id) : undefined);
    const list = (await merchants(c, await c.client.getBlockNumber())).slice(-50);
    const r = { address: c.router, abi: revenueRouterAbi } as const,
      v = { address: c.vault, abi: advanceVaultAbi } as const;
    const rows = await Promise.all(
      list.map(async ({ merchant }) => {
        const [[volume, count], payers, lien, quoteMax] = await Promise.all([
          c.client.readContract({ ...r, functionName: "trailingVolume", args: [merchant] }),
          c.client.readContract({ ...r, functionName: "uniquePayersOf", args: [merchant] }),
          c.client.readContract({ ...v, functionName: "lienOf", args: [merchant] }),
          c.client.readContract({ ...v, functionName: "quoteMax", args: [merchant] }),
        ]);
        const debt = lien[0] + lien[1];
        return {
          merchant,
          volume,
          payments: count,
          payers,
          quoteMax,
          status: STATUS[lien[6]] ?? "None",
          principal: lien[0],
          owed: debt,
          repaid: lien[2],
        };
      }),
    );
    return rows.reverse();
  });
}
