"use strict";
const $=id=>document.getElementById(id);
const pedido=new URLSearchParams(location.search).get("pedido");
let timer,attempts=0,busy=false;
const messages={
 aguardando_pagamento:["Aguardando pagamento","Seu pedido ainda não foi confirmado. Se você já pagou, aguarde e não faça outro pagamento."],
 confirmado_automaticamente:["Pagamento confirmado","O Mercado Pago confirmou o pagamento do seu pedido."],
 enviado:["Pedido enviado","Seu pedido foi marcado como enviado."],
 pagamento_nao_concluido:["Pagamento não concluído","A cobrança não foi concluída. Confira o status no Mercado Pago antes de tentar novamente."],
 revisar_estorno:["Pagamento em revisão","O pedido precisa de revisão, pois houve reembolso ou contestação."],
 divergente:["Pagamento em conferência","Encontramos uma divergência. Entre em contato com a loja e não pague novamente."]
};
async function verify(){
 if(busy)return;busy=true;clearTimeout(timer);$("continuar").hidden=true;
 if(!/^c011-[a-f0-9]{32}$/.test(pedido||"")){$("titulo").textContent="Referência inválida";$("mensagem").textContent="Não foi possível identificar o pedido.";busy=false;return}
 $("ref").textContent="Pedido: "+pedido;
 try{
 const r=await fetch("/api/mp-status?pedido="+encodeURIComponent(pedido),{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.erro);
 const [title,msg]=messages[d.status]||messages.aguardando_pagamento;
 $("titulo").textContent=title+(d.test?" (teste)":"");$("mensagem").textContent=msg;
 $("valor").textContent=(d.totalCent/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
 if(d.status==="aguardando_pagamento"&&d.url){const u=new URL(d.url);if(u.protocol==="https:"&&(u.hostname==="mercadopago.com.br"||u.hostname.endsWith(".mercadopago.com.br"))){$("continuar").href=u.href;$("continuar").hidden=false;}}
 if(d.status==="aguardando_pagamento"&&++attempts<10)timer=setTimeout(verify,6000);
 }catch(e){$("mensagem").textContent=e.message||"Consulta indisponível. Não pague novamente.";if(++attempts<10)timer=setTimeout(verify,10000)}
 finally{busy=false}
}
$("verificar").onclick=()=>{attempts=0;verify()};verify();
