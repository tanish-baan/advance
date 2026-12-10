"use client";
import { useRef, useState } from "react";
import { useAccount, usePublicClient, useSendTransaction } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { advanceVaultAbi, revenueRouterAbi, txUrl } from "@aevum-kit/aevum";
import {
  BaseError,
  decodeFunctionData,
  erc20Abi,
  getContractError,
  InternalRpcError,
  InvalidParamsRpcError,
  UnknownRpcError,
  UserRejectedRequestError,
  type Address,
  type Hex,
} from "viem";
import { useNetwork } from "@/lib/network";
import { explain } from "@/lib/errors";

const short = (h: Hex) => `${h.slice(0, 10)}…${h.slice(-6)}`;

/**
 * Every write goes through here: simulate, send (legacy fees, with a fallback), wait for the receipt, refresh the
 * reads. Progress shows as one toast per action that moves through its stages: wallet, confirmation, done or failed.
 */
export function useTx() {
  const { net } = useNetwork(),
    account = useAccount(),
    client = usePublicClient({ chainId: net.chain.id }),
    sender = useSendTransaction(),
    queries = useQueryClient();
  const [pending, setPending] = useState(false),
    [message, setMessageState] = useState(""),
    [hash, setHash] = useState<Hex>();
  const toastId = useRef<string | number | undefined>(undefined),
    sent = useRef(false);

  /** Show a step of the running action (a loading toast that the next step replaces). */
  function progress(title: string, description?: string) {
    toastId.current = toast.loading(title, { id: toastId.current, description: description ?? null });
  }
  /** A one-off result line, e.g. the red-team outcome. */
  function setMessage(text: string) {
    setMessageState(text);
    if (!text) return;
    sent.current = true;
    toastId.current = toast.success(text, { id: toastId.current, description: null, duration: 8000 });
  }

  async function run(fn: () => Promise<void>, opts: { loading?: string } = {}) {
    setPending(true);
    setHash(undefined);
    setMessageState("");
    toastId.current = undefined;
    sent.current = false;
    if (opts.loading) progress(opts.loading);
    try {
      await fn();
      // an action that finished without a transaction (an offer check) closes its loading toast; its result shows in the page
      if (!sent.current && toastId.current !== undefined) toast.dismiss(toastId.current);
    } catch (e) {
      const text = explain(e);
      setMessageState(text);
      toast.error(text, { id: toastId.current, description: null });
    } finally {
      setPending(false);
    }
  }

  async function wait(h: Hex) {
    sent.current = true;
    setHash(h);
    const explorer = net.hasExplorer ? { label: "View", onClick: () => window.open(txUrl(h), "_blank", "noopener") } : undefined;
    progress("Waiting for confirmation", `Transaction ${short(h)}`);
    const receipt = await client!.waitForTransactionReceipt({ hash: h });
    if (receipt.status !== "success") throw new Error("Transaction reverted.");
    await queries.invalidateQueries();
    setMessageState("Confirmed.");
    toast.success("Confirmed on-chain", {
      id: toastId.current,
      description: `Transaction ${short(h)}`,
      action: explorer ? { label: "View transaction", onClick: explorer.onClick } : undefined,
      duration: 8000,
    });
    return h;
  }

  async function send(to: Address, data: Hex) {
    if (!client || !account.address || account.chainId !== net.chain.id)
      throw new Error("Connect your wallet on " + net.label + ".");
    const abi = to === net.vault ? advanceVaultAbi : to === net.router ? revenueRouterAbi : erc20Abi;
    progress("Checking the transaction");
    try {
      await client.call({ account: account.address, to, data });
    } catch (e) {
      if (!(e instanceof BaseError)) throw e;
      const decoded = decodeFunctionData({ abi, data });
      throw getContractError(e, {
        abi,
        address: to,
        functionName: decoded.functionName,
        args: decoded.args,
        sender: account.address,
      });
    }
    // a fresh wallet has no gas: say so plainly instead of letting the wallet fail with an opaque RPC error
    if ((await client.getBalance({ address: account.address })) === 0n)
      throw new Error(`This wallet has no ${net.chain.nativeCurrency.symbol} to pay gas. Claim some from the QDay faucet, then try again.`);
    progress("Confirm in your wallet", "Approve the transaction to continue.");
    let h: Hex;
    try {
      h = await sender.sendTransactionAsync({ chainId: net.chain.id, to, data, type: "legacy" });
    } catch (e) {
      // some wallets refuse legacy fee fields on a custom network and fail with a codeless RPC error before
      // showing anything; then let the wallet choose its own fee type (Aevum supports both)
      const refused =
        e instanceof BaseError &&
        !e.walk((x) => x instanceof UserRejectedRequestError) &&
        !!e.walk((x) => x instanceof UnknownRpcError || x instanceof InternalRpcError || x instanceof InvalidParamsRpcError);
      if (!refused) throw e;
      h = await sender.sendTransactionAsync({ chainId: net.chain.id, to, data });
    }
    return wait(h);
  }

  return { net, account: account.address, pending, message, setMessage, progress, hash, client, run, send, wait };
}
