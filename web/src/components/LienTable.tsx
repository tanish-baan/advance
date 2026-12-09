"use client";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { money } from "@advance/core";
import { txUrl } from "@aevum-kit/aevum";
import { useNetwork } from "@/lib/network";
const rows = z.array(
  z.object({
    merchant: z.string(),
    nonce: z.string(),
    principal: z.string(),
    fee: z.string(),
    status: z.enum(["Active", "Defaulted", "Repaid"]),
    hash: z.string(),
  }),
);
export function LienTable() {
  const { net } = useNetwork();
  const query = useQuery({
    queryKey: ["liens", net.chain.id, net.vault],
    enabled: !!net.vault,
    refetchInterval: 5000,
    queryFn: async () => {
      const r = await fetch("/api/liens?chainId=" + net.chain.id);
      if (!r.ok) throw Error("Could not load advances.");
      return rows.parse(await r.json());
    },
  });
  if (!net.vault) return null;
  return (
    <section className="ledger">
      <h2>Merchant advances</h2>
      {query.data?.length ? (
        <table>
          <thead>
            <tr>
              <th>Merchant</th>
              <th>Principal</th>
              <th>Fee</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {query.data.map((l) => (
              <tr key={l.nonce}>
                <td>
                  <code title={l.merchant}>{l.merchant.slice(0, 8)}…</code>
                </td>
                <td>{money(BigInt(l.principal))}</td>
                <td>{money(BigInt(l.fee))}</td>
                <td>{net.hasExplorer ? <a href={txUrl(l.hash)}>{l.status} ↗</a> : l.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>
          {query.isLoading
            ? "Loading advances…"
            : query.isError
              ? "Advance history is unavailable."
              : "No advances have been accepted."}
        </p>
      )}
    </section>
  );
}
