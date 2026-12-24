const {ID,ready,load,mp,sync,signature}=require("../lib/mercadopago");
module.exports=async(req,res)=>{
 if(req.method!=="POST")return res.status(405).end();
 if(!ready()||!process.env.MP_WEBHOOK_SECRET)return res.status(503).end();
 if(!signature(req))return res.status(401).end();
 try{
 const remote=await mp("/v1/orders/"+encodeURIComponent(req.query["data.id"]));
 if(!ID.test(String(remote.external_reference)))return res.status(200).json({ok:true});
 const record=await load(remote.external_reference);
 if(!record)return res.status(200).json({ok:true});
 if(!record.mpId)return res.status(503).end(); // a criação ainda pode estar gravando a referência
 if(record.mpId!==remote.id)return res.status(409).end();
 await sync(record,remote);
 return res.status(200).json({ok:true});
 }catch{return res.status(503).end();}
};
