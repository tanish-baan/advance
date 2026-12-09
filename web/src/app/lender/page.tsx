"use client";
import { useState } from "react";
import { useReadContracts } from "wagmi";
import { advanceVaultAbi } from "@aevum-kit/aevum";
import { money } from "@advance/core";
import { encodeFunctionData, erc20Abi, parseUnits, zeroAddress } from "viem";
import { LienTable } from "@/components/LienTable";
import { VaultStats } from "@/components/VaultStats";
import { useTx } from "@/hooks/useTx";
import { TxStatus } from "@/components/TxStatus";
export default function Lender() {
  const tx = useTx(),
    v = { chainId: tx.net.chain.id, address: tx.net.vault ?? zeroAddress, abi: advanceVaultAbi } as const,
    [amount, setAmount] = useState("");
  const { data } = useReadContracts({
    contracts: [
      { ...v, functionName: "policy" },
      { ...v, functionName: "owner" },
      { ...v, functionName: "token" },
    ],
    allowFailure: false,
    query: { enabled: !!tx.net.vault, refetchInterval: 5000 },
  });
  async function move(fund: boolean) {
    if (!data || !tx.account) return;
    if (!/^\d+(\.\d{1,6})?$/.test(amount))
      throw new Error("Enter a positive amount with up to six decimals.");
    const value = parseUnits(amount, 6);
    if (!value) throw new Error("Enter a positive amount.");
    if (fund) {
      await tx.send(
        data[2],
        encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [v.address, value] }),
      );
      await tx.send(v.address, encodeFunctionData({ abi: v.abi, functionName: "fund", args: [value] }));
    } else
      await tx.send(
        v.address,
        encodeFunctionData({ abi: v.abi, functionName: "withdraw", args: [value, tx.account] }),
      );
  }
  return (
    <main className="shell">
      <h1>Lender account</h1>
      <VaultStats />
      {data && (
        <section className="ledger">
          <h2>Lending policy</h2>
          <p>
            Advances are capped at {data[0][0] / 100}% of sales and {money(data[0][6])} tUSD8. A merchant
            needs {data[0][5]} distinct payers.
          </p>
          <p>
            The fee is capped at {data[0][1] / 100}%. Checkout collects {data[0][2] / 100}–{data[0][3] / 100}%
            of each payment. Terms run up to {data[0][4] / 3600} hours.
          </p>
        </section>
      )}
      {data && tx.account?.toLowerCase() === data[1].toLowerCase() && (
        <section>
          <h2>Manage idle capital</h2>
          <label>
            Amount in tUSD8{" "}
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          <button disabled={tx.pending} onClick={() => tx.run(() => move(true))}>
            Fund vault
          </button>
          <button disabled={tx.pending} onClick={() => tx.run(() => move(false))}>
            Withdraw to owner
          </button>
        </section>
      )}
      <LienTable />
      <TxStatus tx={tx} />
    </main>
  );
}
