import {isAddress,isHex,createPublicClient,http,zeroAddress} from "viem";
import {addressUrl,revenueRouterAbi} from "@aevum-kit/aevum";
import {money} from "@advance/core";
import {defaultNetwork,networkByChainId} from "@/lib/env";
import {notFound} from "next/navigation";
export default async function Receipt({params,searchParams}:{params:Promise<{merchant:string;orderId:string}>;searchParams:Promise<{chainId?:string}>}){
 const {merchant,orderId}=await params,{chainId}=await searchParams,net=chainId?networkByChainId(Number(chainId)):defaultNetwork;
 if(!net?.router||!isAddress(merchant)||!isHex(orderId)||orderId.length!==66)notFound();
 const client=createPublicClient({chain:net.chain,transport:http()});const [payer,time,amount,split]=await client.readContract({address:net.router,abi:revenueRouterAbi,functionName:"paymentOf",args:[merchant,orderId]});
 if(payer===zeroAddress)notFound();
 return <main className="shell"><p className="eyebrow">{net.label} · Receipt</p><h1>{money(amount)} tUSD8 paid</h1><p>{new Date(Number(time)*1000).toISOString()}</p><dl className="ledger"><dt>Merchant received</dt><dd>{money(amount-split)} tUSD8</dd><dt>Lender received</dt><dd>{money(split)} tUSD8</dd><dt>Paid by</dt><dd>{payer}</dd><dt>Order</dt><dd>{orderId}</dd></dl>{net.hasExplorer&&<a href={addressUrl(net.router)}>View router on the explorer ↗</a>}</main>;
}
