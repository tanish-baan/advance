"use client";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { useReadContracts, useSignTypedData } from "wagmi";
import {
  encodeAbiParameters,
  encodeFunctionData,
  erc20Abi,
  isAddress,
  keccak256,
  zeroAddress,
  type Address,
} from "viem";
import { authorizationWindow, checkoutTypedData, revenueRouterAbi } from "@aevum-kit/aevum";
import { z } from "zod";
import { useTx } from "@/hooks/useTx";
import { hex, post, quoteWire } from "@/lib/wire";

const items = [
  {
    sku: "espresso",
    name: "Espresso",
    note: "A double shot, pulled to order",
    price: "1.00",
    photo: "photo-m61716670",
    alt: "Two streams of espresso running into a white cup at a dark machine",
    position: "45% 60%",
  },
  {
    sku: "filter",
    name: "Filter coffee",
    note: "Poured from the morning batch",
    price: "1.50",
    photo: "photo-m61713103",
    alt: "Filter coffee dripping into a glass server on a scale",
    position: "58% 45%",
  },
  {
    sku: "beans",
    name: "Coffee beans",
    note: "A bag of this week's roast",
    price: "2.00",
    photo: "photo-m147143963",
    alt: "Freshly roasted beans pouring from the drum into the cooling tray",
    position: "40% 50%",
  },
] as const;
type Item = (typeof items)[number];
type Mode = "Gasless" | "Standard";

export default function Store({ params }: { params: Promise<{ merchant: string }> }) {
  const { merchant } = use(params);
  const tx = useTx();
  const [mode, setMode] = useState<Mode>("Gasless");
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
  const valid = isAddress(merchant);
  return (
    <main id="top" className="console">
      <div className="wrap">
        <div className="store-head">
          <header className="console__head" style={{ marginBottom: 0 }}>
            <p className="t-label muted">Merchant storefront</p>
            <h1>Coffee counter</h1>
            <p className="t-lead">
              Choose a coffee and pay in testnet tUSD8. Every sale adds to this merchant&rsquo;s credit file.
            </p>
          </header>
          <div>
            <div className="segmented" role="radiogroup" aria-label="Payment method">
              {(["Gasless", "Standard"] as const).map((option) => (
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
        <div className="menu">
          {items.map((item) => (
            <Product
              key={item.sku}
              item={item}
              mode={mode}
              merchant={valid ? merchant : undefined}
              token={data?.[0]}
            />
          ))}
        </div>
        {!valid ? (
          <p className="tx-status">Invalid merchant address.</p>
        ) : !router ? (
          <p className="tx-status">Awaiting router deployment.</p>
        ) : !tx.account ? (
          <p className="tx-status">Connect a wallet to pay.</p>
        ) : null}
        <p className="menu__credits">
          Photographs from Wikimedia Commons: espresso by Gold Coast Media Lab (CC0), filter coffee by Thomas
          Martinsen (CC0), roasting by Jameswasswa (
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license noreferrer" target="_blank">
            CC BY-SA 4.0
          </a>
          ).
        </p>
      </div>
    </main>
  );
}

/** One menu card with its own transaction, so paying for one item never locks the others. */
function Product({ item, mode, merchant, token }: { item: Item; mode: Mode; merchant?: Address; token?: Address }) {
  const tx = useTx();
  const nav = useRouter();
  const sign = useSignTypedData();
  const router = tx.net.router;

  async function buy() {
    if (!merchant || !router || !token || !tx.account) throw new Error("Connect your wallet to a configured store.");
    const chainId = tx.net.chain.id;
    if (sign.isPending) return;
    const { quote, signature } = quoteWire.parse(await post("/api/quote", { merchant, sku: item.sku, chainId }));
    if (mode === "Standard") {
      await tx.send(token, encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [router, quote.amount] }));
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
        ...checkoutTypedData(chainId, token, {
          from: tx.account,
          to: router,
          value: quote.amount,
          nonce,
          ...window,
        }),
      });
      tx.progress("Sending your payment", "The relayer submits it on Aevum.");
      const { hash } = z.object({ hash: hex }).parse(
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
    <article className="item" aria-busy={tx.pending}>
      <div className="item__photo">
        {/* eslint-disable-next-line @next/next/no-img-element -- static srcset from public/photos */}
        <img
          src={`/photos/${item.photo}.jpg`}
          srcSet={`/photos/${item.photo}-500.jpg 500w, /photos/${item.photo}-960.jpg 960w, /photos/${item.photo}.jpg 1280w`}
          sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 420px"
          width={1280}
          height={853}
          alt={item.alt}
          loading="lazy"
          decoding="async"
          style={{ objectPosition: item.position }}
        />
        <span className="item__tag">{mode === "Gasless" ? "Gasless" : "Standard"}</span>
      </div>
      <div className="item__body">
        <div className="item__text">
          <h2>{item.name}</h2>
          <p>{item.note}</p>
        </div>
        <p className="item__price">
          {item.price}
          <small>tUSD8</small>
        </p>
      </div>
      <button
        className="btn btn--primary item__pay"
        disabled={!tx.account || !router || !token || !merchant || tx.pending}
        onClick={() => tx.run(buy, { loading: `Ordering ${item.name.toLowerCase()}` })}
      >
        {tx.pending ? (
          <>
            <span className="item__spin" aria-hidden="true" />
            Paying {item.price} tUSD8
          </>
        ) : (
          <>Pay {item.price} tUSD8</>
        )}
      </button>
    </article>
  );
}
