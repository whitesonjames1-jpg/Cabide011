"use strict";
// Read-only availability check. Never creates an order or returns credentials or account data.
const {quota,redisOn}=require("../lib/assistente");
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="GET")return res.status(405).json({error:"Método não permitido"});
 if(process.env.VERCEL_ENV!=="production"||!process.env.MP_ACCESS_TOKEN||!redisOn())return res.status(503).json({available:false});
 try{
  if(!await quota(req,"mp-capabilities",4,30))return res.status(429).json({available:false});
  const r=await fetch("https://api.mercadopago.com/v1/payment_methods",{method:"GET",headers:{Authorization:"Bearer "+process.env.MP_ACCESS_TOKEN,Accept:"application/json"},signal:AbortSignal.timeout(6500)});
  if(!r.ok)return res.status(502).json({available:false});
  const ms=await r.json();
  if(!Array.isArray(ms))return res.status(502).json({available:false});
  const active=m=>m.status!=="inactive";
  const methods={pix:ms.some(m=>active(m)&&m.id==="pix"&&m.payment_type_id==="bank_transfer"),credito:ms.some(m=>active(m)&&m.payment_type_id==="credit_card"),debito:ms.some(m=>active(m)&&m.payment_type_id==="debit_card")};
  res.setHeader("Cache-Control","public, s-maxage=300");
  return res.status(200).json({available:true,methods,environment:"production"});
 }catch{return res.status(503).json({available:false});}
};
