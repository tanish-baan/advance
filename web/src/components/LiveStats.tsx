"use client";
import { useEffect, useRef, useState } from "react";
import { useReadContracts } from "wagmi";
import { zeroAddress } from "viem";
import { addressUrl, advanceVaultAbi } from "@aevum-kit/aevum";
import { useNetwork } from "@/lib/network";

/** Counts up to a tUSD8 figure once, then follows it. */
function Figure({ value }: { value?: bigint }) {
  const [shown, setShown] = useState<number | null>(null);
  const from = useRef(0);
  useEffect(() => {
    if (value === undefined) return;
    const to = Number(value) / 1e6;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(to);
    const start = performance.now(),
      a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 900),
        e = 1 - Math.pow(1 - k, 3);
      setShown(a + (to - a) * e);
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = to;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  // up to four decimals, at least two: 2.0945, 1.05, 0.00
  const text = shown === null ? "—" : shown.toFixed(4).replace(/(\.\d\d\d*?)0+$/, "$1");
  return <>{text}</>;
}

/** The deployed vault's ledger, live from the chain. */
export function LiveStats() {
  const { net } = useNetwork();
  const { data } = useReadContracts({
    contracts: [{ chainId: net.chain.id, address: net.vault ?? zeroAddress, abi: advanceVaultAbi, functionName: "stats" }],
    allowFailure: false,
    query: { enabled: !!net.vault, refetchInterval: 8000 },
  });
  if (!net.vault) return null;
  const s = data?.[0];
  const items: [string, bigint | undefined][] = [
    ["Lendable capital", s?.[0]],
    ["Advanced to date", s?.[3]],
    ["Fees earned", s?.[4]],
    ["Owed right now", s?.[1]],
  ];
  return (
    <div className="live" data-reveal>
      <p className="live__label">
        <span className="live__dot" aria-hidden="true" />
        Live from the vault on {net.chain.name}
      </p>
      <dl className="live__grid">
        {items.map(([label, v]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <Figure value={v} />
              <small>tUSD8</small>
            </dd>
          </div>
        ))}
      </dl>
      {net.hasExplorer && (
        <a className="link" href={addressUrl(net.vault)} target="_blank" rel="noreferrer">
          See the vault on the explorer
        </a>
      )}
    </div>
  );
}
