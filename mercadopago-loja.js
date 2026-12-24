/* Checkout Pro: cartão somente no Mercado Pago; valores recalculados no servidor. */
(()=>{
"use strict";
const by=id=>document.getElementById(id);
const options=by("mpOptions"),message=by("mpMessage"),button=by("mpContinue");
if(!options||!message||!button)return;
let enabled=false,test=true,busy=false;
const methods=[["pix","Pix","Desconto exclusivo do Pix"],["credito","Cartão de crédito","Parcelamento conforme o Mercado Pago"],["debito","Cartão de débito","Cartões compatíveis"]];
let selected="pix";
function totals(){
 const totalPix=Math.round(somaPix()*100);
 const full=cart.reduce((n,c)=>n+(c.brinde?0:centavos(c.i)),0);
 return {pix:totalPix,credito:full,debito:full};
}
function render(){
 options.replaceChildren();
 for(const [id,label,detail] of methods){
  const wrap=document.createElement("label"),radio=document.createElement("input"),name=document.createElement("strong"),desc=document.createElement("small");
  wrap.className="full pay-method";wrap.style.cssText="cursor:pointer;display:flex;align-items:center;gap:12px";
  radio.type="radio";radio.name="mp-method";radio.value=id;radio.checked=selected===id;radio.style.width="auto";
  name.textContent=label+" — "+R(totals()[id]/100);desc.textContent=detail;
  const col=document.createElement("span");col.style.display="grid";col.append(name,desc);wrap.append(radio,col);options.append(wrap);
  radio.onchange=()=>{selected=id;render()};
 }
 button.disabled=!enabled||busy||cart.length===0;
 message.textContent=test?"Ambiente de teste — use apenas dados fictícios e cartões de teste; não há cobrança real.":enabled?"Você será redirecionado para o Mercado Pago.":"Pagamento indisponível no momento.";
}
const original=by("dados").onsubmit;by("dados").onsubmit=e=>{original.call(by("dados"),e);render()};
render();
fetch("/api/mp-checkout",{cache:"no-store"}).then(r=>r.json()).then(d=>{enabled=d.enabled===true;test=d.test===true;render();if(!enabled)message.textContent="Checkout ainda indisponível. Nenhuma cobrança foi criada.";}).catch(()=>{enabled=false;message.textContent="Pagamento indisponível. Tente novamente mais tarde.";});
function client(){
 const fields={nome:"cli",tel:"tel",mail:"mail",cpf:"cpf",cep:"cep",uf:"uf",bairro:"bairro",rua:"rua",num:"num",complemento:"complemento"};
 return Object.fromEntries(Object.entries(fields).map(([k,id])=>[k,by(id).value.trim()]));
}
async function attempt(payload){
 const bytes=new TextEncoder().encode(JSON.stringify(payload)),hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),n=>n.toString(16).padStart(2,"0")).join("");
 let last;try{last=JSON.parse(sessionStorage.getItem("c011-mp-attempt")||"null")}catch{}
 if(last&&last.hash===hash&&/^c011-[a-f0-9]{32}$/.test(last.id))return last.id;
 const id="c011-"+crypto.randomUUID().replace(/-/g,"");
 try{sessionStorage.setItem("c011-mp-attempt",JSON.stringify({id,hash}))}catch{}
 return id;
}
button.onclick=async()=>{
 if(busy||!enabled||!cart.length)return;
 confere();if(!by("dados").reportValidity()){vai(1);return;}
 busy=true;button.disabled=true;message.textContent="Gerando pagamento seguro…";
 try{
  const method=selected,body={method,itens:cart.map(({i,t,grupo,tipo,brinde})=>({i,t,grupo,tipo,brinde})),cliente:client()};
  const expected=totals()[method];body.id=await attempt(body);
  const r=await fetch("/api/mp-checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const j=await r.json();if(!r.ok)throw Error(j.erro||"Pagamento indisponível.");
  if(j.totalCent!==expected)throw Error("O valor do pedido mudou. Confira o carrinho antes de pagar.");
  const url=new URL(j.url);
  if(url.protocol!=="https:"||!(url.hostname==="mercadopago.com.br"||url.hostname.endsWith(".mercadopago.com.br")))throw Error("Endereço de pagamento inválido.");
  location.assign(url.href);
 }catch(e){message.textContent=e.message||"Não foi possível criar a cobrança. Tente novamente.";busy=false;button.disabled=false;}
};
})();
