"use client";
import { useState } from "react";
import { useAccount, usePublicClient, useSendTransaction } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { advanceVaultAbi, revenueRouterAbi } from "@aevum-kit/aevum";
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
export function useTx() {
  const { net } = useNetwork(),
    account = useAccount(),
    client = usePublicClient({ chainId: net.chain.id }),
    sender = useSendTransaction(),
    queries = useQueryClient();
  const [pending, setPending] = useState(false),
    [message, setMessage] = useState(""),
    [hash, setHash] = useState<Hex>();
  async function run(fn: () => Promise<void>) {
    setPending(true);
    setHash(undefined);
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setMessage(explain(e));
    } finally {
      setPending(false);
    }
  }
  async function wait(h: Hex) {
    setHash(h);
    setMessage("Waiting for confirmation…");
    const receipt = await client!.waitForTransactionReceipt({ hash: h });
    if (receipt.status !== "success") throw new Error("Transaction reverted.");
    await queries.invalidateQueries();
    setMessage("Confirmed.");
    return h;
  }
  async function send(to: Address, data: Hex) {
    if (!client || !account.address || account.chainId !== net.chain.id)
      throw new Error("Connect your wallet on " + net.label + ".");
    const abi = to === net.vault ? advanceVaultAbi : to === net.router ? revenueRouterAbi : erc20Abi;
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
  return { net, account: account.address, pending, message, setMessage, hash, client, run, send, wait };
}
