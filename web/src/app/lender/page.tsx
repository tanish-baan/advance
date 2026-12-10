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
    <main id="top" className="console">
      <div className="wrap">
        <header className="console__head">
          <p className="t-label muted">{tx.net.label} · Lender</p>
          <h1>Lender account</h1>
          <p className="t-lead">Capital in the vault, what it has advanced and the policy the contract enforces on every offer.</p>
        </header>
        <div className="stack">
          <VaultStats />
          {data && (
            <section className="card m-nolift" id="policy" aria-labelledby="policy-h">
              <h2 id="policy-h">Lending policy</h2>
              <dl className="kv kv--3">
                <div>
                  <dt>Advance cap</dt>
                  <dd>
                    {data[0][0] / 100}%<small>of sales</small>
                  </dd>
                </div>
                <div>
                  <dt>Largest advance</dt>
                  <dd>
                    {money(data[0][6])}
                    <small>tUSD8</small>
                  </dd>
                </div>
                <div>
                  <dt>Distinct payers needed</dt>
                  <dd>{data[0][5]}</dd>
                </div>
                <div>
                  <dt>Fee cap</dt>
                  <dd>
                    {data[0][1] / 100}%<small>of principal</small>
                  </dd>
                </div>
                <div>
                  <dt>Split of each payment</dt>
                  <dd>
                    {data[0][2] / 100}–{data[0][3] / 100}%
                  </dd>
                </div>
                <div>
                  <dt>Longest term</dt>
                  <dd>
                    {data[0][4] / 3600}
                    <small>hours</small>
                  </dd>
                </div>
              </dl>
            </section>
          )}
          {data && tx.account?.toLowerCase() === data[1].toLowerCase() && (
            <section className="card m-nolift" aria-labelledby="capital-h">
              <h2 id="capital-h">Manage idle capital</h2>
              <label className="field">
                Amount in tUSD8
                <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
              </label>
              <div className="btn-row">
                <button className="btn btn--primary" disabled={tx.pending} onClick={() => tx.run(() => move(true))}>
                  Fund vault
                </button>
                <button className="btn btn--secondary" disabled={tx.pending} onClick={() => tx.run(() => move(false))}>
                  Withdraw to owner
                </button>
              </div>
            </section>
          )}
          <LienTable />
        </div>
        <TxStatus tx={tx} />
      </div>
    </main>
  );
}
