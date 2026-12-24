"use strict";
const {catalogo,redis,redisOn,quota,authorized}=require("../lib/assistente");
const types=new Set(["visita","produto","adicionou","removeu","carrinho","dados","pagamento","iniciou_pagamento","busca","combo"]);
const pages=new Set(["inicio","catalogo","camisas","tenis","bones","jaquetas","calcas","bermudas","meias","conjuntos","carrinho"]);
const retention=7;
const prefix=()=> "c011:atividade:"+(process.env.VERCEL_ENV==="production"?"live:":"test:");
const day=(ts=Date.now())=>new Date(ts).toISOString().slice(0,10);
function normalize(body){
 if(!body||typeof body!=="object"||!types.has(body.event)||typeof body.session!=="string"||!/^v-[a-f0-9]{32}$/.test(body.session)||!pages.has(body.page))return null;
 const e={session:body.session,event:body.event,page:body.page,at:new Date().toISOString()};
 if(["produto","adicionou","removeu"].includes(e.event)){if(!Number.isInteger(body.product)||!catalogo[body.product])return null;e.product=body.product;}
 if(["carrinho","adicionou","removeu","dados","pagamento","iniciou_pagamento","combo"].includes(e.event)&&Number.isInteger(body.count)&&body.count>=0&&body.count<=40)e.count=body.count;
 if(e.event==="iniciou_pagamento"&&["pix","credito","debito"].includes(body.method))e.method=body.method;
 return e;
}
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","no-store");
 if(!redisOn())return res.status(503).json({erro:"Atividade temporariamente indisponível."});
 try{
  if(req.method==="POST"){
   const event=normalize(req.body);
   if(!event)return res.status(400).end();
   if(!await quota(req,"atividade",40,5000))return res.status(429).end();
   const key=prefix()+day();
   const script="redis.call('LPUSH',KEYS[1],ARGV[1]); redis.call('LTRIM',KEYS[1],0,1999); redis.call('EXPIREAT',KEYS[1],tonumber(ARGV[2])); return 1";
   await redis("EVAL",script,1,key,JSON.stringify(event),Math.floor(Date.parse(day()+"T00:00:00Z")/1000)+604800);
   return res.status(204).end();
  }
  if(req.method!=="GET")return res.status(405).end();
  if(!authorized(req))return res.status(401).json({erro:"Acesso restrito"});
  const events=await Promise.all(Array.from({length:retention},(_,i)=>redis("LRANGE",prefix()+day(Date.now()-86400000*i),0,1999)));
  const records=events.flat().map(v=>JSON.parse(v)).sort((a,b)=>b.at.localeCompare(a.at));
  const sessions=new Set(records.map(e=>e.session));
  const totals={};for(const e of records)totals[e.event]=(totals[e.event]||0)+1;
  return res.status(200).json({sessions:sessions.size,totals,days:retention,limited:events.some(a=>a.length>=2000),events:records.slice(0,300).map(e=>({...e,...(e.product!==undefined?{name:catalogo[e.product]?.nome||"Produto"}:{})}))});
 }catch{return res.status(503).json({erro:"Não foi possível consultar atividade."});}
};
module.exports.normalize=normalize;
