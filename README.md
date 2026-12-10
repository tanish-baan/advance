# Advance

Advance gives stablecoin merchants working capital against their checkout revenue on QDay Aevum. A merchant reviews a signed offer, accepts it on-chain and receives tUSD8. Subsequent sales repay a fixed share until principal and fee are covered.

![Advance landing page: stablecoin merchant cash advances, with the merchant console underwriting an offer](docs/screenshots/overview.png)

**Live on QDay Aevum testnet (chain 44005).** App: **https://advance-delta.vercel.app** · Vault [`0x31726C32…D79f`](https://explorer-test.qday.info/address/0x31726C32c2Ae844655ed5aB30412b7E53077D79f) · Router [`0xBECd7630…5ba3`](https://explorer-test.qday.info/address/0xBECd763058C88361F11de62bcBaBbAF28D335ba3) · Token tUSD8 `0x456569838f1d43009A91ebA4263147Afd7233483`. Both contracts are **source-verified** on the explorer. Addresses, deployment block, policy and commit: [deployments/aevum.json](deployments/aevum.json).

[Watch the narrated fork walkthrough (3 min 16 sec)](docs/advance-fork-demo.mp4) · [View the split receipt](docs/screenshots/receipt.png)

| Storefront | Merchant offer |
| --- | --- |
| ![Coffee counter storefront: three receipt tickets with photos, the live merchant and lender split, and gasless pay buttons](docs/screenshots/storefront.png) | ![Merchant account: the sales credit file beside an AI-priced 0.6125 tUSD8 offer, capped on-chain at 0.875](docs/screenshots/merchant-offer.png) |
| **Split receipt** | **Lender account** |
| ![Receipt for a 1 tUSD8 sale: 0.85 to the merchant, 0.15 to the lender](docs/screenshots/receipt.png) | ![Lender account: vault ledger and the lending policy the contract enforces](docs/screenshots/lender.png) |

### One advance, start to finish, on public testnet

