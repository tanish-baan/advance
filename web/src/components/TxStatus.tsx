import { txUrl } from "@aevum-kit/aevum";
import type { useTx } from "@/hooks/useTx";
export function TxStatus({ tx }: { tx: ReturnType<typeof useTx> }) {
  return (
    <p className="tx-status" role="status" aria-live="polite">
      {tx.message}{" "}
      {tx.hash &&
        (tx.net.hasExplorer ? (
          <a href={txUrl(tx.hash)} target="_blank" rel="noreferrer">
            View transaction ↗
          </a>
        ) : (
          <code>{tx.hash.slice(0, 12)}…</code>
        ))}
    </p>
  );
}
