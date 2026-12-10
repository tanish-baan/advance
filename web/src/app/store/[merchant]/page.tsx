"use client";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useReadContracts, useSignTypedData } from "wagmi";
import {
  encodeAbiParameters,
  encodeFunctionData,
  erc20Abi,
  isAddress,
  keccak256,
  parseUnits,
  zeroAddress,
  type Address,
} from "viem";
import { advanceVaultAbi, authorizationWindow, checkoutTypedData, revenueRouterAbi, txUrl } from "@aevum-kit/aevum";
import { money } from "@advance/core";
import { z } from "zod";
import { useTx } from "@/hooks/useTx";
import { LiveGlass } from "@/components/LiveGlass";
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
    photo: "photo-m61712989",
    alt: "Roasted beans turning in a roaster's cooling tray under the stirring arm",
    position: "30% 50%",
  },
] as const;
type Item = (typeof items)[number];
type Mode = "Gasless" | "Standard";
/** What the vault takes from one sale right now: the open lien's split, capped at what is still owed. */
type Split = { bps: number; owed: bigint } | null;

const short = (a: string) => a.slice(0, 6) + "…" + a.slice(-4);
const nameOf = (amount: bigint) => items.find((i) => parseUnits(i.price, 6) === amount)?.name ?? "Sale";
/** tUSD8 with at least two decimals: 1.00, 0.15, 0.0945. */
const tusd = (units: bigint) => {
  const [whole, frac = ""] = money(units).split(".");
  return whole + "." + frac.padEnd(2, "0");
};

export default function Store({ params }: { params: Promise<{ merchant: string }> }) {
  const { merchant } = use(params);
  const tx = useTx();
  const [mode, setMode] = useState<Mode>("Gasless");
  const valid = isAddress(merchant);
  const { router, vault, chain } = tx.net;
  const { data } = useReadContracts({
    contracts: [
      { chainId: chain.id, address: router ?? zeroAddress, abi: revenueRouterAbi, functionName: "token" },
      {
        chainId: chain.id,
        address: vault ?? zeroAddress,
        abi: advanceVaultAbi,
        functionName: "lienOf",
        args: [valid ? merchant : zeroAddress],
      },
    ],
    allowFailure: false,
    query: { enabled: !!router && !!vault && valid, refetchInterval: 5000 },
  });
  const lien = data?.[1];
  const split: Split = lien && lien[6] === 1 ? { bps: lien[5], owed: lien[0] + lien[1] - lien[2] } : null;

  return (
    <main id="top" className="console">
      <div className="wrap">
        <div className="store-head">
          <header className="console__head" style={{ marginBottom: 0 }}>
            <p className="t-label muted">Merchant storefront · {valid ? short(merchant) : "unknown"}</p>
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
        <div
          className="store-glass"
          data-live-fx="fluted-glass"
          data-fx-params='{"ribWidth":30,"speed":0.08,"distortion":0.6,"highlight":0.22}'
          data-fx-seed="31"
        >
          <ul className="tickets">
            {items.map((item, i) => (
              <Ticket
                key={item.sku}
                n={i + 1}
                item={item}
                mode={mode}
                split={split}
                merchant={valid ? merchant : undefined}
                token={data?.[0]}
              />
            ))}
          </ul>
        </div>
        {!valid ? (
          <p className="tx-status">Invalid merchant address.</p>
        ) : !router ? (
          <p className="tx-status">Awaiting router deployment.</p>
        ) : !tx.account ? (
          <p className="tx-status">Connect a wallet to pay and to see your orders.</p>
        ) : (
          <Orders payer={tx.account} chainId={chain.id} here={merchant} />
        )}
      </div>
      <LiveGlass />
    </main>
  );
}

