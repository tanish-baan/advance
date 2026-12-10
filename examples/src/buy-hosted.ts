// Buys one catalog item from a running Advance app the way the storefront does: a signed quote from /api/quote,
// the buyer's EIP-3009 signature, then /api/relay (the relayer pays the gas). Prints the payment's split.
// Env: APP_URL (default http://localhost:3000), MERCHANT_ADDRESS, ROUTER_ADDRESS, BUYER_PRIVATE_KEY, SKU (espresso | filter | beans).
import { createPublicClient, encodeAbiParameters, http, isAddress, isHex, keccak256, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { aevumTestnet as chain, authorizationWindow, checkoutTypedData, revenueRouterAbi, txUrl } from "@aevum-kit/aevum";

const app = process.env.APP_URL ?? "http://localhost:3000",
  merchant = process.env.MERCHANT_ADDRESS as Address,
  raw = process.env.BUYER_PRIVATE_KEY ?? "",
  sku = process.env.SKU ?? "espresso";
if (!isAddress(merchant) || !isHex(raw) || raw.length !== 66) throw Error("Set MERCHANT_ADDRESS and BUYER_PRIVATE_KEY.");
const buyer = privateKeyToAccount(raw as Hex),
  client = createPublicClient({ chain, transport: http(undefined, { timeout: 60_000, retryCount: 6 }) });

async function post(path: string, body: unknown) {
  const res = await fetch(app + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body, (_, v: unknown) => (typeof v === "bigint" ? v.toString() : v)),
  });
  const json = await res.json();
  if (!res.ok) throw Error(`${path}: ${json.error ?? res.status}`);
  return json;
}

const { quote, signature } = await post("/api/quote", { merchant, sku, chainId: chain.id });
const router = process.env.ROUTER_ADDRESS as Address;
if (!isAddress(router)) throw Error("Set ROUTER_ADDRESS.");
const token = await client.readContract({ address: router, abi: revenueRouterAbi, functionName: "token" });
const nonce = keccak256(
  encodeAbiParameters([{ type: "address" }, { type: "address" }, { type: "bytes32" }], [router, merchant, quote.orderId]),
);
const window = authorizationWindow();
const signed = await buyer.signTypedData(
  checkoutTypedData(chain.id, token, { from: buyer.address, to: router, value: BigInt(quote.amount), nonce, ...window }),
);
const { hash } = await post("/api/relay", {
  ...quote,
  chainId: chain.id,
  from: buyer.address,
  ...window,
  signature: signed,
  quoteSignature: signature,
});
await client.waitForTransactionReceipt({ hash });
const [, , amount, toLender] = await client.readContract({
  address: router,
  abi: revenueRouterAbi,
  functionName: "paymentOf",
  args: [merchant, quote.orderId],
});
const units = (v: bigint) => (Number(v) / 1e6).toFixed(2);
console.log(`${sku} ${units(amount)} tUSD8: merchant ${units(amount - toLender)}, lender ${units(toLender)}`);
console.log(txUrl(hash));
console.log(`${app}/receipts/${merchant}/${quote.orderId}?chainId=${chain.id}`);
