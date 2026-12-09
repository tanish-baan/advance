import "server-only";
import { isAnvilAccount } from "@aevum-kit/aevum";
import { privateKeyToAccount } from "viem/accounts";
import { HttpError } from "./http";
import { z } from "zod";
import type { Hex } from "viem";
export function signer(role: "UNDERWRITER" | "QUOTE_SIGNER", chainId: number) {
  const raw = z
    .string()
    .regex(/^0x[\da-fA-F]{64}$/)
    .safeParse(process.env[role + "_PRIVATE_KEY"]);
  if (!raw.success) throw new HttpError(503, "Signing is unavailable.");
  const account = privateKeyToAccount(raw.data as Hex);
  if (chainId === 44005 && isAnvilAccount(account.address))
    throw new HttpError(503, "Signing is unavailable.");
  return account;
}
