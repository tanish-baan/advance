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
    <section className="ledger">
      <h2>Vault ledger</h2>
      <p>{net.label} · tUSD8</p>
      <dl>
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
        <small>Awaiting vault deployment.</small>
      ) : isError ? (
        <small>Vault data is unavailable.</small>
      ) : null}
    </section>
  );
}
