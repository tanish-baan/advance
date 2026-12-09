import "server-only";
import {getLogsChunked,revenueRouterAbi} from "@aevum-kit/aevum";
import {getAbiItem,type Address,type Hex} from "viem";
import {HttpError,type Context} from "./http";
type Payment={orderId:Hex;payer:Address;amount:bigint;toLender:bigint;blockNumber:bigint;hash:Hex;timestamp:bigint};
type History={last:bigint;hash:Hex|null;payments:Payment[]};
const cache=new Map<string,History>();
export async function history(c:Context,merchant:Address,end:bigint){
  if(c.net.deployBlock===undefined) throw new HttpError(503,"Set the deployment block to index sales.");
  const key=[c.net.chain.id,c.router,merchant.toLowerCase()].join("/");
  let previous=cache.get(key);
  if(previous && (previous.last>end || (await c.client.getBlock({blockNumber:previous.last})).hash!==previous.hash)) previous=undefined;
  if(previous?.last===end)return previous;
  const logs=await getLogsChunked(c.client,{address:c.router,event:getAbiItem({abi:revenueRouterAbi,name:"Paid"}),args:{merchant},fromBlock:previous?previous.last+1n:c.net.deployBlock,toBlock:end});
  const payments=[...(previous?.payments??[])];const times=new Map<bigint,bigint>();
  for(const l of logs){const {payer,orderId,amount,toLender}=l.args;if(!payer||!orderId||amount===undefined||toLender===undefined||l.blockNumber===null||!l.transactionHash)continue;
    let timestamp=times.get(l.blockNumber);if(timestamp===undefined){timestamp=(await c.client.getBlock({blockNumber:l.blockNumber})).timestamp;times.set(l.blockNumber,timestamp);}
    payments.push({payer,orderId,amount,toLender,blockNumber:l.blockNumber,hash:l.transactionHash,timestamp});
  }
  const value={last:end,hash:(await c.client.getBlock({blockNumber:end})).hash,payments};
  if(!cache.has(key)&&cache.size>=100)cache.delete(cache.keys().next().value!);
  cache.set(key,value);return value;
}
