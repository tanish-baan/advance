// Run against an isolated "make fork". All transactions stay on chain 440050.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  createTestClient,
  http,
  parseAbi,
  encodeFunctionData,
  encodeAbiParameters,
  keccak256,
  erc20Abi,
  type Hex,
  type Abi,
  type Address,
} from "viem";
import { mnemonicToAccount } from "viem/accounts";
import {
  aevumFork as chain,
  TUSD8_ADDRESS as token,
  checkoutTypedData,
  revenueRouterAbi as routerAbi,
  advanceVaultAbi as vaultAbi,
} from "@aevum-kit/aevum";
import { quoteData, type Quote, type Offer } from "@advance/core";

const transport = http("http://127.0.0.1:8555"),
  client = createPublicClient({ chain, transport }),
  test = createTestClient({ chain, transport, mode: "anvil" });
assert.equal(await client.getChainId(), 440050, "Start an isolated Aevum fork on port 8555.");
const mnemonic = "test test test test test test test test test test test junk";
const [owner, merchant, underwriter, quoter, relayer, ...payers] = Array.from(
  { length: 9 },
  (_, addressIndex) => mnemonicToAccount(mnemonic, { addressIndex }),
);
// Reset local gas balances so repeated runs also work on high-fee fork blocks.
for (const actor of [owner, merchant, relayer, ...payers])
  await test.setBalance({ address: actor.address, value: 10n ** 36n });
const wallet = createWalletClient({ chain, transport });
async function receipt(hash: Hex) {
  const r = await client.waitForTransactionReceipt({ hash });
  assert.equal(r.status, "success");
  return r;
}
async function send(account: typeof owner | Address, to: Address, data: Hex) {
  return receipt(await wallet.sendTransaction({ account, to, data, type: "legacy" }));
}
async function deploy(name: string, abi: Abi, args: readonly unknown[]) {
  const path = new URL(`../../contracts/out/${name}.sol/${name}.json`, import.meta.url);
  const artifact = JSON.parse(await readFile(path, "utf8"));
  const r = await receipt(
    await wallet.deployContract({
      account: owner,
      abi,
      args,
      bytecode: artifact.bytecode.object,
      type: "legacy",
    }),
  );
  assert.ok(r.contractAddress);
  return r.contractAddress;
}
const startBlock = await client.getBlockNumber();
const vault = await deploy("AdvanceVault", vaultAbi, [token, owner.address]);
const router = await deploy("RevenueRouter", routerAbi, [token, vault, 600n, 36n]);
await send(owner, vault, encodeFunctionData({ abi: vaultAbi, functionName: "bindRouter", args: [router] }));
await send(
  owner,
  vault,
  encodeFunctionData({
    abi: vaultAbi,
    functionName: "setPolicy",
    args: [
      {
        maxAdvanceBps: 5000,
        maxFeeBps: 1200,
        minSplitBps: 1000,
        maxSplitBps: 3000,
        maxTermSeconds: 172800,
        minUniquePayers: 3,
        maxPrincipal: 5000000n,
      },
    ],
  }),
);
await send(
  owner,
  vault,
  encodeFunctionData({ abi: vaultAbi, functionName: "setUnderwriter", args: [underwriter.address] }),
);
const minter = "0x4d4b7031D35B74215bebe33F6AF6e682Ea99d0b1";
const mintAbi = parseAbi([
  "function configureMinter(address,uint256) returns (bool)",
  "function mint(address,uint256) returns (bool)",
]);
await test.impersonateAccount({ address: minter });
await test.setBalance({ address: minter, value: 10n ** 36n });
try {
  await send(
    minter,
    token,
    encodeFunctionData({ abi: mintAbi, functionName: "configureMinter", args: [minter, 1000000000n] }),
  );
  for (const a of [owner, ...payers])
    await send(
      minter,
      token,
      encodeFunctionData({ abi: mintAbi, functionName: "mint", args: [a.address, 25000000n] }),
    );
} finally {
  await test.stopImpersonatingAccount({ address: minter });
}
await send(
  owner,
  token,
  encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [vault, 6000000n] }),
);
await send(owner, vault, encodeFunctionData({ abi: vaultAbi, functionName: "fund", args: [6000000n] }));
await send(
  merchant,
  router,
  encodeFunctionData({
    abi: routerAbi,
    functionName: "registerMerchant",
    args: [merchant.address, quoter.address],
  }),
);
for (const a of payers)
  await send(
    a,
    token,
    encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [router, 25000000n] }),
  );
for (let i = 0; i < 12; i++) {
  const q: Quote = {
    merchant: merchant.address,
    orderId: keccak256(encodeAbiParameters([{ type: "uint256" }], [BigInt(i)])),
    amount: 1000000n,
    expiresAt: (await client.getBlock()).timestamp + 900n,
  };
  const sig = await quoter.signTypedData(quoteData(chain.id, router, q));
  await send(
    payers[i % 4],
    router,
    encodeFunctionData({ abi: routerAbi, functionName: "pay", args: [q, sig] }),
  );
}
const web = fileURLToPath(new URL("../../web/", import.meta.url)),
  port = process.env.E2E_PORT ?? "3045",
  base = "http://127.0.0.1:" + port;
