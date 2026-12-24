const {catalogo,authorized,redisOn,redis}=require("../lib/assistente");
const {prefix,mode,decryptCustomer}=require("../lib/mercadopago");
const manual=["aguardando_conferencia","confirmado_manualmente","enviado","cancelado"];
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","no-store");
 if(!authorized(req))return res.status(401).json({erro:"Acesso administrativo não autorizado"});
 try{
 const test=mode()==="test";
 const mpPrefix=test?"c011:mp:test:pedido:":"c011:mp:live:pedido:";
 if(req.method==="GET"){
  const pedidos=[];let parcial=false;
  if(redisOn())for(const p of test?[mpPrefix]:["c011:pedido:",mpPrefix]){
   let cursor="0",limit=0;
   do{const r=await redis("SCAN",cursor,"MATCH",p+"*","COUNT",100);cursor=String(r[0]);const keys=r[1]||[];if(keys.length){const records=await redis("MGET",...keys);for(const v of records)if(v){const o=JSON.parse(v);delete o.fingerprint;delete o.checkoutUrl;if(["confirmado_automaticamente","enviado","revisar_estorno"].includes(o.status)&&o.clienteEnc){try{o.cliente=decryptCustomer(o)}catch{o.clienteIndisponivel=true;delete o.cliente;}}else if(!["confirmado_automaticamente","enviado","revisar_estorno"].includes(o.status))delete o.cliente;delete o.clienteEnc;pedidos.push(o)}}limit++;}while(cursor!=="0"&&limit<10);
   parcial=parcial||cursor!=="0";
  }
  pedidos.sort((a,b)=>b.criado.localeCompare(a.criado));
  return res.status(200).json({catalogo,pedidos,parcial,storage:redisOn(),test,ia:!!(redisOn()&&((process.env.OPENAI_API_KEY&&process.env.OPENAI_MODEL)||(process.env.AI_GATEWAY_ENABLED==="true"&&process.env.AI_GATEWAY_MODEL)))});
 }
 if(req.method==="POST"){
  if(!redisOn())return res.status(503).json({erro:"Armazenamento não configurado"});
  const {id,status}=req.body||{};
  if(!/^c011-[a-f0-9]{32}$/.test(String(id))||!manual.includes(status))return res.status(400).json({erro:"Pedido ou status inválido"});
  const key=mpPrefix+id;
  const mp=await redis("GET",key);
  if(mp){
   if(test||status!=="enviado")return res.status(400).json({erro:"Pedidos Mercado Pago só podem ser enviados após confirmação automática, em produção."});
   const script="local v=redis.call('GET',KEYS[1]); if not v then return 0 end; local o=cjson.decode(v); if o.status~='confirmado_automaticamente' then return 0 end; o.status='enviado'; o.atualizado=ARGV[1]; redis.call('SET',KEYS[1],cjson.encode(o),'KEEPTTL'); return 1";
   if(await redis("EVAL",script,1,key,new Date().toISOString())!==1)return res.status(409).json({erro:"Pedido não está confirmado."});
   return res.status(200).json({ok:true});
  }
  if(test)return res.status(404).json({erro:"Pedido de teste não encontrado."});
  const script="local v=redis.call('GET',KEYS[1]); if not v then return 0 end; local o=cjson.decode(v); o.status=ARGV[1]; o.atualizado=ARGV[2]; redis.call('SET',KEYS[1],cjson.encode(o),'KEEPTTL'); return 1";
  if(await redis("EVAL",script,1,"c011:pedido:"+id,status,new Date().toISOString())!==1)return res.status(404).json({erro:"Pedido não encontrado"});
  return res.status(200).json({ok:true});
 }
 return res.status(405).json({erro:"Método não permitido"});
 }catch{return res.status(503).json({erro:"Dados indisponíveis"});}
};

