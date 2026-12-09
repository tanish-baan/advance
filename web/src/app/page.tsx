import Link from "next/link";
import { VaultStats } from "@/components/VaultStats";
export default function Home() {
  return (
    <main className="shell">
      <section className="hero">
        <div>
          <p className="eyebrow">Revenue-based financing · QDay Aevum</p>
          <h1>
            Working capital,
            <br />
            <em>from your sales.</em>
          </h1>
          <p className="lede">
            Turn stablecoin sales into a tUSD8 advance. Repay a fixed share at checkout until the principal
            and fee are covered.
          </p>
          <div className="actions">
            <Link className="action" href="/merchant">
              Open merchant account ↗
            </Link>
            {process.env.NEXT_PUBLIC_DEMO_MERCHANT && (
              <Link href={"/store/" + process.env.NEXT_PUBLIC_DEMO_MERCHANT}>Visit demo store</Link>
            )}
          </div>
        </div>
        <VaultStats />
      </section>
      <section className="steps">
        {[
          ["Build a credit file", "Checkout records sales volume, activity and distinct payers."],
          ["Review your offer", "See the principal, fixed fee and repayment share before signing."],
          ["Repay from sales", "The checkout routes each split and stops at the exact amount owed."],
        ].map(([title, body]) => (
          <article key={title}>
            <h2>{title}</h2>
            <p>{body}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
