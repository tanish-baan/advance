import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from "viem";

const contractErrors: Record<string, string> = {
  AlreadyRegistered: "This merchant is already registered.",
  NotRegistered: "Register the merchant first.",
  ZeroAddress: "Choose a nonzero address.",
  InvalidPayout: "Choose a payout wallet outside the router.",
  InvalidWindow: "The requested sales window is outside the configured range.",
  AmountTooLarge: "The payment exceeds the supported amount.",
  PayoutLocked: "Repay the open advance before changing the payout address.",
  QuoteExpired: "Request a fresh checkout quote.",
  BadQuoteSignature: "Request a quote from the registered signer.",
  RouterAlreadyBound: "The vault already has a revenue router.",
  InvalidPolicy: "The proposed lending limits are invalid.",
  Unauthorized: "This wallet cannot perform that action.",
  InvalidSignature: "Request a new signed offer.",
  OfferExpired: "This offer expired. Request a fresh offer.",
  NonceUsed: "This offer was already accepted or cancelled.",
  OpenLien: "Repay the existing advance first.",
  PreviousDefault: "A previous default prevents a new advance.",
  ExceedsVolumeCap: "The advance exceeds the on-chain sales cap.",
  ExceedsPrincipalCap: "The advance exceeds the maximum principal.",
  ExceedsFeeCap: "The fee exceeds the lending policy.",
  InvalidSplit: "The repayment share falls outside policy.",
  InvalidTerm: "The term falls outside policy.",
  TooFewPayers: "The merchant needs more distinct payers.",
  InsufficientLiquidity: "The vault has insufficient idle capital.",
  NoOpenLien: "The merchant has no eligible open advance.",
  NotMature: "The advance has not reached maturity.",
  EnforcedPause: "New advances are paused.",
  ExpectedPause: "The vault is already accepting advances.",
  OwnableUnauthorizedAccount: "Only the vault owner can perform this action.",
};
/** Turns wallet / RPC / revert errors into one sentence a user can act on. */
export function explain(error: unknown): string {
  if (!(error instanceof Error)) return "Something went wrong. Try again.";
  // MetaMask won't add a network whose RPC URL another saved network already uses.
  const dup = /same RPC endpoint as existing network for chain \w+ \('([^']*)'\)/.exec(fullMessage(error));
  if (dup)
    return `Your wallet already has a network ("${dup[1]}") using the same RPC address. Edit or remove that network in your wallet, then try again.`;
  if (error instanceof BaseError) {
    if (error.walk((e) => e instanceof UserRejectedRequestError))
      return "You cancelled the request in your wallet. Nothing was sent.";
    const revert = error.walk((e) => e instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError) {
      const name = revert.data?.errorName;
      if (name && contractErrors[name]) return contractErrors[name];
      if (name === "AlreadyPaid") return "This order is already paid. Start a new order.";
      if (name === "ZeroAmount") return "The amount must be more than zero.";
      const reason = revert.reason ?? "";
      if (/invalid signature/i.test(reason))
        return "The signature doesn't match this order or amount. Sign again.";
      if (/expired/i.test(reason))
        return "Your signature expired before it was submitted. Nothing was charged. Sign again.";
      if (/exceeds balance|insufficient/i.test(reason))
        return "Not enough tUSD8 in your wallet for this order.";
      if (/allowance/i.test(reason)) return "The approval is lower than the order total. Approve again.";
      if (reason) return reason;
    }
    // wallets often bury the real reason in a nested cause: search the whole chain
    const all = fullMessage(error);
    if (/insufficient funds|gas required exceeds|exceeds balance|insufficient balance/i.test(all))
      return "Not enough tQDAY for gas. Get some from the faucet, or use Gasless mode.";
    if (/unknown rpc error|internal json-rpc error/i.test(error.shortMessage)) {
      // the wallet's own words, if it gave any
      const inner = error.walk((e) => e instanceof BaseError && !!e.details && !/unknown rpc error|internal json-rpc/i.test(e.details));
      const detail = inner instanceof BaseError ? inner.details : "";
      return detail
        ? `Your wallet returned an error: ${detail.slice(0, 160)}`
        : "Your wallet couldn't send this on Aevum. Check its network is QDay Aevum Testnet (chain 44005, RPC https://rpc-test.qday.info) and try again, or use MetaMask.";
    }
    return error.shortMessage;
  }
  return error.message;
}

/** Wallet errors often hide the real reason in `cause` or `data.cause`. */
function fullMessage(error: unknown, depth = 0): string {
  if (!error || typeof error !== "object" || depth > 5) return "";
  const e = error as {
    message?: unknown;
    details?: unknown;
    cause?: unknown;
    data?: { cause?: unknown; message?: unknown };
  };
  return [
    e.message,
    e.details,
    e.data?.message,
    fullMessage(e.cause, depth + 1),
    fullMessage(e.data?.cause, depth + 1),
  ]
    .filter((m) => typeof m === "string" && m)
    .join(" | ");
}
