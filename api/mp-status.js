const {ID,ready,load,mp,sync}=require("../lib/mercadopago");
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="GET")return res.status(405).end();
 if(!ready())return res.status(503).json({erro:"Consulta indisponível."});
 const id=req.query?.pedido;if(typeof id!=="string"||!ID.test(id))return res.status(400).json({erro:"Referência inválida"});
 try{
 let o=await load(id);if(!o)return res.status(404).json({erro:"Pedido não encontrado."});
 if(o.mpId)o=await sync(o,await mp("/v1/orders/"+encodeURIComponent(o.mpId)));
 return res.status(200).json({id:o.id,totalCent:o.totalCent,status:o.status,test:o.environment==="test",...(o.status==="aguardando_pagamento"&&o.checkoutUrl?{url:o.checkoutUrl}:{})});
 }catch{return res.status(502).json({erro:"Não foi possível verificar o status. Não pague novamente."});}
};
