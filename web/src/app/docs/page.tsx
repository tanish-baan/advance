export default function Docs() {
  return (
    <main className="shell">
      <h1>How Advance works</h1>
      {[
        [
          "Checkout",
          "Register a payout wallet and quote signer. Each order has a signed price and expiry. Buyers can approve tUSD8 directly or sign a gasless authorization.",
        ],
        [
          "Underwriting",
          "The deterministic model checks recent sales, payer concentration and defaults. An optional free model can explain or adjust an eligible offer within policy.",
        ],
        [
          "Collection",
          "Only the merchant can accept. Each checkout sends the agreed share to the vault. Collection ends when principal and fee are fully repaid. Merchants may repay early.",
        ],
        [
          "Default and recovery",
          "Anyone can mark an overdue advance in default. Checkout continues collecting. A prior default prevents new advances.",
        ],
        [
          "Testnet assumptions",
          "The demo uses a single lender, a six-hour sales window and test funds. Merchants can sell outside the router, and distinct wallets may belong to one person.",
        ],
      ].map(([title, text]) => (
        <section key={title}>
          <h2>{title}</h2>
          <p className="lede">{text}</p>
        </section>
      ))}
    </main>
  );
}
