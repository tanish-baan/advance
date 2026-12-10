"use client";
import { useReadContracts } from "wagmi";
import { zeroAddress } from "viem";
import { advanceVaultAbi } from "@aevum-kit/aevum";
import { money } from "@advance/core";
import { useNetwork } from "@/lib/network";
export function VaultStats() {
  const { net } = useNetwork();
  const { data, isError } = useReadContracts({
    contracts: [
      {
        chainId: net.chain.id,
        address: net.vault ?? zeroAddress,
        abi: advanceVaultAbi,
        functionName: "stats",
      },
    ],
    allowFailure: false,
    query: { enabled: !!net.vault, refetchInterval: 5000 },
  });
  return (
    <section className="card m-nolift" aria-labelledby="vault-h">
      <h2 id="vault-h">Vault ledger</h2>
      <p className="t-small">{net.label} · tUSD8, read every 5 seconds</p>
      <dl className="kv kv--3">
        {[
          "Available capital",
          "Active principal",
          "Defaulted principal",
          "Total advanced",
          "Fees earned",
        ].map((label, i) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{data ? money(data[0][i]) : "—"}</dd>
          </div>
        ))}
      </dl>
      {!net.vault ? (
        <p className="t-small">Awaiting vault deployment.</p>
      ) : isError ? (
        <p className="t-small">Vault data is unavailable.</p>
      ) : null}
    </section>
  );
}
