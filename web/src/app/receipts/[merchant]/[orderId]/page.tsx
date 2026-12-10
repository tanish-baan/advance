import { getAbiItem, isAddress, isHex, createPublicClient, http, zeroAddress } from "viem";
import { addressUrl, txUrl, getLogsChunked, revenueRouterAbi } from "@aevum-kit/aevum";
import { money } from "@advance/core";
import { defaultNetwork, networkByChainId } from "@/lib/env";
import { notFound } from "next/navigation";
export default async function Receipt({
  params,
  searchParams,
}: {
  params: Promise<{ merchant: string; orderId: string }>;
  searchParams: Promise<{ chainId?: string }>;
}) {
  const { merchant, orderId } = await params,
    { chainId } = await searchParams,
    net = chainId ? networkByChainId(Number(chainId)) : defaultNetwork;
  if (!net?.router || !isAddress(merchant) || !isHex(orderId) || orderId.length !== 66) notFound();
  const client = createPublicClient({ chain: net.chain, transport: http() });
  const [payer, time, amount, split] = await client.readContract({
    address: net.router,
    abi: revenueRouterAbi,
    functionName: "paymentOf",
    args: [merchant, orderId],
  });
  if (payer === zeroAddress) notFound();
  const events =
    net.hasExplorer && net.deployBlock !== undefined
      ? await getLogsChunked(client, {
          address: net.router,
          event: getAbiItem({ abi: revenueRouterAbi, name: "Paid" }),
          args: { merchant, orderId },
          fromBlock: net.deployBlock,
        })
      : [];
  const hash = events[0]?.transactionHash;
  return (
    <main id="top" className="console">
      <div className="wrap">
        <div className="receipt">
          <header className="console__head">
            <p className="t-label muted">{net.label} · Receipt</p>
            <h1>{money(amount)} tUSD8 paid</h1>
            <p className="t-lead">{new Date(Number(time) * 1000).toISOString()}</p>
          </header>
          <section className="card m-nolift" aria-labelledby="split-h">
            <h2 id="split-h">How this payment was split</h2>
            <dl className="kv">
              <div>
                <dt>Merchant received</dt>
                <dd>
                  {money(amount - split)}
                  <small>tUSD8</small>
                </dd>
              </div>
              <div>
                <dt>Lender received</dt>
                <dd>
                  {money(split)}
                  <small>tUSD8</small>
                </dd>
              </div>
              <div>
                <dt>Paid by</dt>
                <dd className="mono">{payer}</dd>
              </div>
              <div>
                <dt>Order</dt>
                <dd className="mono">{orderId}</dd>
              </div>
            </dl>
            <div className="btn-row">
              {hash && (
                <a className="link" href={txUrl(hash)}>
                  View payment transaction
                </a>
              )}
              {net.hasExplorer && (
                <a className="link" href={addressUrl(net.router)}>
                  View router on the explorer
                </a>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