/** One receipt-style ticket with its own transaction, so paying for one item never locks the others. */
function Ticket({
  n,
  item,
  mode,
  split,
  merchant,
  token,
}: {
  n: number;
  item: Item;
  mode: Mode;
  split: Split;
  merchant?: Address;
  token?: Address;
}) {
  const tx = useTx();
  const nav = useRouter();
  const sign = useSignTypedData();
  const router = tx.net.router;
  const amount = parseUnits(item.price, 6);
  const share = split ? (amount * BigInt(split.bps)) / 10_000n : 0n;
  const toLender = split && share > split.owed ? split.owed : share;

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
    <li className="ticket" aria-busy={tx.pending}>
      <span className="ticket__slot" aria-hidden="true" />
      <div className="ticket__paper">
        <div className="ticket__photo">
          {/* eslint-disable-next-line @next/next/no-img-element -- static srcset from public/photos */}
          <img
            src={`/photos/${item.photo}.jpg`}
            srcSet={`/photos/${item.photo}-500.jpg 500w, /photos/${item.photo}-960.jpg 960w, /photos/${item.photo}.jpg 1280w`}
            sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 400px"
            width={1280}
            height={853}
            alt={item.alt}
            loading="lazy"
            decoding="async"
            style={{ objectPosition: item.position }}
          />
          <span className="ticket__tag">{mode}</span>
        </div>
        <p className="ticket__head">
          <span className="ticket__name">{item.name}</span>
          <span className="ticket__no">#{String(n).padStart(2, "0")}</span>
        </p>
        <p className="ticket__note">{item.note}</p>
        <p className="ticket__line">
          <span>Price</span>
          <b>{item.price} tUSD8</b>
        </p>
        <dl className="ticket__split">
          <div>
            <dt>To merchant</dt>
            <dd>{tusd(amount - toLender)}</dd>
          </div>
          <div className="is-lender">
            <dt>To lender</dt>
            <dd>{tusd(toLender)}</dd>
          </div>
        </dl>
        <div className="ticket__foot">
          <span className={"ticket__stamp" + (split ? " is-split" : "")}>
            {split ? `Repaying · ${split.bps / 100}%` : "No advance"}
          </span>
          <button
            className="btn btn--primary ticket__pay"
            disabled={!tx.account || !router || !token || !merchant || tx.pending}
            onClick={() => tx.run(buy, { loading: `Ordering ${item.name.toLowerCase()}` })}
          >
            {tx.pending ? (
              <>
                <span className="ticket__spin" aria-hidden="true" />
                Paying
              </>
            ) : (
              <>
                Pay {item.price}
                <svg viewBox="0 0 12 12" aria-hidden="true">
                  <path
                    d="M4.5 3l3 3-3 3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </>
            )}
          </button>
        </div>
      </div>
    </li>
  );
}

const orderWire = z.array(
  z.object({
    merchant: z.string(),
    orderId: z.string(),
    amount: z.coerce.bigint(),
    toLender: z.coerce.bigint(),
    hash: hex,
    timestamp: z.coerce.number(),
  }),
);

/** The connected wallet's purchases from every Advance store, newest first. */
function Orders({ payer, chainId, here }: { payer: Address; chainId: number; here: string }) {
  const query = useQuery({
    queryKey: ["orders", chainId, payer],
    queryFn: async () => {
      const r = await fetch(`/api/orders?payer=${payer}&chainId=${chainId}`);
      if (!r.ok) throw new Error("orders");
      return orderWire.parse(await r.json());
    },
    refetchInterval: 15_000,
  });
  const rows = query.data ?? [];
  const today = new Date().toDateString();
  return (
    <section className="orders" aria-labelledby="orders-h">
      <div className="orders__head">
        <h2 id="orders-h">Your orders</h2>
        <p>Paid from {short(payer)} on Aevum, newest first</p>
      </div>
      {query.isPending ? (
        <p className="orders__empty">Reading your orders from the chain…</p>
      ) : query.isError ? (
        <p className="orders__empty">Your orders are unavailable right now.</p>
      ) : rows.length === 0 ? (
        <p className="orders__empty">No orders from this wallet yet. Your first coffee will show here.</p>
      ) : (
        <ol className="orders__list">
          {rows.map((o) => {
            const when = new Date(o.timestamp * 1000);
            return (
              <li key={o.orderId} className="order">
                <span className="order__chip" aria-hidden="true">
                  {o.orderId.slice(2, 4)}
                </span>
                <span className="order__what">
                  <b>{nameOf(o.amount)}</b>
                  <span>
                    {o.merchant.toLowerCase() === here.toLowerCase() ? "This store" : short(o.merchant)} ·{" "}
                    {o.toLender > 0n ? `${tusd(o.toLender)} to the lender` : "all to the merchant"}
                  </span>
                </span>
                <time className="order__time" dateTime={when.toISOString()}>
                  {when.toDateString() === today
                    ? when.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                    : when.toLocaleDateString([], { day: "numeric", month: "short" })}
                </time>
                <span className="order__amt">
                  {tusd(o.amount)}
                  <small>tUSD8</small>
                </span>
                <span className="order__links">
                  <a href={`/receipts/${o.merchant}/${o.orderId}?chainId=${chainId}`}>Receipt</a>
                  <a href={txUrl(o.hash)} target="_blank" rel="noreferrer">
                    Explorer
                  </a>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
