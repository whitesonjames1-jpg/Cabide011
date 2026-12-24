"use strict";
const {authorized}=require("../lib/assistente");
const {ready,mode}=require("../lib/mercadopago");
const {allowedCron,reconcile}=require("../lib/mp-reconcile");
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="GET"&&req.method!=="POST")return res.status(405).end();
 if(req.method==="GET"?(!allowedCron(req)||mode()!=="live"):!authorized(req))return res.status(401).end();
 if(!ready())return res.status(503).json({erro:"Consulta automática ainda indisponível."});
 try{const result=await reconcile();return res.status(200).json({ok:true,...result});}
 catch{console.warn("mp-reconcile unavailable");return res.status(503).json({erro:"Não foi possível atualizar os pagamentos."});}
};
