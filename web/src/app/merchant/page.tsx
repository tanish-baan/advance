"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useReadContracts } from "wagmi";
import { encodeFunctionData, erc20Abi, isAddress, zeroAddress } from "viem";
import { advanceVaultAbi, revenueRouterAbi } from "@aevum-kit/aevum";
import { money } from "@advance/core";
import { z } from "zod";
import { useTx } from "@/hooks/useTx";
import { MerchantDirectory } from "@/components/MerchantDirectory";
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
    <main id="top" className="console">
      <div className="wrap">
        <header className="console__head">
          <p className="t-label muted">{net.label} · Merchant</p>
          <h1>Merchant account</h1>
          <p className="t-lead">Your credit file, your offer and your repayment, read from the chain every 5 seconds.</p>
        </header>
        <div id="offer">
          {!account ? (
            <div className="notice">
              <p className="t-lead">Connect the merchant wallet to open your credit file.</p>
              <ConnectButton.Custom>
                {({ openConnectModal, mounted }) => (
                  <button className="btn btn--primary" type="button" disabled={!mounted} onClick={openConnectModal}>
                    Connect wallet
                  </button>
                )}
              </ConnectButton.Custom>
            </div>
          ) : !net.router || !net.vault ? (
            <div className="notice">
              <p className="t-lead">Awaiting protocol deployment.</p>
            </div>
          ) : !data ? (
            <div className="notice">
              <p className="t-lead">{isError ? "Credit file unavailable." : "Loading credit file…"}</p>
            </div>
          ) : !registered ? (
            <div className="notice">
              <p className="t-lead">Register this wallet as the payout address and enable hosted checkout.</p>
              <button className="btn btn--primary" disabled={tx.pending} onClick={() => tx.run(register)}>
                Register merchant
              </button>
            </div>
          ) : (
            <>
              <div className="grid console__grid">
                <section className="card m-nolift span-7" aria-labelledby="file-h">
                  <h2 id="file-h">Sales credit file</h2>
                  <dl className="kv">
                    <div>
                      <dt>Trailing sales</dt>
                      <dd>
                        {money(data[1][0])}
                        <small>tUSD8</small>
                      </dd>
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
                      <dd>
                        {money(data[4])}
                        <small>tUSD8</small>
                      </dd>
                    </div>
                  </dl>
                  <Link className="link" href={"/store/" + m}>
                    Open your storefront
                  </Link>
                  <details>
                    <summary>Sales by bucket</summary>
                    <div className="table-wrap">
                      <table className="table">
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
                    </div>
                  </details>
                </section>
                {open && lien ? (
                  <section className="card m-nolift span-5" aria-labelledby="lien-h">
                    <h2 id="lien-h">{lien[6] === 3 ? "Defaulted advance" : "Active advance"}</h2>
                    <p className="big-figure">
                      {money(lien[2])}
                      <small>of {money(debt)} tUSD8 repaid</small>
                    </p>
                    <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={10000} aria-valuenow={Number((lien[2] * 10000n) / debt)} aria-label="Repaid">
                      <i style={{ width: `${Number((lien[2] * 10000n) / debt) / 100}%` }} />
                    </div>
                    <p className="t-small">
                      Matures {new Date(Number(lien[4]) * 1000).toLocaleString()} · {lien[5] / 100}% of each sale
                    </p>
                    <button
                      className="btn btn--primary"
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
                  <section className="card m-nolift span-5" aria-labelledby="request-h">
                    <h2 id="request-h">Request an advance</h2>
                    <label className="field">
                      Business description <span className="hint">Optional. The underwriter reads it as data.</span>
                      <textarea
                        maxLength={1000}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                      />
                    </label>
                    <button className="btn btn--primary" disabled={tx.pending} onClick={() => tx.run(check, { loading: "Reading your credit file and pricing an offer" })}>
                      Check my offer
                    </button>
                    {decision && (
                      <p className="decline" role="status">
                        {decision}
                      </p>
                    )}
                    {result && result.offer.merchant.toLowerCase() === m.toLowerCase() && (
                      <article className="offer" aria-labelledby="offer-h">
                        <h3 id="offer-h" className="offer__amt">
                          {money(result.offer.principal)}
                          <small>tUSD8 advance</small>
                        </h3>
                        <dl className="kv kv--3">
                          <div>
                            <dt>Fee</dt>
                            <dd>{money(result.offer.fee)}</dd>
                          </div>
                          <div>
                            <dt>Split</dt>
                            <dd>{result.offer.splitBps / 100}%</dd>
                          </div>
                          <div>
                            <dt>Term</dt>
                            <dd>
                              {Math.ceil(result.offer.termSeconds / 3600)}
                              <small>hours</small>
                            </dd>
                          </div>
                        </dl>
                        <p className="offer__note">{result.rationale}</p>
                        {result.riskFlags.length > 0 && (
                          <div className="flags">
                            {result.riskFlags.map((f) => (
                              <span key={f}>{f}</span>
                            ))}
                          </div>
                        )}
                        <p className="offer__meta">
                          {result.model ?? result.mode} · On-chain cap {money(result.features.quoteMax)} tUSD8
                        </p>
                        <button
                          className="btn btn--primary"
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
              </div>
              <section className="card m-nolift" id="redteam" aria-labelledby="redteam-h">
                <details>
                  <summary id="redteam-h">Test the underwriter cap</summary>
                  <p>
                    Signs an offer ten times your on-chain cap with the real underwriter key, then simulates accepting it. The
                    vault should reject it.
                  </p>
                  <button
                    className="btn btn--secondary"
                    disabled={tx.pending}
                    onClick={() =>
                      tx.run(
                        async () => {
                          const res = z
                            .object({ revert: z.string() })
                            .parse(await post("/api/redteam", { merchant: m, chainId }));
                          tx.setMessage("Vault rejected the oversized offer · " + res.revert);
                        },
                        { loading: "Signing a 10× offer and simulating it against the vault" },
                      )
                    }
                  >
                    Simulate a compromised underwriter
                  </button>
                </details>
              </section>
            </>
          )}
        </div>
        <MerchantDirectory you={account} />
      </div>
    </main>
  );
}
