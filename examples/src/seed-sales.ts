import { randomBytes } from "node:crypto";
import { createPublicClient, createWalletClient, http, isAddress, isHex, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  aevumTestnet as chain,
  checkoutTypedData,
  authorizationWindow,
  isAnvilAccount,
  revenueRouterAbi,
} from "@aevum-kit/aevum";
import { quoteData, type Quote } from "@advance/core";
import { parseSignature } from "viem";
function address(name: string) {
  const value = process.env[name];
  if (!value || !isAddress(value)) throw Error("Missing " + name);
  return value as Address;
}
function account(raw: string) {
  if (!isHex(raw) || raw.length !== 66) throw Error("Invalid signing key.");
  const a = privateKeyToAccount(raw as Hex);
  if (isAnvilAccount(a.address)) throw Error("Use fresh testnet accounts.");
  return a;
}
const merchant = address("MERCHANT_ADDRESS"),
  router = address("ROUTER_ADDRESS"),
  quoteSigner = account(process.env.QUOTE_SIGNER_PRIVATE_KEY ?? ""),
  relayer = account(process.env.RELAYER_PRIVATE_KEY ?? "");
const payers = (process.env.PAYER_PRIVATE_KEYS ?? "").split(",").map(account);
if (new Set(payers.map((p) => p.address)).size !== 4 || payers.length !== 4)
  throw Error("Supply four distinct demo payers.");
// the public RPC is slow at times: wait longer and retry (a resent signed transaction is the same transaction)
const rpc = () => http(undefined, { timeout: 60_000, retryCount: 6 });
const client = createPublicClient({ chain, transport: rpc() }),
  wallet = createWalletClient({ chain, transport: rpc(), account: relayer });
if ((await client.getChainId()) !== 44005) throw Error("Expected Aevum testnet.");
const contract = { address: router, abi: revenueRouterAbi } as const;
const token = await client.readContract({ ...contract, functionName: "token" });
const signer = await client.readContract({ ...contract, functionName: "quoteSignerOf", args: [merchant] });
if (signer.toLowerCase() !== quoteSigner.address.toLowerCase())
  throw Error("Register the hosted quote signer first.");
// SEED_FROM resumes an interrupted run at that sale (0-based), keeping the payer rotation
const from = Number(process.env.SEED_FROM ?? 0);
if (!Number.isInteger(from) || from < 0 || from > 11) throw Error("SEED_FROM must be 0 to 11.");
for (let i = from; i < 12; i++) {
  const payer = payers[i % 4],
    window = authorizationWindow();
  const quote: Quote = {
    merchant,
    amount: 250000n,
    orderId: `0x${randomBytes(32).toString("hex")}`,
    expiresAt: window.validBefore,
  };
  const qs = await quoteSigner.signTypedData(quoteData(chain.id, router, quote));
  const nonce = await client.readContract({
    ...contract,
    functionName: "authorizationNonce",
    args: [merchant, quote.orderId],
  });
  const auth = parseSignature(
    await payer.signTypedData(
      checkoutTypedData(chain.id, token, {
        from: payer.address,
        to: router,
        value: quote.amount,
        nonce,
        ...window,
      }),
    ),
  );
  const call = {
    ...contract,
    account: relayer,
    functionName: "payWithAuthorization",
    args: [quote, qs, { from: payer.address, ...window, v: 27 + auth.yParity, r: auth.r, s: auth.s }],
  } as const;
  await client.simulateContract(call);
  const hash = await wallet.writeContract({ ...call, type: "legacy" });
  const receipt = await client.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw Error("Seed payment failed: " + hash);
  console.log(i + 1, hash);
}
