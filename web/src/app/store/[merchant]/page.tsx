"use client";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { useReadContracts, useSignTypedData } from "wagmi";
import { encodeAbiParameters, encodeFunctionData, erc20Abi, isAddress, keccak256, zeroAddress } from "viem";
import { authorizationWindow, checkoutTypedData, revenueRouterAbi } from "@aevum-kit/aevum";
import { z } from "zod";
import { useTx } from "@/hooks/useTx";
import { hex, post, quoteWire } from "@/lib/wire";
const items = [
  ["espresso", "Espresso", "1.00"],
  ["filter", "Filter coffee", "1.50"],
  ["beans", "Coffee beans", "2.00"],
] as const;
export default function Store({ params }: { params: Promise<{ merchant: string }> }) {
  const { merchant } = use(params),
    tx = useTx(),
    nav = useRouter(),
    sign = useSignTypedData();
  const [mode, setMode] = useState("Gasless");
  const router = tx.net.router;
  const { data } = useReadContracts({
    contracts: [
      {
        chainId: tx.net.chain.id,
        address: router ?? zeroAddress,
        abi: revenueRouterAbi,
        functionName: "token",
      },
    ],
    allowFailure: false,
    query: { enabled: !!router, refetchInterval: 5000 },
  });
  async function buy(sku: string) {
    if (!isAddress(merchant) || !router || !data || !tx.account)
      throw new Error("Connect your wallet to a configured store.");
    const chainId = tx.net.chain.id;
    if (sign.isPending) return;
    const { quote, signature } = quoteWire.parse(await post("/api/quote", { merchant, sku, chainId }));
    if (mode === "Standard") {
      await tx.send(
        data[0],
        encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [router, quote.amount] }),
      );
      await tx.send(
        router,
        encodeFunctionData({ abi: revenueRouterAbi, functionName: "pay", args: [quote, signature] }),
      );
    } else {
      const nonce = keccak256(
        encodeAbiParameters(
          [{ type: "address" }, { type: "address" }, { type: "bytes32" }],
          [router, merchant, quote.orderId],
        ),
      );
      const window = authorizationWindow();
      tx.progress("Sign the payment in your wallet", "Gasless: the relayer pays the network fee.");
      const signed = await sign.signTypedDataAsync({
        ...checkoutTypedData(chainId, data[0], {
          from: tx.account,
          to: router,
          value: quote.amount,
          nonce,
          ...window,
        }),
      });
      tx.progress("Sending your payment", "The relayer submits it on Aevum.");
      const { hash } = z
        .object({ hash: hex })
        .parse(
          await post("/api/relay", {
            ...quote,
            chainId,
            from: tx.account,
            ...window,
            signature: signed,
            quoteSignature: signature,
          }),
        );
      await tx.wait(hash);
    }
    nav.push(`/receipts/${merchant}/${quote.orderId}?chainId=${chainId}`);
  }
  return (
    <main id="top" className="console">
      <div className="wrap">
        <div className="store-head">
          <header className="console__head" style={{ marginBottom: 0 }}>
            <p className="t-label muted">Merchant storefront</p>
            <h1>Coffee counter</h1>
            <p className="t-lead">Choose a coffee and pay in testnet tUSD8. Every sale adds to this merchant&rsquo;s credit file.</p>
          </header>
          <div>
            <div className="segmented" role="radiogroup" aria-label="Payment method">
              {["Gasless", "Standard"].map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={mode === option}
                  onClick={() => setMode(option)}
                >
                  {option}
                </button>
              ))}
            </div>
            <p className="segmented-note">
              {mode === "Gasless"
                ? "You sign once; the relayer pays the gas."
                : "You approve tUSD8, then pay from your wallet."}
            </p>
          </div>
        </div>
        <div className="grid">
          {items.map(([sku, name, price]) => (
            <article key={sku} className="card m-nolift product span-4">
              <h2 className="t-card">{name}</h2>
              <p className="product__price">
                {price}
                <small>tUSD8</small>
              </p>
              <button
                className="btn btn--primary"
                disabled={!tx.account || !router || !data || tx.pending || !isAddress(merchant)}
                onClick={() => tx.run(() => buy(sku))}
              >
                Pay {price} tUSD8
              </button>
            </article>
          ))}
        </div>
        {!isAddress(merchant) ? (
          <p className="tx-status">Invalid merchant address.</p>
        ) : !router ? (
          <p className="tx-status">Awaiting router deployment.</p>
        ) : !tx.account ? (
          <p className="tx-status">Connect a wallet to pay.</p>
        ) : null}
      </div>
    </main>
  );
}
