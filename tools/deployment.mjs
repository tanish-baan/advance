// Generate a public manifest only from confirmed broadcast receipts.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
const run = JSON.parse(readFileSync("contracts/broadcast/DeployAdvance.s.sol/44005/run-latest.json", "utf8"));
if (Number(run.chain) !== 44005) throw Error("Expected an Aevum deployment.");
function transaction(name) {
  const tx = run.transactions.find((t) => t.contractName === name && t.transactionType === "CREATE");
  const receipt = run.receipts.find((r) => r.transactionHash === tx?.hash);
  if (!receipt || BigInt(receipt.status) !== 1n) throw Error("Missing confirmed " + name + " deployment.");
  return { address: receipt.contractAddress ?? tx.contractAddress, hash: tx.hash, block: Number(BigInt(receipt.blockNumber)) };
}
const vault = transaction("AdvanceVault"),
  router = transaction("RevenueRouter");
if (
  !run.transactions.length ||
  run.transactions.some(
    (t) => !run.receipts.some((r) => r.transactionHash === t.hash && BigInt(r.status) === 1n),
  )
)
  throw Error("Incomplete deployment.");
const rpc = process.env.AEVUM_RPC ?? "https://rpc-test.qday.info";
const call = (signature) =>
  execFileSync("cast", ["call", vault.address, signature, "--rpc-url", rpc, "--json"], {
    encoding: "utf8",
  }).trim();
const fields = [
  "maxAdvanceBps",
  "maxFeeBps",
  "minSplitBps",
  "maxSplitBps",
  "maxTermSeconds",
  "minUniquePayers",
  "maxPrincipal",
];
const policy = Object.fromEntries(
  JSON.parse(call("policy()(uint16,uint16,uint16,uint16,uint32,uint32,uint128)")).map((value, i) => [
    fields[i],
    String(value),
  ]),
);
mkdirSync("deployments", { recursive: true });
writeFileSync(
  "deployments/aevum.json",
  JSON.stringify(
    {
      chainId: 44005,
      deployBlock: vault.block,
      vault,
      router,
      policy,
      commit: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
    },
    null,
    2,
  ) + "\n",
);
