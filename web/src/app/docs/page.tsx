const sections = [
  {
    id: "checkout",
    title: "Checkout",
    text: "Register a payout wallet and quote signer. Each order has a signed price and expiry. Buyers can approve tUSD8 directly or sign a gasless authorization.",
  },
  {
    id: "underwriting",
    title: "Underwriting",
    text: "The deterministic model checks recent sales, payer concentration and defaults. An optional free model can explain or adjust an eligible offer within policy.",
  },
  {
    id: "collection",
    title: "Collection",
    text: "Only the merchant can accept. Each checkout sends the agreed share to the vault. Collection ends when principal and fee are fully repaid. Merchants may repay early.",
  },
  {
    id: "default",
    title: "Default and recovery",
    text: "Anyone can mark an overdue advance in default. Checkout continues collecting. A prior default prevents new advances.",
  },
  {
    id: "testnet",
    title: "Testnet assumptions",
    text: "The demo uses a single lender, a six-hour sales window and test funds. Merchants can sell outside the router, and distinct wallets may belong to one person.",
  },
];

export default function Docs() {
  return (
    <main id="top" className="console">
      <div className="wrap">
        <header className="console__head">
          <p className="t-label muted">Docs</p>
          <h1>How Advance works</h1>
          <p className="t-lead">From a signed checkout price to the last repayment, in five parts.</p>
        </header>
        <div className="grid docs">
          <nav className="docs__toc span-3" aria-label="On this page">
            {sections.map((s) => (
              <a key={s.id} href={"#" + s.id}>
                {s.title}
              </a>
            ))}
          </nav>
          <div className="docs__body span-8 start-5">
            {sections.map((s) => (
              <section key={s.id} id={s.id} aria-labelledby={s.id + "-h"}>
                <h2 id={s.id + "-h"}>{s.title}</h2>
                <p>{s.text}</p>
              </section>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