| Step | What happened | Transaction |
| --- | --- | --- |
| Deploy | Vault and router deployed, bound, policy and underwriter set | [vault](https://explorer-test.qday.info/tx/0x8bd5b3414e612856c8185dfd21daba24c6cc6e3a95807193c145ca9dccd7c2cf) · [router](https://explorer-test.qday.info/tx/0x5642f3623177022d1dccd5eb6b70a06a827ab35c8d48995a0b227d514a31f430) |
| Fund | Owner funds the vault with 2 tUSD8 | [fund](https://explorer-test.qday.info/tx/0xc317e7bd048a8caa74835fc432eb48b79c41e7a2199810d7dc06251019d2426a) |
| Register | Merchant registers its payout and the hosted quote signer | [register](https://explorer-test.qday.info/tx/0x27c80aef7d170348d8a6851245b257830d64392867c0817477904603ba9e15ea) |
| Credit file | Twelve gasless 0.25 tUSD8 sales from four payers, relayed | [first sale](https://explorer-test.qday.info/tx/0xf7a9ca781e83cdc54f4e6e881c7315ef990d37e909cf11e26c0e6bbf8e17540d) · [last sale](https://explorer-test.qday.info/tx/0x3af605e238fb26ff9f6e24ccc34f6cb94803b18bcd82e182ec5771d24871ac73) |
| Red team | A 15 tUSD8 offer signed with the real underwriter key is simulated and rejected with `ExceedsVolumeCap` (cap 1.5) | simulation, no transaction |
| Accept | Merchant accepts 1.05 tUSD8 at a 0.0945 fee, 15% split | [accept](https://explorer-test.qday.info/tx/0x1bb088138ffeb29a863065b87f3755864305c76933722ae8ab9ada27ed5fa875) |
| Split sale | A 1.00 tUSD8 espresso pays 0.85 to the merchant and 0.15 to the vault | [split](https://explorer-test.qday.info/tx/0xc64f30a0c52146a96dfd31c08d7927688fda4bcc7be18ae0dace9a70653ce89b) |
| Early payoff | Merchant repays the remaining 0.9945; the advance is Repaid | [approve](https://explorer-test.qday.info/tx/0x69d5214908e58c64b09145b7d7fb3185a91c071e6a0f29995bc97c52d7e5ccfb) · [repay](https://explorer-test.qday.info/tx/0x2d139a5d8e478711411b638f277556d6bdae29de6322bcf558f3b241d1bc0f4e) |
| Next sale | The same espresso now pays 1.00 to the merchant and 0.00 to the vault | [sale](https://explorer-test.qday.info/tx/0x2aeb94bb1edb0bdf10b644a93ca5db994670ccae0441cae5abe339a6c0983858) |

The hosted demo underwrites only its demo merchant (`UNDERWRITE_ALLOWLIST`), and its relayer pays gas only for the app's own catalog orders, so the public vault cannot be drained by wash-traded merchants or the relayer by outside quotes. The demo sales window is six hours: offers need recent sales.

## Run the demo

Use Node 22.13 or later, Corepack, pnpm 10.8.1 and Foundry with Solidity 0.8.24. From the repository root:

```sh
corepack pnpm install --frozen-lockfile
git submodule update --init --recursive
make build
make fork
```

Leave the fork running. In a second terminal, run:

```sh
pnpm --filter examples exec tsx src/e2e-fork.ts --serve
```

The runner verifies chain ID 440050, deploys a fresh router and vault, funds the vault with 6 test tUSD8 and seeds 12 sales from four local payers. It starts the app on loopback port 3045, requests a signed offer through the API, accepts it, relays a gasless payment, pays off the balance and verifies the next sale goes entirely to the merchant. It prints the receipt URL. Omit `--serve` to exit after verification. Only use the runner on an isolated development fork.

The landing page links to the seeded store. Use the merchant wallet printed by the runner to view its credit file and request another offer. The lender page shows liquidity, principal, fees and individual advances. See [the demo walkthrough](docs/DEMO.md).

## Payment and lending flow

```mermaid
sequenceDiagram
    participant B as Buyer
    participant R as RevenueRouter
    participant M as Merchant
    participant U as Underwriter
    participant V as AdvanceVault
    B->>R: Pay a merchant-signed quote
    R->>M: Transfer sale proceeds
    M->>U: Request an offer
    U->>R: Read sales and payer history
    U->>V: Read policy and available capital
    U-->>M: Signed principal, fee, split and term
    M->>V: Accept offer
    V->>M: Transfer principal to registered payout
    B->>R: Pay next order
    R->>V: Pay the lesser of the split and balance due
    R->>M: Pay remaining sale proceeds
```

## Authority and limits

| Role | Authority |
| --- | --- |
| Owner / lender | Funds the vault, withdraws idle capital, sets policy, rotates the underwriter and pauses new advances. Keep the owner keystore offline. |
| Underwriter | Signs expiring offers and cancels nonces. The vault independently checks merchant identity, volume, principal, fees, split, term, defaults and liquidity. |
| Hosted quote signer | Signs catalog prices for merchants that registered its address. |
| Relayer | Spends gas to submit buyer-authorized payments to the configured router. |
| Merchant | Controls registration and accepts offers. Its payout address is locked throughout an open lien. |

Underwriting starts with a deterministic score. Optional OpenRouter free models can provide a rationale, flag risks and adjust an eligible proposal within 20% of its terms. A server clamp and contract policy independently limit the result. An unavailable model falls back to deterministic pricing. The cap demonstration simulates a signed oversized offer and returns the decoded rejection. [Architecture](docs/ARCHITECTURE.md) · [Threat model](docs/THREAT_MODEL.md)

## Test and deploy

```sh
make check                 # build, opcode scan, unit/fuzz/invariant/fork tests, TS checks
make fork-e2e              # in another terminal with make fork running
pnpm --filter web build
```

The verified suite contains 28 local Foundry tests, four tests against the Aevum fork and 12 TypeScript tests. The invariant suite exercises 256 sequences of 64 calls. Fixed Solidity and TypeScript vectors check both EIP-712 digests. The fork test uses the real tUSD8 authorization domain. Regenerate ABIs after contract edits with `make build && node tools/gen-abis.mjs`.

For an Aevum deployment, fund the owner with test gas, set `UNDERWRITER_ADDRESS` and run `make deploy-advance-aevum ACCOUNT=<cast-keystore-name>`. The Make target broadcasts legacy transactions and builds `deployments/aevum.json` from confirmed receipts, the policy and the local Git revision. Configure the web application from that manifest. Fund the vault, register the merchant and seed sales before requesting the first offer. [Deployment and demo operations](docs/DEMO.md)

## Configuration

Copy [web/.env.example](web/.env.example) to `web/.env.local`. Restart the app after changes and rebuild after changing public values.

| Setting | Purpose |
| --- | --- |
| `NEXT_PUBLIC_NETWORKS` | Comma-separated list of enabled networks, e.g. `fork,aevum` |
| `NEXT_PUBLIC_ROUTER_*`, `NEXT_PUBLIC_VAULT_*`, `NEXT_PUBLIC_DEPLOY_BLOCK_*` | Verified addresses and first deployment block, suffixed with `AEVUM`, `FORK` or `LOCAL` |
| `NEXT_PUBLIC_DEMO_MERCHANT`, `NEXT_PUBLIC_REPO_URL` | Optional storefront and source links |
| `RELAYER_PRIVATE_KEY`, `QUOTE_SIGNER_PRIVATE_KEY`, `UNDERWRITER_PRIVATE_KEY` | Separate server-only testnet keys |
| `TRUSTED_IP_HEADER`, `RELAYER_DAILY_TX_LIMIT` | Hosting provider's sanitized IP header and per-instance relay budget |
| `LLM_PROVIDER`, `OPENROUTER_API_KEY`, `LLM_MODELS`, `LLM_DAILY_CALL_LIMIT` | Default `none`. Optional `openrouter` accepts free models and up to 40 calls per instance per day |
| `DEMO_REDTEAM` | Set to `1` to enable the cap simulation |
| `UNDERWRITE_ALLOWLIST` | Optional comma-separated merchant addresses. When set, only these merchants receive offers, so wash-traded merchants cannot draw on a public demo vault |

## Economics and demo assumptions

The lender supplies the liquidity and earns the fixed fee as payments arrive. Defaulted principal remains at risk. Demo policy looks back 36 ten-minute buckets, advances at most 50% of volume and 5 tUSD8, requires three distinct payers, caps fees at 12%, allows a 10–30% split and limits the term to two days. Lifetime payer counts and repeat activity are imperfect indicators of independent demand. Merchants can receive payments through other channels. Caches and rate limits are per process. A pooled lender and stronger merchant identity are future work.

| Judging area | Where to verify |
| --- | --- |
| Stablecoin payments | Storefront, EIP-3009 relay and split receipt |
| Agent mechanics | Merchant offer, underlying features, mode, rationale and bounded terms |
| Security | Contract policy, oversized-offer simulation and invariant tests |
| Transparency | Lender ledger, repayment progress and signed offer fields |
| Reproducibility | Fork runner, deterministic mode and generated ABIs |

Built on the MIT-licensed QDay Aevum Starter Kit. [Attribution](NOTICE.md) · [License](LICENSE)
