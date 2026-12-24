const {ready,mode,create}=require("../lib/mercadopago");
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","no-store");
 if(req.method==="GET")return res.status(200).json({enabled:ready(),test:mode()==="test"});
 if(req.method!=="POST")return res.status(405).json({erro:"Método não permitido"});
 if(!ready())return res.status(503).json({erro:"Checkout Mercado Pago ainda indisponível."});
 try{const o=await create(req);return res.status(200).json({id:o.id,url:o.checkoutUrl,totalCent:o.totalCent,test:mode()==="test"});}
 catch(e){const allowed=[400,409,429].includes(e.http);if(!allowed)console.warn("mp-checkout",e.http||"",e.code||"");return res.status(allowed?e.http:502).json({erro:allowed?e.message:"Não foi possível criar a cobrança. Tente novamente sem pagar duas vezes."});}
};
