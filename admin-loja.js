(()=>{let token="",catalogo=[];const $=id=>document.getElementById(id),fmt=n=>(n/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}),node=(tag,t)=>{const x=document.createElement(tag);x.textContent=t;return x;};const statuses={aguardando_pagamento:"Aguardando pagamento",confirmado_automaticamente:"Confirmado pelo Mercado Pago",pagamento_nao_concluido:"Pagamento não concluído",revisar_estorno:"Revisar estorno",divergente:"Conferir divergência",aguardando_conferencia:"Aguardando conferência",confirmado_manualmente:"Confirmado manualmente",enviado:"Enviado",cancelado:"Cancelado"};async function api(body){const r=await fetch("/api/administracao",{method:body?"POST":"GET",cache:"no-store",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw Error(d.erro||"Falha");return d;}function products(){const q=$("search").value.toLowerCase();$("products").replaceChildren(...catalogo.filter(p=>(p.nome+" "+p.marca).toLowerCase().includes(q)).map(p=>node("article",p.nome+" — "+p.marca+" • "+(p.esgotado?"ESGOTADO • ":"")+fmt(p.pix)+" no Pix • "+p.tamanhos.join(", "))));}async function load(){const d=await api();catalogo=d.catalogo;$("config").textContent="Registro: "+(d.storage?"ativo":"não configurado")+" | IA: "+(d.ia?"configurada":"modo local")+(d.parcial?" | Lista parcial":"")+(d.storageError?" | Consulta de pedidos temporariamente indisponível":"");$("metrics").textContent=(d.test?"AMBIENTE DE TESTE · ":"")+d.pedidos.length+" registros recuperados · "+fmt(d.pedidos.filter(x=>["confirmado_manualmente","confirmado_automaticamente","enviado"].includes(x.status)).reduce((n,x)=>n+x.totalCent,0))+" marcados como confirmados";const rows=d.pedidos.map(o=>{const a=node("article","");a.append(node("strong",o.id+" · "+fmt(o.totalCent)),node("p",new Date(o.criado).toLocaleString("pt-BR")+" · "+o.itens.map(i=>i.nome+" "+i.tamanho+(i.brinde?" (brinde)":"")).join("; ")));const label=node("label","Status "),s=document.createElement("select");for(const [k,v] of Object.entries(statuses).filter(([k])=>o.method?(k===o.status||(!d.test&&o.status==="confirmado_automaticamente"&&k==="enviado")):["aguardando_conferencia","confirmado_manualmente","enviado","cancelado"].includes(k))){const opt=node("option",v);opt.value=k;s.append(opt);}s.value=o.status;const b=node("button","Salvar status");b.onclick=async()=>{if(s.value==="confirmado_manualmente"&&!confirm("Você conferiu o pagamento no banco?"))return;b.disabled=true;try{await api({id:o.id,status:s.value});await load();$("msg").textContent="Status atualizado.";}catch(e){$("msg").textContent=e.message;}finally{b.disabled=false;}};label.append(s);a.append(label,b);if(o.method){b.disabled=d.test||o.status!=="confirmado_automaticamente";a.append(node("p","Mercado Pago · "+o.method));if(o.cliente){const c=o.cliente;a.append(node("p",c.nome+" | "+c.tel+" | "+c.mail),node("p",c.rua+", "+c.num+" · "+c.bairro+" · "+c.uf+" · CEP "+c.cep+" "+(c.complemento||"")));}}return a;});$("orders").replaceChildren(...(rows.length?rows:[node("p",d.storageError?"Não foi possível consultar todos os pedidos; não significa que não existam vendas. Tente atualizar.":d.storage?"Nenhum registro encontrado.":"Configure Redis para receber referências.")]));products();$("login").hidden=true;$("content").hidden=false;}$("auth").onsubmit=async e=>{e.preventDefault();token=$("secret").value;$("secret").value="";try{await load();$("msg").textContent="";}catch(e){token="";$("msg").textContent=e.message;}};$("refresh").onclick=()=>load().catch(e=>$("msg").textContent=e.message);$("logout").onclick=()=>{token="";catalogo=[];$("orders").replaceChildren();$("products").replaceChildren();$("metrics").textContent="";$("config").textContent="";$("content").hidden=true;$("login").hidden=false;$("msg").textContent="Sessão encerrada.";};$("search").oninput=products;
const content=$("content"),sections=Array.from(content.querySelectorAll(":scope > section"));
const nav=node("nav","");nav.className="row";nav.setAttribute("aria-label","Abas administrativas");
const activity=node("section","");activity.hidden=true;activity.append(node("h2","Atividade da loja"),node("small","Somente sessões com consentimento. Eventos por até 7 dias; totais diários por até 30 dias. Sessões não equivalem a pessoas únicas. Não inclui IP, identificação ou dados digitados."));
const refreshActivity=node("button","Atualizar atividade"),overview=node("p",""),dailyList=node("div",""),topList=node("div",""),eventList=node("div",""),filterLabel=node("label","Filtrar por sessão "),sessionFilter=document.createElement("select");
refreshActivity.type="button";filterLabel.append(sessionFilter);
activity.append(refreshActivity,overview,dailyList,topList,filterLabel,eventList);content.prepend(nav);content.append(activity);nav.append($("refresh"),$("logout"));
const labels={visita:"Visitou página",produto:"Viu produto",adicionou:"Adicionou ao carrinho",removeu:"Removeu do carrinho",carrinho:"Abriu carrinho",dados:"Iniciou dados de entrega",pagamento:"Chegou ao pagamento",iniciou_pagamento:"Iniciou cobrança",busca:"Usou busca",combo:"Abriu promoção"};
const pageLabels={inicio:"Início",catalogo:"Catálogo",camisas:"Camisetas",tenis:"Tênis",bones:"Bonés",jaquetas:"Jaquetas",calcas:"Calças",bermudas:"Bermudas",meias:"Meias",conjuntos:"Conjuntos",carrinho:"Carrinho"};
let lastEvents=[],activityLoading=false;
function metric(label,value){const a=node("article","");a.append(node("small",label),node("strong",String(value??0)));a.style.cssText="flex:1 1 125px;min-width:120px";return a;}
function renderActivity(d){
 const today=d.daily?.[0];
 overview.textContent=(d.active??0)+" sessões ativas nos últimos 2 minutos • atualizado às "+new Date().toLocaleTimeString("pt-BR",{timeZone:"America/Sao_Paulo"});
 const activeList=node("p",(d.activeSessions||[]).map(x=>"Sessão "+x.session.slice(0,12)+" ("+new Date(x.lastSeen).toLocaleTimeString("pt-BR",{timeZone:"America/Sao_Paulo"})+")").join(" • ")||"Nenhuma sessão ativa detectada.");
 const cards=node("div","");cards.className="row";cards.style.flexWrap="wrap";
 cards.append(metric("Sessões hoje",today?.sessions),metric("Páginas abertas hoje",today?.visits),metric("Produtos vistos hoje",today?.products),metric("Adições ao carrinho",today?.cartAdds),metric("Tentativas de pagar",today?.checkout));
 const heading=node("h3","Visitas por dia (horário de Brasília)");
 const scroll=node("div","");scroll.style.overflowX="auto";const table=document.createElement("table");table.style.cssText="width:100%;border-collapse:collapse;min-width:440px;text-align:left";
 const head=table.createTHead().insertRow();for(const label of ["Data","Sessões","Páginas","Produtos","Carrinho","Pagamento"]){const th=node("th",label);th.style.padding="8px";head.append(th);}
 const tbody=table.createTBody();for(const day of d.daily||[]){const tr=tbody.insertRow(),display=day.date.split("-").reverse().join("/");for(const val of [display,...(day.tracked?[day.sessions,day.visits,day.products,day.cartAdds,day.checkout]:["—","—","—","—","—"])]){const td=tr.insertCell();td.textContent=String(val);td.style.cssText="padding:8px;border-top:1px solid #ddd";}}
 scroll.append(table);dailyList.replaceChildren(node("h3","Sessões recentes (até 25)"),activeList,cards,heading,scroll,node("small","— = sem contagem consolidada. O histórico começa na atualização do painel."));
 const lists=node("div","");lists.className="row";lists.style.flexWrap="wrap";
 for(const [title,data] of [["Páginas mais vistas hoje",today?.topPages],["Produtos mais vistos hoje",today?.topProducts]]){
 const block=node("article","");block.style.flex="1 1 240px";block.append(node("h3",title));for(const item of data||[])block.append(node("p",(pageLabels[item.name]||item.name)+" · "+item.count));if(!data?.length)block.append(node("p","Nenhuma visualização registrada."));lists.append(block);}
 topList.replaceChildren(lists,node("small",d.sessions+" sessões nos registros recentes; "+(d.limited?"parte dos eventos anteriores pode ter sido descartada pelo limite diário.":"eventos recentes disponíveis.")));
 lastEvents=d.events||[];
 const selected=sessionFilter.value,ids=[...new Set(lastEvents.map(e=>e.session))];
 const all=node("option","Todas as sessões");all.value="";sessionFilter.replaceChildren(all,...ids.map(id=>{const o=node("option","Sessão "+id.slice(0,12));o.value=id;return o;}));if(ids.includes(selected))sessionFilter.value=selected;
 renderEvents();
}
function renderEvents(){
 const list=lastEvents.filter(e=>!sessionFilter.value||e.session===sessionFilter.value);
 eventList.replaceChildren(node("h3","Últimos eventos (até 300)"),...list.map(e=>{const a=node("article","");a.append(node("strong",labels[e.event]||e.event),node("p",new Date(e.at).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})+" • Sessão "+e.session.slice(0,12)+" • "+(pageLabels[e.page]||e.page)+(e.name?" • "+e.name:"")+(Number.isInteger(e.count)?" • "+e.count+" itens":"")+(e.method?" • "+e.method:"")));return a;}));
 if(!list.length)eventList.append(node("p","Nenhuma atividade consentida registrada neste filtro."));
}
sessionFilter.onchange=renderEvents;
async function analytics(){const current=token;if(!current||activityLoading)return;activityLoading=true;refreshActivity.disabled=true;try{const r=await fetch("/api/atividade",{cache:"no-store",headers:{Authorization:"Bearer "+current}}),d=await r.json();if(current!==token)return;if(!r.ok)throw Error(d.erro||"Falha");renderActivity(d);}catch(e){if(current===token){overview.textContent=e.message;dailyList.replaceChildren();topList.replaceChildren();eventList.replaceChildren();}}finally{activityLoading=false;refreshActivity.disabled=false;}}
setInterval(()=>{if(token&&!activity.hidden&&document.visibilityState==="visible")analytics();},20000);
const tabs=[["Pedidos",sections[0]],["Catálogo",sections[1]],["Atividade",activity]];
function showTab(i){tabs.forEach(([_,s],j)=>s.hidden=i!==j);Array.from(nav.querySelectorAll("[data-tab]")).forEach((b,j)=>b.setAttribute("aria-pressed",String(i===j)));if(i===2)analytics();}
tabs.forEach(([label],i)=>{const b=node("button",label);b.type="button";b.dataset.tab=i;b.onclick=()=>showTab(i);nav.append(b);});
refreshActivity.onclick=analytics;showTab(0);
const oldLogout=$("logout").onclick;$("logout").onclick=()=>{oldLogout();overview.textContent="";lastEvents=[];sessionFilter.replaceChildren();dailyList.replaceChildren();topList.replaceChildren();eventList.replaceChildren();showTab(0);};

const pollInfo=node("p","");pollInfo.setAttribute("role","status");sections[0].insertBefore(pollInfo,$("orders"));
let polling=false,tick=0;
async function syncPayments(){
 if(!token||polling||document.visibilityState!=="visible")return;
 const current=token;polling=true;try{
 const r=await fetch("/api/mp-reconcile",{method:"POST",cache:"no-store",headers:{Authorization:"Bearer "+current}});
 const d=await r.json();if(current!==token)return;
 if(!r.ok)throw Error(d.erro||"Consulta indisponível");
 pollInfo.textContent="Pagamentos consultados: "+d.checked+" · "+new Date().toLocaleTimeString("pt-BR")+(d.retry?" · "+d.retry+" serão consultados novamente":"");
 if(d.checked&&current===token)await load();
 }catch(e){if(current===token)pollInfo.textContent="Consulta automática: "+e.message;}finally{polling=false;}
}
$("auth").addEventListener("submit",()=>{clearInterval(tick);tick=setInterval(syncPayments,60000);setTimeout(syncPayments,1500);});
$("refresh").addEventListener("click",syncPayments);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")syncPayments();});
$("logout").addEventListener("click",()=>{clearInterval(tick);pollInfo.textContent="";});
})();