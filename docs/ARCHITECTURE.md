# Architecture

RevenueRouter records each order under its merchant. A merchant signature binds the order ID, amount, expiry and merchant to the router and chain. A buyer can transfer approved tUSD8 or sign a receive authorization whose nonce binds the router, merchant and order. The transaction atomically records the payment, collects the vault share and sends the remainder to the registered payout.

A sales bucket holds volume and count. The router credits only payers distinct from the merchant and its payout at payment time. The window has at most 60 buckets. The indexer reads logs in chunks of at most 1,000 blocks and orders payout changes alongside sales. It validates the cached block hash before extending history.

The underwriter reads a consistent block for policy, eligibility, buckets and history. Its concentration and recency checks can decline a merchant even when the chain permits a positive principal. Bands A, B and C use 100%, 70% and 40% of available principal. Prices, split rates and estimated payoff times are bounded by policy. All token calculations use six-decimal base units. The optional model receives public metrics and the supplied description. Invalid output, timeouts and quota failures use deterministic pricing.

AdvanceVault maintains its own idle liquidity. An accepted offer creates one lien and transfers principal. Cumulative principal repaid equals the floor of total repaid times original principal divided by total debt. Fee income is the remainder. A default reclassifies unpaid principal. Later collections reduce the defaulted balance. The final installment clears the debt exactly.

The web application reads live state through viem and wagmi. The merchant's wallet signs acceptance and token approvals. Quote, relay and underwriting secrets stay in Node route handlers. A signature for one chain or deployment cannot be used on another.

## Observed block timing

On 10 December 2026, Aevum blocks 5,342,758 to 5,342,858 spanned 164 seconds, averaging 1.64 seconds per block. Sales windows and offer expiry use timestamps, so varying block times do not change the configured duration.
