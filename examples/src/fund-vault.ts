// Run on the Aevum testnet with an encrypted owner keystore.
import { execFileSync } from "node:child_process";
import { createPublicClient, http, isAddress, parseUnits, erc20Abi } from "viem";
import { aevumTestnet as chain, advanceVaultAbi } from "@aevum-kit/aevum";

const vault = process.env.VAULT_ADDRESS,
  keystore = process.env.OWNER_KEYSTORE,
  raw = process.env.FUND_AMOUNT;
if (!vault || !isAddress(vault) || !keystore || !raw || !/^\d+(\.\d{1,6})?$/.test(raw))
  throw Error("Set VAULT_ADDRESS, OWNER_KEYSTORE and FUND_AMOUNT.");
const amount = parseUnits(raw, 6);
if (amount === 0n) throw Error("Choose a positive funding amount.");
const client = createPublicClient({ chain, transport: http() });
if ((await client.getChainId()) !== 44005) throw Error("Expected Aevum testnet.");
const [owner, token] = await Promise.all([
  client.readContract({ address: vault, abi: advanceVaultAbi, functionName: "owner" }),
  client.readContract({ address: vault, abi: advanceVaultAbi, functionName: "token" }),
]);
const password = process.env.OWNER_PASSWORD_FILE ? ["--password-file", process.env.OWNER_PASSWORD_FILE] : [];
const signing = ["--keystore", keystore, ...password];
const address = execFileSync("cast", ["wallet", "address", ...signing], {
  encoding: "utf8",
  stdio: ["inherit", "pipe", "inherit"],
}).trim();
if (address.toLowerCase() !== owner.toLowerCase()) throw Error("The keystore is not the vault owner.");
if (
  (await client.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [owner] })) <
  amount
)
  throw Error("Owner tUSD8 balance is below the requested amount.");
const send = (args: string[]) =>
  execFileSync(
    "cast",
    ["send", ...args, "--legacy", "--rpc-url", chain.rpcUrls.default.http[0], ...signing],
    { stdio: "inherit" },
  );
const allowance = await client.readContract({
  address: token,
  abi: erc20Abi,
  functionName: "allowance",
  args: [owner, vault],
});
if (allowance < amount) send([token, "approve(address,uint256)", vault, amount.toString()]);
send([vault, "fund(uint256)", amount.toString()]);
