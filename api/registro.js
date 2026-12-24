const {checkout,redisOn,redis,quota}=require("../lib/assistente");
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST")return res.status(405).json({erro:"Método não permitido"});
 if(!redisOn())return res.status(503).json({erro:"Registro indisponível. Seu Pix continua manual."});
 const id=req.body?.id;
 if(typeof id!=="string"||!/^c011-[a-f0-9]{32}$/.test(id))return res.status(400).json({erro:"Referência inválida"});
 let order;try{order=checkout(req.body.itens)}catch{return res.status(400).json({erro:"Carrinho inválido"});}
 try{
 if(!await quota(req,"pedido",8,500))return res.status(429).json({erro:"Aguarde antes de tentar novamente."});
 const existing=await redis("GET","c011:pedido:"+id);
 if(existing){const old=JSON.parse(existing);if(JSON.stringify(old.itens.map(i=>[i.id,i.tamanho,i.brinde]))!==JSON.stringify(order.itens.map(i=>[i.id,i.tamanho,i.brinde]))||old.totalCent!==order.totalCent)return res.status(409).json({erro:"Referência já usada"});return res.status(200).json({id,status:old.status});}
 const record={id,...order,status:"aguardando_conferencia",criado:new Date().toISOString()};
 const saved=await redis("SET","c011:pedido:"+id,JSON.stringify(record),"NX","EX",60*60*24*30);
 if(saved!=="OK")return res.status(409).json({erro:"Tente novamente."});
 return res.status(201).json({id,status:record.status});
 }catch{return res.status(503).json({erro:"Registro indisponível. Seu Pix continua manual."});}
};