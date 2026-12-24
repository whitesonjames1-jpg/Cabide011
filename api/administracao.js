const {catalogo,authorized,redisOn,redis}=require("../lib/assistente");
const allowed=["aguardando_conferencia","confirmado_manualmente","enviado","cancelado"];
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","no-store");
 if(!authorized(req))return res.status(401).json({erro:"Acesso administrativo não autorizado"});
 try{
 if(req.method==="GET"){
 const pedidos=[];let cursor="0",limit=0;
 if(redisOn())do{const r=await redis("SCAN",cursor,"MATCH","c011:pedido:*","COUNT",100);cursor=String(r[0]);const keys=r[1]||[];if(keys.length){const records=await redis("MGET",...keys);for(const v of records)if(v)pedidos.push(JSON.parse(v));}limit++;}while(cursor!=="0"&&limit<10);
 pedidos.sort((a,b)=>b.criado.localeCompare(a.criado));
 return res.status(200).json({catalogo,pedidos,parcial:cursor!=="0",storage:redisOn(),ia:!!(redisOn()&&process.env.OPENAI_API_KEY&&process.env.OPENAI_MODEL)});
 }
 if(req.method==="POST"){
 if(!redisOn())return res.status(503).json({erro:"Armazenamento não configurado"});
 const {id,status}=req.body||{};
 if(!/^c011-[a-f0-9]{32}$/.test(String(id))||!allowed.includes(status))return res.status(400).json({erro:"Pedido ou status inválido"});
 const script="local v=redis.call('GET',KEYS[1]); if not v then return 0 end; local o=cjson.decode(v); o.status=ARGV[1]; o.atualizado=ARGV[2]; redis.call('SET',KEYS[1],cjson.encode(o),'KEEPTTL'); return 1";
 if(await redis("EVAL",script,1,"c011:pedido:"+id,status,new Date().toISOString())!==1)return res.status(404).json({erro:"Pedido não encontrado"});
 return res.status(200).json({ok:true});
 }
 return res.status(405).json({erro:"Método não permitido"});
 }catch{return res.status(503).json({erro:"Dados indisponíveis"});}
};