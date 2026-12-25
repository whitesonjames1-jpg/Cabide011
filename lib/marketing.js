"use strict";
const crypto=require("node:crypto");
const {catalogo,redis,redisOn,quota}=require("./assistente");
const PROFILE="default",IG="cabide011_",PAGE="1552606351268120",STORE="https://cabide011.vercel.app/";
const targets=["instagram","facebook"];
const topics={
 combo:{title:"4 camisetas + tênis grátis",facts:"No Pix: escolha 4 camisetas participantes, ganhe 40% de desconto sobre a soma dos preços cheios e escolha 1 tênis disponível para brinde. Ofertas não cumulativas. Consulte disponibilidade.",art:"40% OFF NO PIX"},
 dupla:{title:"Dupla de camisetas",facts:"Na compra de 2 camisetas participantes, ganhe 30% de desconto no Pix sobre os preços cheios. Ofertas não cumulativas. Consulte disponibilidade.",art:"30% OFF NO PIX"},
 tenis:{title:"Dupla de tênis",facts:"Na compra de 2 tênis participantes, ganhe 25% de desconto no Pix sobre os preços cheios. Ofertas não cumulativas. Consulte disponibilidade.",art:"25% OFF NO PIX"},
 loja:{title:"Conheça a Cabide 011",facts:"Conheça as peças anunciadas na Cabide 011. Confira preços, tamanhos e disponibilidade no site.",art:"VISTA SEU ESTILO"}
};
const hooks=["O seu próximo look começa aqui.","Renove o visual do seu jeito.","Escolha as peças que combinam com você.","Estilo para o seu dia a dia."];
function plan(topic,platform,productId){
 if(!targets.includes(platform))return null;
 let p=Object.hasOwn(topics,topic)?topics[topic]:null;
 if(topic==="produto"){
  const item=catalogo.find(p=>String(p.id)===String(productId)&&!p.esgotado);
  if(!item)return null;
  p={title:item.nome+" · "+item.marca,facts:item.nome+" ("+item.marca+") — "+(item.pix/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})+" no Pix. Consulte tamanhos, preço e disponibilidade no site.",art:(item.pix/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})+" NO PIX"};
 }
 if(!p)return null;
 if(topic==="combo"&&(!catalogo.some(i=>!i.esgotado&&/^Camiseta/i.test(i.nome))||!catalogo.some(i=>!i.esgotado&&i.categoria==="Tênis e chinelos"&&!/^Chinelo/i.test(i.nome))))return null;
 return p;
}
function campaignLink(platform,topic){return STORE+"?utm_source="+platform+"&utm_medium=organic_social&utm_campaign=cabide_"+topic;}
function localCaption(p,platform,topic,hook){return [hook,p.facts,platform==="instagram"?"Confira a loja pelo link na bio.":"Confira: "+campaignLink(platform,topic),"#Cabide011 #Moda #Estilo"].join("\n\n");}
function aiConfig(){
 if(process.env.MARKETING_AI_ENABLED!=="true")return null;
 const {MARKETING_AI_BASE_URL:base,MARKETING_AI_KEY:key,MARKETING_AI_MODEL:model}=process.env;
 if(!base||!key||!model)return null;
 try{const url=new URL(base);if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash)return null;return {url:base.replace(/\/+$/,"")+"/chat/completions",key,model};}catch{return null;}
}
async function createDraft(req,topic,platform,productId){
 const p=plan(topic,platform,productId);
 if(!p)return null;
 let hook=hooks[crypto.randomInt(hooks.length)],mode="modelo local";
 const ai=aiConfig();
 if(ai&&redisOn()){
  try{
   if(await quota(req,"marketing-ai",3,20)){
    const r=await fetch(ai.url,{method:"POST",headers:{Authorization:"Bearer "+ai.key,"Content-Type":"application/json"},body:JSON.stringify({model:ai.model,messages:[{role:"system",content:"Escreva só uma frase de abertura criativa em pt-BR para um post orgânico da loja Cabide 011. Sem preços, números, descontos, prazos, alegações sobre autenticidade ou estoque, links, hashtags ou urgência artificial. Até 90 caracteres."},{role:"user",content:p.title}],max_tokens:80}),signal:AbortSignal.timeout(9000),redirect:"error"});
    const j=await r.json(),h=j?.choices?.[0]?.message?.content?.trim();
    if(r.ok&&typeof h==="string"&&h.length<=90&&h.length>4&&!/[\d@#%\n]|https?:|gr[aá]tis|desconto|estoque|garant|original|[<>]/i.test(h)){hook=h;mode="IA conectada";}
   }
  }catch{}
 }
 return {title:p.title,art:p.art,caption:localCaption(p,platform,topic,hook),link:campaignLink(platform,topic),mode};
}
const socialKey=()=>process.env.UPLOAD_POST_API_KEY;
const publishEnabled=()=>!!(socialKey()&&process.env.MARKETING_PUBLISH_ENABLED==="true"&&process.env.VERCEL_ENV==="production"&&redisOn());
async function social(path,options={}){
 const key=socialKey();if(!key)throw Error("missing");
 const r=await fetch("https://api.upload-post.com/api/"+path,{...options,headers:{Authorization:"Apikey "+key,...options.headers},signal:AbortSignal.timeout(8000),redirect:"error"});
 const j=await r.json();if(!r.ok||j.success===false)throw Error("provider");return j;
}
async function connection(){
 const [p,me]=await Promise.all([social("uploadposts/users"),social("uploadposts/me")]);
 const profile=p.profiles?.find(x=>x.username===PROFILE&&!x.blocked);
 const instagram=profile?.social_accounts?.instagram;
 const ig=!!(instagram&&!instagram.reauth_required&&String(instagram.handle||instagram.username||"").replace(/^@/,"").toLowerCase()===IG);
 let fb=false;
 if(profile?.social_accounts?.facebook&&!profile.social_accounts.facebook.reauth_required){
  try{const f=await social("uploadposts/users/facebook-page?profile_username="+PROFILE);fb=!!(f.pages?.some(x=>String(x.id)===PAGE)&&(!f.selected_page_id||String(f.selected_page_id)===PAGE));}catch{}
 }
 const remaining=me.api_usage?.remaining;
 return {instagram:ig,facebook:fb,remaining:typeof remaining==="number"&&Number.isFinite(remaining)?remaining:null};
}
const base=()=>"c011:marketing:"+(process.env.VERCEL_ENV==="production"?"live:":"test:");
function decodeRecord(v){try{return typeof v==="string"?JSON.parse(v):v;}catch{return null;}}
async function history(){if(!redisOn())return [];const list=await redis("LRANGE",base()+"history",0,29);return (list||[]).map(decodeRecord).filter(Boolean);}
function validateSubmission(body,now=Date.now()){
 const {platform,caption,image,scheduled,approved}=body||{};
 if(!targets.includes(platform)||approved!==true||typeof caption!=="string"||caption.trim().length<10||caption.length>1500)return null;
 if(typeof scheduled!=="string"||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(scheduled))return null;
 const date=Date.parse(scheduled);
 if(!Number.isFinite(date)||date<now+15*60000||date>now+14*86400000)return null;
 if(typeof image!=="string"||image.length>1200000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image))return null;
 const bytes=Buffer.from(image.slice(23),"base64");
 if(bytes.length<100||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)return null;
 return {platform,caption:caption.trim(),bytes,scheduled:new Date(date).toISOString()};
}
const reserveScript="if redis.call('EXISTS',KEYS[1])==1 or redis.call('EXISTS',KEYS[2])==1 then return 0 end; local n=tonumber(redis.call('GET',KEYS[3]) or '0'); if n>=4 then return 0 end; redis.call('SET',KEYS[1],1,'EX',2592000); redis.call('SET',KEYS[2],1,'EX',2592000); redis.call('INCR',KEYS[3]); redis.call('EXPIRE',KEYS[3],5184000); return 1";
async function schedule(input){
 if(!publishEnabled())throw Error("Envio desligado ou armazenamento não configurado.");
 const c=await connection();
 if(!c[input.platform])throw Error("Conta comercial não confirmada. Confira a conexão.");
 if(c.remaining===null||c.remaining<1)throw Error("Cota gratuita indisponível ou não confirmada.");
 const id=crypto.randomUUID(),day=input.scheduled.slice(0,10),month=day.slice(0,7);
 const hash=crypto.createHash("sha256").update(input.platform).update(input.caption.toLowerCase().replace(/\s+/g," ")).digest("hex");
 const contentHash=crypto.createHash("sha256").update(input.bytes).digest("hex");
 if(await redis("EVAL",reserveScript,3,base()+"caption:"+hash,base()+"day:"+input.platform+":"+day,base()+"month:"+input.platform+":"+month)!==1)throw Error("Limite ou anúncio repetido. Até 4 agendamentos por rede por mês e 1 por dia.");
 // Reserve before submitting. Ambiguous provider responses must be reviewed manually, never retried automatically.
 const f=new FormData();f.append("user",PROFILE);f.append("platform[]",input.platform);
 if(input.platform==="facebook")f.append("facebook_page_id",PAGE);
 f.append("photos[]",new Blob([input.bytes],{type:"image/jpeg"}),"cabide011.jpg");f.append("title",input.caption);f.append("scheduled_date",input.scheduled);f.append("timezone","UTC");f.append("async_upload","true");f.append("external_id","cabide-"+id);
 const rec={id,platform:input.platform,scheduled:input.scheduled,caption:input.caption.slice(0,250),contentHash,state:"Verificar no Upload-Post",job:null};
 try{const result=await social("upload_photos",{method:"POST",body:f,headers:{"Idempotency-Key":"cabide-"+id}});if(typeof result.job_id==="string"&&result.job_id){rec.job=result.job_id;rec.state="Agendamento aceito";}else if(typeof result.request_id==="string"){rec.request=result.request_id;rec.state="Solicitação aceita; aguarda confirmação";}}catch{}
 try{await redis("LPUSH",base()+"history",JSON.stringify(rec));await redis("LTRIM",base()+"history",0,29);await redis("EXPIRE",base()+"history",7776000);}catch{}
 return rec;
}
async function metrics(){const c=await connection(),net=targets.filter(x=>c[x]);if(!net.length)return {};const result=await social("analytics/"+PROFILE+"?platforms="+net.join(",")+"&page_id="+PAGE+"&days=7");return Object.fromEntries(net.map(n=>[n,Object.fromEntries(["followers","reach","views","impressions","likes","comments","shares","saves"].filter(k=>typeof result[n]?.[k]==="number"&&Number.isFinite(result[n][k])).map(k=>[k,result[n][k]]))]));}
module.exports={metrics,topics,targets,plan,createDraft,aiConfig,connection,socialKey,publishEnabled,history,validateSubmission,schedule};
