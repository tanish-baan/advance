"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { z } from "zod";
import { money } from "@advance/core";
import { addressUrl } from "@aevum-kit/aevum";
import { useNetwork } from "@/lib/network";

const units = z
  .string()
  .regex(/^\d+$/)
  .transform((v) => BigInt(v));
const rows = z.array(
  z.object({
    merchant: z.string(),
    volume: units,
    payments: units,
    payers: units,
    quoteMax: units,
    status: z.enum(["None", "Active", "Repaid", "Defaulted"]),
    owed: units,
    repaid: units,
  }),
);

/** Every registered merchant with its live credit file and advance, read from the router and the vault. */
export function MerchantDirectory({ you }: { you?: string }) {
  const { net } = useNetwork();
  const query = useQuery({
    queryKey: ["merchants", net.chain.id, net.router],
    enabled: !!net.router,
    refetchInterval: 10000,
    queryFn: async () => {
      const r = await fetch("/api/merchants?chainId=" + net.chain.id);
      if (!r.ok) throw Error("Could not load merchants.");
      return rows.parse(await r.json());
    },
  });
  if (!net.router) return null;
  return (
    <section className="card m-nolift directory" aria-labelledby="directory-h" data-reveal>
      <div className="directory__head">
        <h2 id="directory-h">All merchants</h2>
        <p className="t-small">Credit files and advances, read from the router and vault every 10 seconds.</p>
      </div>
      {query.data?.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Merchant</th>
                <th>Sales, 6 h</th>
                <th>Payments</th>
                <th>Payers</th>
                <th>Can borrow</th>
                <th>Advance</th>
                <th>
                  <span className="sr-only">Storefront</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {query.data.map((m) => {
                const mine = you && m.merchant.toLowerCase() === you.toLowerCase();
                const pct = m.owed ? Number((m.repaid * 100n) / m.owed) : 0;
                return (
                  <tr key={m.merchant} className={mine ? "is-you" : undefined}>
                    <td>
                      {net.hasExplorer ? (
                        <a className="mono" href={addressUrl(m.merchant)} target="_blank" rel="noreferrer" title={m.merchant}>
                          {m.merchant.slice(0, 6)}…{m.merchant.slice(-4)}
                        </a>
                      ) : (
                        <code className="mono">{m.merchant.slice(0, 10)}…</code>
                      )}
                      {mine && <span className="chip chip--you">You</span>}
                    </td>
                    <td>{money(m.volume)}</td>
                    <td>{String(m.payments)}</td>
                    <td>{String(m.payers)}</td>
                    <td>{money(m.quoteMax)}</td>
                    <td>
                      {m.status === "None" ? (
                        <span className="muted">None yet</span>
                      ) : (
                        <span className="dir-status">
                          <span className={"chip chip--" + m.status.toLowerCase()}>{m.status}</span>
                          <span className="dir-meter" aria-label={`${pct}% repaid`}>
                            <i style={{ width: pct + "%" }} />
                          </span>
                        </span>
                      )}
                    </td>
                    <td>
                      <Link className="link" href={"/store/" + m.merchant}>
                        Store
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="t-small">
          {query.isLoading ? "Loading merchants…" : query.isError ? "The merchant list is unavailable." : "No merchant has registered yet."}
        </p>
      )}
    </section>
  );
}
