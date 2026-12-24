"use strict";
const crypto=require("node:crypto");
const {redis,authorized}=require("./assistente");
const {ID,MPID,mode,ready,queueKey,load,mp,sync}=require("./mercadopago");
const MIN=60000,DAY=86400000;
function allowedCron(req,secret=process.env.CRON_SECRET){
 if(typeof secret!=="string"||secret.length<32)return false;
 const a=Buffer.from(String(req.headers?.authorization||"")),b=Buffer.from("Bearer "+secret);
 return a.length===b.length&&crypto.timingSafeEqual(a,b);
}
function nextCheck(status,now=Date.now()){
 return now+(status==="aguardando_pagamento"?2*MIN:DAY);
}
async function reconcile({limit=12,now=Date.now(),storage=redis,read=load,fetchOrder=id=>mp("/v1/orders/"+encodeURIComponent(id)),update=sync}={}){
 // Claim in one Redis operation to avoid simultaneous polling by multiple admin tabs/cron.
 const key=queueKey();
 const claim="local ids=redis.call('ZRANGEBYSCORE',KEYS[1],'-inf',ARGV[1],'LIMIT',0,ARGV[2]); for _,id in ipairs(ids) do redis.call('ZADD',KEYS[1],ARGV[3],id) end; return ids";
 const ids=await storage("EVAL",claim,1,key,now,limit,now+2*MIN);
 if(!Array.isArray(ids))throw Error("Fila indisponível");
 const results=await Promise.allSettled(ids.map(async id=>{
  if(!ID.test(id)){await storage("ZREM",key,id);return "removed";}
  const order=await read(id);
  if(!order||!MPID.test(String(order.mpId||""))){await storage("ZREM",key,id);return "removed";}
  try{
   const fresh=await update(order,await fetchOrder(order.mpId));
   if(!fresh)throw Error("Pedido não encontrado");
   await storage("ZADD",key,nextCheck(fresh.status,now),id);
   return "checked";
  }catch{
   await storage("ZADD",key,now+5*MIN,id);
   return "retry";
  }
 }));
 return {checked:results.filter(x=>x.status==="fulfilled"&&x.value==="checked").length,retry:results.filter(x=>x.status==="rejected"||x.value==="retry").length,claimed:ids.length,more:ids.length===limit};
}
module.exports={allowedCron,nextCheck,reconcile};
