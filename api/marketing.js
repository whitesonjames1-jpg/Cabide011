"use strict";
const {authorized,catalogo,redisOn}=require("../lib/assistente");
const m=require("../lib/marketing");
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","no-store");
 if(!authorized(req))return res.status(401).json({erro:"Acesso administrativo não autorizado."});
 try{
  if(req.method==="GET"){
   if(req.query?.view==="metrics")return res.status(200).json({metrics:m.socialKey()?await m.metrics():null});
   let social=null,history=[],storageError=false;
   if(m.socialKey())try{social=await m.connection();}catch{}
   try{history=await m.history();}catch{storageError=true;}
   return res.status(200).json({ai:!!m.aiConfig()&&redisOn(),publish:m.publishEnabled(),social,history,storageError,products:catalogo.filter(p=>!p.esgotado).map(p=>({id:p.id,nome:p.nome,marca:p.marca}))});
  }
  if(req.method!=="POST")return res.status(405).json({erro:"Método não permitido."});
  const b=req.body||{};
  if(b.action==="draft"){
   const d=await m.createDraft(req,b.topic,b.platform,b.productId);
   return d?res.status(200).json(d):res.status(400).json({erro:"Selecione uma oferta ou produto disponível."});
  }
  if(b.action==="schedule"){
   const input=m.validateSubmission(b);
   if(!input)return res.status(400).json({erro:"Revise o anúncio: foto JPEG, legenda, destino, confirmação e horário entre 15 minutos e 14 dias."});
   try{const result=await m.schedule(input);return res.status(200).json(result);}catch(e){return res.status(409).json({erro:["Envio desligado ou armazenamento não configurado.","Conta comercial não confirmada. Confira a conexão.","Cota gratuita indisponível ou não confirmada.","Limite ou anúncio repetido. Até 4 agendamentos por rede por mês e 1 por dia."].includes(e.message)?e.message:"Não foi possível verificar a conexão/cota. Nenhum novo envio deve ser tentado até conferir o histórico."});}
  }
  return res.status(400).json({erro:"Ação inválida."});
 }catch{return res.status(503).json({erro:"Marketing temporariamente indisponível."});}
};
