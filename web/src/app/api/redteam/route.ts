import { BaseError, ContractFunctionRevertedError } from "viem";
import { advanceVaultAbi } from "@aevum-kit/aevum";
import { context, handle, HttpError, merchantInput } from "@/server/http";
import { clientIp, limited } from "@/server/limits";
import { creditFile } from "@/server/underwriter/features";
import { signOffer } from "@/server/underwriter/sign";
export async function POST(req: Request) {
  return handle(async () => {
    if (process.env.DEMO_REDTEAM !== "1") throw new HttpError(404, "Demo is disabled.");
    if (limited("demo:" + clientIp(req), 5)) throw new HttpError(429, "Try again in a minute.");
    const { merchant, chainId } = merchantInput.parse(await req.json()),
      c = context(chainId);
    const { features, volumeCap, bounds } = await creditFile(c, merchant);
    if (features.quoteMax === 0n)
      throw new HttpError(409, "Run this demonstration with an eligible merchant.");
    const principal = features.quoteMax * 10n > volumeCap ? features.quoteMax * 10n : volumeCap + 1n;
    const { offer, signature } = await signOffer(c, merchant, {
      principal,
      feeBps: 0,
      splitBps: bounds.minSplitBps,
      termSeconds: 1,
    });
    try {
      await c.client.simulateContract({
        account: merchant,
        address: c.vault,
        abi: advanceVaultAbi,
        functionName: "accept",
        args: [offer, signature],
      });
    } catch (e) {
      const revert =
        e instanceof BaseError ? e.walk((x) => x instanceof ContractFunctionRevertedError) : undefined;
      if (revert instanceof ContractFunctionRevertedError && revert.data?.errorName === "ExceedsVolumeCap")
        return { revert: "ExceedsVolumeCap", principal, volumeCap };
      throw e;
    }
    throw new HttpError(409, "The expected rejection was not observed.");
  });
}
