import {address,context,handle} from "@/server/http";
import {history} from "@/server/history";
export async function GET(req:Request,{params}:{params:Promise<{address:string}>}){return handle(async()=>{
 const m=address.parse((await params).address),id=new URL(req.url).searchParams.get("chainId"),c=context(id?Number(id):undefined);
 const h=await history(c,m,await c.client.getBlockNumber());const payers:Record<string,bigint>={};
 for(const p of h.payments)payers[p.payer]=(payers[p.payer]??0n)+p.amount;
 return {lastScannedBlock:h.last,payments:h.payments.slice(-50).reverse(),payers};
});}