const key = (account: typeof owner) => {
  const bytes = account.getHdKey().privateKey;
  assert.ok(bytes);
  return "0x" + Buffer.from(bytes).toString("hex");
};
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "dev", "--webpack", "--hostname", "127.0.0.1", "--port", port],
  {
    cwd: web,
    stdio: ["ignore", "inherit", "inherit"],
    env: {
      ...process.env,
      ADVANCE_FORK_DEMO: "1",
      NEXT_PUBLIC_NETWORKS: "fork",
      NEXT_PUBLIC_ROUTER_FORK: router,
      NEXT_PUBLIC_VAULT_FORK: vault,
      NEXT_PUBLIC_DEPLOY_BLOCK_FORK: String(startBlock),
      NEXT_PUBLIC_DEMO_MERCHANT: merchant.address,
      UNDERWRITER_PRIVATE_KEY: key(underwriter),
      QUOTE_SIGNER_PRIVATE_KEY: key(quoter),
      RELAYER_PRIVATE_KEY: key(relayer),
      LLM_PROVIDER: "none",
      DEMO_REDTEAM: "1",
    },
  },
);
async function post(path: string, body: unknown) {
  const res = await fetch(base + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body, (_, v: unknown) => (typeof v === "bigint" ? v.toString() : v)),
  });
  const data = await res.json();
  assert.equal(res.status, 200, JSON.stringify(data));
  return data;
}
try {
  let ready = false;
  for (let i = 0; i < 90; i++) {
    if (server.exitCode !== null) throw new Error("Web server exited.");
    try {
      if ((await fetch(base + "/api/relay")).ok) {
        ready = true;
        break;
      }
    } catch {}
    await delay(1000);
  }
  assert.ok(ready, "Web server did not become ready.");
  const req = { merchant: merchant.address, chainId: chain.id };
  const red = await post("/api/redteam", req);
  assert.equal(red.revert, "ExceedsVolumeCap");
  const res = await post("/api/underwrite", req);
  assert.equal(res.mode, "deterministic");
  assert.equal(res.approved, true);
  const offer: Offer = {
    ...res.offer,
    principal: BigInt(res.offer.principal),
    fee: BigInt(res.offer.fee),
    nonce: BigInt(res.offer.nonce),
    expiresAt: BigInt(res.offer.expiresAt),
  };
  await send(
    merchant,
    vault,
    encodeFunctionData({ abi: vaultAbi, functionName: "accept", args: [offer, res.signature] }),
  );
  const { quote: raw, signature } = await post("/api/quote", { ...req, sku: "espresso" });
  const q: Quote = { ...raw, amount: BigInt(raw.amount), expiresAt: BigInt(raw.expiresAt) };
  const nonce = await client.readContract({
    address: router,
    abi: routerAbi,
    functionName: "authorizationNonce",
    args: [merchant.address, q.orderId],
  });
  const validBefore = (await client.getBlock()).timestamp + 600n;
  const auth = await payers[0].signTypedData(
    checkoutTypedData(chain.id, token, {
      from: payers[0].address,
      to: router,
      value: q.amount,
      nonce,
      validAfter: 0n,
      validBefore,
    }),
  );
  const payment = await post("/api/relay", {
    ...q,
    chainId: chain.id,
    from: payers[0].address,
    signature: auth,
    quoteSignature: signature,
    validAfter: 0n,
    validBefore,
  });
  await receipt(payment.hash);
  const detail = await client.readContract({
    address: router,
    abi: routerAbi,
    functionName: "paymentOf",
    args: [merchant.address, q.orderId],
  });
  assert.equal(detail[3], (q.amount * BigInt(offer.splitBps)) / 10000n);
  const due = await client.readContract({
    address: vault,
    abi: vaultAbi,
    functionName: "outstanding",
    args: [merchant.address],
  });
  await send(
    merchant,
    token,
    encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [vault, due] }),
  );
  await send(
    merchant,
    vault,
    encodeFunctionData({ abi: vaultAbi, functionName: "repay", args: [merchant.address, due] }),
  );
  const lien = await client.readContract({
    address: vault,
    abi: vaultAbi,
    functionName: "lienOf",
    args: [merchant.address],
  });
  assert.equal(lien[6], 2);
  assert.equal(lien[2], offer.principal + offer.fee);
  const next = await post("/api/quote", { ...req, sku: "filter" });
  const nextQuote = {
    ...next.quote,
    amount: BigInt(next.quote.amount),
    expiresAt: BigInt(next.quote.expiresAt),
  };
  await send(
    payers[1],
    router,
    encodeFunctionData({ abi: routerAbi, functionName: "pay", args: [nextQuote, next.signature] }),
  );
  const after = await client.readContract({
    address: router,
    abi: routerAbi,
    functionName: "paymentOf",
    args: [merchant.address, nextQuote.orderId],
  });
  assert.equal(after[3], 0n);
  assert.equal(
    await client.readContract({ address: vault, abi: vaultAbi, functionName: "liquidity" }),
    6000000n + offer.fee,
  );
  console.log("Fork lifecycle passed.", {
    router,
    vault,
    merchant: merchant.address,
    receipt: base + "/receipts/" + merchant.address + "/" + q.orderId + "?chainId=" + chain.id,
  });
  const liens = await (await fetch(base + "/api/liens?chainId=" + chain.id)).json();
  assert.equal(
    liens.find((l: { merchant: string }) => l.merchant.toLowerCase() === merchant.address.toLowerCase())
      ?.status,
    "Repaid",
  );
  if (process.argv.includes("--serve")) {
    console.log("Demo server ready at " + base);
    await new Promise<void>((resolve) => {
      process.once("SIGINT", resolve);
      process.once("SIGTERM", resolve);
    });
  }
} finally {
  server.kill("SIGTERM");
}
