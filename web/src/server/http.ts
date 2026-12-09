import "server-only";
import { z } from "zod";
import { createPublicClient, http, isAddress, type Address } from "viem";
import { networkByChainId, defaultNetwork } from "@/lib/env";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export const address = z.custom<Address>((v) => typeof v === "string" && isAddress(v));
export const merchantInput = z.object({ chainId: z.number().int().optional(), merchant: address });
export function context(chainId?: number) {
  const net = chainId === undefined ? defaultNetwork : networkByChainId(chainId);
  if (!net) throw new HttpError(400, "Unknown network.");
  if (!net.router || !net.vault)
    throw new HttpError(503, "Advance contracts are not configured on this network.");
  return {
    net,
    router: net.router,
    vault: net.vault,
    client: createPublicClient({ chain: net.chain, transport: http() }),
  };
}
export type Context = ReturnType<typeof context>;
export const json = (data: unknown) =>
  new Response(
    JSON.stringify(data, (_, v: unknown) => (typeof v === "bigint" ? v.toString() : v)),
    { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } },
  );
export async function handle(run: () => Promise<unknown>) {
  try {
    return json(await run());
  } catch (e) {
    const bad = e instanceof z.ZodError || e instanceof SyntaxError;
    return Response.json(
      {
        error:
          e instanceof HttpError ? e.message : bad ? "Invalid request." : "Service temporarily unavailable.",
      },
      { status: e instanceof HttpError ? e.status : bad ? 400 : 503 },
    );
  }
}
