import { context, handle } from "@/server/http";
import { liens } from "@/server/history";
export async function GET(req: Request) {
  return handle(async () => {
    const id = new URL(req.url).searchParams.get("chainId"),
      c = context(id ? Number(id) : undefined);
    return (await liens(c, await c.client.getBlockNumber())).slice(-100).reverse();
  });
}
