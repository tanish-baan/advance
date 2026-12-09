# Threat model

| Condition | Enforced behavior and residual risk |
| --- | --- |
| Compromised underwriter | A signature alone cannot transfer funds. The merchant must accept, and policy is checked against current sales and liquidity. A compromised signer can still offer unfavorable or selectively favorable terms within policy. The owner can rotate it or pause acceptance. |
| Fabricated sales | Self-payments from the merchant and its payout are excluded. Concentration and recent activity affect underwriting. Distinct wallets can still be controlled by one operator, and a merchant can recycle capital. |
| Bypassed checkout | The registered payout is locked while a lien remains open. A merchant can direct buyers to a different checkout or register another identity. These advances have credit risk. |
| Untrusted description | The optional model receives the description as data. The server validates its response, applies relative limits and respects the deterministic decline. The chain checks the final offer independently. |
| Relayer abuse | The relayer checks the merchant signature, authorization window and unused order, reserves an in-flight slot, simulates the transaction and limits submissions. Reservations and quotas are instance-local. Configure a proxy-sanitized IP header. |
| Frozen token account | A transfer rejected by tUSD8 rolls back the entire payment or advance. Payout restrictions can interrupt collection during an active lien. |
| Pause | Pause stops new acceptance. Repayments, split collection and default recovery remain available. |
| Stale offer or replay | Chain and vault domains, expiry and one-use nonces bind offers. Policy, liquidity, signer and lien status are checked again when accepted. |
| Owner compromise | The owner controls idle capital, the configured policy and signer rotation. This deployment uses a single lender. |
| Direct token transfers | Unsolicited transfers to the vault do not increase tracked liquidity or grant a lender claim. |

The contracts assume standard six-decimal tUSD8 transfer semantics. This demo has no liquidation, identity registry, collateral, withdrawal queue or guarantee of repayment.
