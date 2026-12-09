"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useReadContracts } from "wagmi";
import { encodeFunctionData, erc20Abi, isAddress, zeroAddress } from "viem";
import { advanceVaultAbi, revenueRouterAbi } from "@aevum-kit/aevum";
import { money } from "@advance/core";
import { z } from "zod";
import { useTx } from "@/hooks/useTx";
import { TxStatus } from "@/components/TxStatus";
import { offerWire, post } from "@/lib/wire";
export default function Merchant() {
  const tx = useTx(),
    { net, account } = tx,
    m = account ?? zeroAddress,
    chainId = net.chain.id;
  const r = { address: net.router ?? zeroAddress, chainId, abi: revenueRouterAbi } as const,
    v = { address: net.vault ?? zeroAddress, chainId, abi: advanceVaultAbi } as const;
  const { data, isError } = useReadContracts({
    contracts: [
      { ...r, functionName: "merchantOf", args: [m] },
      { ...r, functionName: "trailingVolume", args: [m] },
      { ...r, functionName: "uniquePayersOf", args: [m] },
      { ...v, functionName: "lienOf", args: [m] },
      { ...v, functionName: "quoteMax", args: [m] },
      { ...r, functionName: "token" },
      { ...r, functionName: "windowBuckets" },
    ],
    allowFailure: false,
    query: { enabled: !!account && !!net.vault && !!net.router, refetchInterval: 5000 },
  });
  const buckets = useReadContracts({
    contracts: [{ ...r, functionName: "bucketsOf", args: [m, data?.[6] ?? 0n] }],
    allowFailure: false,
    query: { enabled: !!data, refetchInterval: 5000 },
  });
  const [description, setDescription] = useState(""),
    [result, setResult] = useState<z.infer<typeof offerWire>>(),
    [decision, setDecision] = useState("");
  useEffect(() => {
    setResult(undefined);
    setDecision("");
  }, [m, chainId]);
  const lien = data?.[3],
    open = lien && (lien[6] === 1 || lien[6] === 3),
    debt = lien ? lien[0] + lien[1] : 0n,
    registered = data && data[0].payout !== zeroAddress;
  async function register() {
    const res = await fetch("/api/quote?chainId=" + chainId);
    const details = await res.json();
    if (!res.ok || !isAddress(details.signer))
      throw new Error(details.error ?? "Hosted checkout is unavailable.");
    await tx.send(
      r.address,
      encodeFunctionData({ abi: r.abi, functionName: "registerMerchant", args: [m, details.signer] }),
    );
  }
  async function check() {
    setDecision("");
    setResult(undefined);
    const raw = await post("/api/underwrite", { merchant: m, chainId, description });
    const d = z
      .object({ approved: z.boolean(), riskFlags: z.array(z.string()), rationale: z.string().optional() })
      .parse(raw);
    if (d.approved) setResult(offerWire.parse(raw));
    else setDecision([d.rationale, ...d.riskFlags].filter(Boolean).join(" ") || "Offer declined.");
  }
  return (
    <main className="shell">
      <header>
        <p className="eyebrow">{net.label}</p>
        <h1>Merchant account</h1>
      </header>
      {!account ? (
        <p>Connect the merchant wallet to open your credit file.</p>
      ) : !net.router || !net.vault ? (
        <p>Awaiting protocol deployment.</p>
      ) : !data ? (
        <p>{isError ? "Credit file unavailable." : "Loading credit file…"}</p>
      ) : !registered ? (
        <div>
          <p>Register this wallet as the payout address and enable hosted checkout.</p>
          <button disabled={tx.pending} onClick={() => tx.run(register)}>
            Register merchant
          </button>
        </div>
      ) : (
        <>
          <section className="ledger">
            <h2>Sales credit file</h2>
            <dl>
              <div>
                <dt>Trailing sales</dt>
                <dd>{money(data[1][0])} tUSD8</dd>
              </div>
              <div>
                <dt>Window payments</dt>
                <dd>{String(data[1][1])}</dd>
              </div>
              <div>
                <dt>Lifetime distinct payers</dt>
                <dd>{String(data[2])}</dd>
              </div>
              <div>
                <dt>Available principal cap</dt>
                <dd>{money(data[4])} tUSD8</dd>
              </div>
            </dl>
            <Link href={"/store/" + m}>Open your storefront ↗</Link>
            <details>
              <summary>Sales by bucket</summary>
              <table>
                <thead>
                  <tr>
                    <th>Buckets ago</th>
                    <th>Payments</th>
                    <th>tUSD8</th>
                  </tr>
                </thead>
                <tbody>
                  {buckets.data?.[0].map((b, i, a) => (
                    <tr key={i}>
                      <td>{a.length - 1 - i}</td>
                      <td>{String(b.count)}</td>
                      <td>{money(b.volume)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>
          {open && lien ? (
            <section className="ledger">
              <h2>{lien[6] === 3 ? "Defaulted advance" : "Active advance"}</h2>
              <p>
                {money(lien[2])} of {money(debt)} tUSD8 repaid
              </p>
              <progress value={Number((lien[2] * 10000n) / debt)} max={10000} />
              <p>
                Matures {new Date(Number(lien[4]) * 1000).toLocaleString()} · {lien[5] / 100}% of each sale
              </p>
              <button
                disabled={tx.pending}
                onClick={() =>
                  tx.run(async () => {
                    const remaining = debt - lien[2];
                    await tx.send(
                      data[5],
                      encodeFunctionData({
                        abi: erc20Abi,
                        functionName: "approve",
                        args: [v.address, remaining],
                      }),
                    );
                    await tx.send(
                      v.address,
                      encodeFunctionData({ abi: v.abi, functionName: "repay", args: [m, remaining] }),
                    );
                  })
                }
              >
                Repay {money(debt - lien[2])} tUSD8
              </button>
            </section>
          ) : (
            <section className="ledger">
              <h2>Request an advance</h2>
              <label>
                Business description{" "}
                <textarea
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>
              <button disabled={tx.pending} onClick={() => tx.run(check)}>
                Check my offer
              </button>
              {decision && <p role="status">{decision}</p>}
              {result && result.offer.merchant.toLowerCase() === m.toLowerCase() && (
                <article>
                  <h2>{money(result.offer.principal)} tUSD8 advance</h2>
                  <p>
                    Fee {money(result.offer.fee)} tUSD8 · Split {result.offer.splitBps / 100}% · Term{" "}
                    {Math.ceil(result.offer.termSeconds / 3600)} hours
                  </p>
                  <p>{result.rationale}</p>
                  <p>{result.riskFlags.join(" ")}</p>
                  <p>
                    {result.model ?? result.mode} · On-chain cap {money(result.features.quoteMax)} tUSD8
                  </p>
                  <button
                    disabled={tx.pending}
                    onClick={() =>
                      tx.run(async () => {
                        await tx.send(
                          v.address,
                          encodeFunctionData({
                            abi: v.abi,
                            functionName: "accept",
                            args: [result.offer, result.signature],
                          }),
                        );
                        setResult(undefined);
                      })
                    }
                  >
                    Accept advance
                  </button>
                </article>
              )}
            </section>
          )}
          <details>
            <summary>Test the underwriter cap</summary>
            <button
              disabled={tx.pending}
              onClick={() =>
                tx.run(async () => {
                  const res = z
                    .object({ revert: z.string() })
                    .parse(await post("/api/redteam", { merchant: m, chainId }));
                  tx.setMessage("Vault rejected the oversized offer · " + res.revert);
                })
              }
            >
              Simulate a compromised underwriter
            </button>
          </details>
        </>
      )}
      <TxStatus tx={tx} />
    </main>
  );
}
