# Demonstrate Advance

The [demo video](advance-demo.mp4) runs every flow live on QDay Aevum testnet: the credit file, a prompt-injection attempt, an AI-priced offer, acceptance, a gasless sale split between merchant and lender, the receipt and the buyer's orders, early repayment, the underwriter cap test and the lender view. It is narrated.

## Local fork

1. Start the fork and run the end-to-end command in the README with `--serve`. Open the loopback address printed by the runner.
2. Open the storefront. Pay for a coffee gaslessly. The receipt displays gross paid, lender share and merchant proceeds.
3. Open the merchant account for the seeded merchant. Review its sales buckets and distinct payers. Request an advance and check its principal, fee, term, rationale and displayed underwriting mode.
4. With an eligible merchant and no open advance, run **Simulate a compromised underwriter**. The server simulates acceptance against the vault. A successful demonstration displays `ExceedsVolumeCap`.
5. Accept a fresh offer with the merchant wallet. Switch to a buyer wallet and pay for another coffee. Read both amounts on the receipt. The split percentage follows the signed offer.
6. Switch back to the merchant, review repayment progress and repay early. Pay once more as a buyer. The entire payment now reaches the merchant. The lender page shows the earned fee and repaid status.

## Testnet operations

Use Aevum chain 44005 and its test faucets. The owner needs tQDAY for gas and tUSD8 for vault funding. The relayer and merchant need gas. Four demo payers need at least 0.75 tUSD8 each for the seed script. Keep the owner in a local keystore.

If the owner keystore is outside the default Foundry directory, pass its path as `OWNER_KEYSTORE` to `make deploy-advance-aevum`. An optional `OWNER_PASSWORD_FILE` keeps the password out of command arguments.

After deploying and configuring the web environment, connect the owner on the lender page and fund the vault. Connect the merchant on the merchant page and register its payout and the hosted quote signer. Alternatively, fund from the command line using `VAULT_ADDRESS`, `OWNER_KEYSTORE` and `FUND_AMOUNT` with `pnpm --filter examples exec tsx src/fund-vault.ts`. The script verifies the owner, balance and allowance before funding.

To seed the credit file, provide `MERCHANT_ADDRESS`, `ROUTER_ADDRESS`, `QUOTE_SIGNER_PRIVATE_KEY`, `RELAYER_PRIVATE_KEY` and four comma-separated `PAYER_PRIVATE_KEYS` to the local seed process:

```sh
cd examples && pnpm exec tsx --env-file=.env src/seed-sales.ts
```

The public RPC can stall. If a run stops partway, check the payers' tUSD8 balances to see which sales landed, then resume with `SEED_FROM=<next sale, 0-based>`; the payer rotation is kept. To buy through a running app the way the storefront does (signed quote, buyer signature, relayed payment), set `APP_URL`, `MERCHANT_ADDRESS`, `ROUTER_ADDRESS` and `BUYER_PRIVATE_KEY` and run `src/buy-hosted.ts` the same way; it prints the split and the explorer link.

The script sends twelve separate gasless sales of 0.25 tUSD8. Seeded sales are demonstration data. The script prints confirmed transaction hashes. The hosted server requires only the quote signer, underwriter and relayer secrets.

For a public recording, capture the Aevum explorer links for deployment, funding, registration, an accepted advance, a split payment, payoff and the first subsequent sale. Display the signed terms and actual payment amounts. Label the demo as deterministic when the optional model is disabled.
