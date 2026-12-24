"use strict";
const {catalogo,redis,redisOn,quota,authorized}=require("../lib/assistente");
const types=new Set(["visita","produto","adicionou","removeu","carrinho","dados","pagamento","iniciou_pagamento","busca","combo","presenca"]);
const pages=new Set(["inicio","catalogo","camisas","tenis","bones","jaquetas","calcas","bermudas","meias","conjuntos","carrinho"]);
const retention=7,metricDays=30,activeWindow=120000;
const prefix=()=> "c011:atividade:"+(process.env.VERCEL_ENV==="production"?"live:":"test:");
const day=(ts=Date.now())=>new Date(ts).toISOString().slice(0,10);
const localDay=(ts=Date.now())=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(ts));
function normalize(body){
 if(!body||typeof body!=="object"||!types.has(body.event)||typeof body.session!=="string"||!/^v-[a-f0-9]{32}$/.test(body.session)||!pages.has(body.page))return null;
 const e={session:body.session,event:body.event,page:body.page,at:new Date().toISOString()};
 if(["produto","adicionou","removeu"].includes(e.event)){if(!Number.isInteger(body.product)||!catalogo[body.product])return null;e.product=body.product;}
 if(["carrinho","adicionou","removeu","dados","pagamento","iniciou_pagamento","combo"].includes(e.event)&&Number.isInteger(body.count)&&body.count>=0&&body.count<=40)e.count=body.count;
 if(e.event==="iniciou_pagamento"&&["pix","credito","debito"].includes(body.method))e.method=body.method;
 return e;
}
// Only the random, consented session ID is used. IPs and typed fields never enter analytics.
const writeScript=`
redis.call('ZREMRANGEBYSCORE',KEYS[4],'-inf',ARGV[4])
redis.call('ZADD',KEYS[4],ARGV[3],ARGV[2])
redis.call('EXPIRE',KEYS[4],180)
redis.call('HSETNX',KEYS[2],'tracked',1)
if redis.call('SADD',KEYS[3],ARGV[2])==1 then redis.call('HINCRBY',KEYS[2],'sessions',1) end
redis.call('EXPIRE',KEYS[2],2592000)
redis.call('EXPIRE',KEYS[3],604800)
if ARGV[5]~='presenca' then
 redis.call('LPUSH',KEYS[1],ARGV[1])
 redis.call('LTRIM',KEYS[1],0,1999)
 redis.call('EXPIREAT',KEYS[1],tonumber(ARGV[6]))
 redis.call('HINCRBY',KEYS[2],ARGV[5],1)
 if ARGV[5]=='visita' then redis.call('HINCRBY',KEYS[2],'page:'..ARGV[7],1) end
 if ARGV[5]=='produto' then redis.call('HINCRBY',KEYS[2],'product:'..ARGV[8],1) end
end
return 1
`;
const readScript=`
redis.call('ZREMRANGEBYSCORE',KEYS[1],'-inf',ARGV[1])
local out={redis.call('ZCARD',KEYS[1]),redis.call('ZREVRANGE',KEYS[1],0,24,'WITHSCORES')}
for i=2,#KEYS do
 table.insert(out,redis.call('HGETALL',KEYS[i]))
end
return out
`;
function summarizeDaily(date,row){
 const fields=row||[],counts={};
 for(let i=0;i<fields.length;i+=2)counts[fields[i]]=Number(fields[i+1])||0;
 const top=(prefix,mapper)=>Object.entries(counts).filter(([k])=>k.startsWith(prefix)).map(([k,n])=>({name:mapper(k.slice(prefix.length)),count:n})).filter(x=>x.name).sort((a,b)=>b.count-a.count).slice(0,10);
 return {date,tracked:Object.keys(counts).length>0,sessions:counts.sessions||0,visits:counts.visita||0,products:counts.produto||0,cartAdds:counts.adicionou||0,checkout:counts.iniciou_pagamento||0,topPages:top("page:",p=>pages.has(p)?p:null),topProducts:top("product:",p=>catalogo[Number(p)]?.nome)};
}
function safeRecord(v){
 try{
 const e=typeof v==="string"?JSON.parse(v):v;
 if(!e||!/^v-[a-f0-9]{32}$/.test(e.session)||!types.has(e.event)||e.event==="presenca"||!pages.has(e.page)||typeof e.at!=="string"||!Number.isFinite(Date.parse(e.at)))return null;
 const result={session:e.session,event:e.event,page:e.page,at:e.at};
 if(Number.isInteger(e.product)&&catalogo[e.product]){result.product=e.product;result.name=catalogo[e.product].nome;}
 if(Number.isInteger(e.count)&&e.count>=0&&e.count<=40)result.count=e.count;
 if(["pix","credito","debito"].includes(e.method))result.method=e.method;
 return result;
 }catch{return null;}
}
function groupSessions(records,activeSessions=[]){
 const grouped=new Map();
 for(const e of records){
 let g=grouped.get(e.session);
 if(!g){g={session:e.session,firstSeen:e.at,lastSeen:e.at,lastPage:e.page,lastEvent:e.event,eventCount:0,views:0,adds:0,checkout:0,active:false};grouped.set(e.session,g);}
 if(e.at<g.firstSeen)g.firstSeen=e.at;
 if(e.at>g.lastSeen){g.lastSeen=e.at;g.lastPage=e.page;g.lastEvent=e.event;}
 g.eventCount++;if(e.event==="produto")g.views++;if(e.event==="adicionou")g.adds++;if(e.event==="iniciou_pagamento")g.checkout++;
 }
 for(const a of activeSessions){
 if(!/^v-[a-f0-9]{32}$/.test(a.session)||!Number.isFinite(a.lastSeen))continue;
 const at=new Date(a.lastSeen).toISOString();
 const g=grouped.get(a.session)||{session:a.session,firstSeen:at,lastSeen:at,lastPage:null,lastEvent:null,eventCount:0,views:0,adds:0,checkout:0};
 g.active=true;if(at>g.lastSeen)g.lastSeen=at;grouped.set(a.session,g);
 }
 return [...grouped.values()].sort((a,b)=>b.lastSeen.localeCompare(a.lastSeen));
}
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","no-store");
 if(req.method==="GET"&&!authorized(req))return res.status(401).json({erro:"Acesso restrito"});
 if(!redisOn())return res.status(503).json({erro:"Atividade temporariamente indisponível."});
 try{
  if(req.method==="POST"){
   const event=normalize(req.body);
   if(!event)return res.status(400).end();
   if(!await quota(req,"atividade",40,5000))return res.status(429).end();
   const now=Date.now(),p=prefix(),local=localDay(now);
   await redis("EVAL",writeScript,4,p+day(now),p+"metricas:"+local,p+"unicos:"+local,p+"ativos",JSON.stringify(event),event.session,now,now-activeWindow,event.event,Math.floor(Date.parse(day(now)+"T00:00:00Z")/1000)+604800,event.page,event.product??"");
   return res.status(204).end();
  }
  if(req.method!=="GET")return res.status(405).end();
  const now=Date.now(),p=prefix(),dates=Array.from({length:metricDays},(_,i)=>localDay(now-86400000*i));
  const query=req.query||{},session=query.session;
  if(session!==undefined&&(typeof session!=="string"||!/^v-[a-f0-9]{32}$/.test(session)))return res.status(400).json({erro:"Sessão inválida"});
  const offset=typeof query.offset==="string"&&/^\d{1,5}$/.test(query.offset)?Number(query.offset):0;
  const eventsPromise=Promise.all(Array.from({length:retention},(_,i)=>redis("LRANGE",p+day(now-86400000*i),0,1999)));
  if(session){
   const events=await eventsPromise;
   const timeline=events.flat().map(safeRecord).filter(e=>e&&e.session===session).sort((a,b)=>a.at.localeCompare(b.at));
   return res.status(200).json({session,total:timeline.length,offset,hasMore:offset+100<timeline.length,limited:events.some(a=>a.length>=2000),events:timeline.slice(offset,offset+100)});
  }
  const keys=[p+"ativos",...dates.map(d=>p+"metricas:"+d)];
  const [events,metrics]=await Promise.all([eventsPromise,redis("EVAL",readScript,keys.length,...keys,now-activeWindow)]);
  const records=events.flat().map(safeRecord).filter(Boolean).sort((a,b)=>b.at.localeCompare(a.at));
  const activeSessions=Array.from({length:Math.floor((metrics[1]||[]).length/2)},(_,i)=>({session:metrics[1][i*2],lastSeen:Number(metrics[1][i*2+1])}));
  const grouped=groupSessions(records,activeSessions);
  const q=typeof query.q==="string"?query.q.toLowerCase().trim().slice(0,40):"";
  const filtered=q?grouped.filter(g=>g.session.includes(q)||g.lastPage?.includes(q)):grouped;
  const totals={};for(const e of records)totals[e.event]=(totals[e.event]||0)+1;
  return res.status(200).json({sessions:grouped.length,totals,days:retention,limited:events.some(a=>a.length>=2000),active:Number(metrics[0])||0,activeSessions,daily:dates.map((date,i)=>summarizeDaily(date,metrics[i+2])),sessionsList:filtered.slice(offset,offset+50),totalSessionsFiltered:filtered.length,hasMore:offset+50<filtered.length,events:records.slice(0,300)});

 }catch{return res.status(503).json({erro:"Não foi possível consultar atividade."});}
};
module.exports.normalize=normalize;
module.exports.localDay=localDay;
module.exports.summarizeDaily=summarizeDaily;

module.exports.groupSessions=groupSessions;
module.exports.safeRecord=safeRecord;
