/* Storefront presentation. The original product array, promotion and Pix logic remain authoritative. */
(()=>{"use strict";
const by=id=>document.getElementById(id),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])),norm=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const image=(p,alt=p[0],lazy=true)=>p[5]?'<img '+(lazy?'loading="lazy" ':'')+'src="'+esc(p[5])+'" alt="'+esc(alt)+'">':'<div class="photo-empty"><strong>011</strong><small>ESGOTADO</small></div>';
// Produtos sem foto estão esgotados e não participam de compras nem combos.
for (const list of [CAMISETAS,TENIS]) for(let i=list.length-1;i>=0;i--) if(!PRODUTOS[list[i]][5]) list.splice(i,1);
for(let i=OFERTAS.length-1;i>=0;i--) if(!PRODUTOS[OFERTAS[i][0]][5]) OFERTAS.splice(i,1);
const rowPrice=p=>'<div class="price-row"><span class="pr">'+R(p[6])+'</span><small>no Pix</small><s>'+R(p[3])+'</s></div>';
const categoryKey=c=>Object.keys(CATS).find(k=>CATS[k]===c)||"catalogo";
const links=[["catalogo","Todos"],...Object.entries(CATS)];
const featured=()=>{const priorities=[NOVOS,NOVOS_CALCADOS,NOVOS+3,NOVOS_CALCADOS+1,NOVOS+1,NOVOS_CALCADOS+2];return [...new Set(priorities)].filter(i=>PRODUTOS[i]?.[5]).slice(0,4)};
const soldOutCard=(p,i)=>'<article class="p sold-out" data-product="'+i+'"><div class="ft sold-out-photo">'+image(p)+'</div><div class="card-body"><span class="product-brand">'+esc(p[1])+'</span><h3>'+esc(p[0])+'</h3><span class="stock-badge">ESGOTADO</span><p class="stock-note">Produto sem estoque no momento.</p><button type="button" class="go" disabled>Indisponível</button></div></article>';
const card=(p,i,{feature=false}={})=>!p[5]?soldOutCard(p,i):'<article class="'+(feature?'feature-card':'p')+'" data-product="'+i+'"><button type="button" data-quick="'+i+'" class="ft" aria-label="Ver detalhes de '+esc(p[0])+'">'+image(p)+'<span class="photo-zoom" aria-hidden="true">+</span></button>'+(!feature&&p[7]?.length>1?'<div class="thumbs" aria-label="Fotos de '+esc(p[0])+'">'+p[7].map((src,k)=>'<button type="button" data-thumb="'+k+'" aria-label="Foto '+(k+1)+'" aria-pressed="'+(k===0)+'"><img loading="lazy" src="'+esc(src)+'" alt=""></button>').join("")+'</div>':'')+'<div class="card-body"><span class="product-brand">'+esc(p[1])+'</span><h3>'+esc(p[0])+'</h3>'+rowPrice(p)+(feature?'<button type="button" class="go" data-quick="'+i+'">Ver produto ↗</button>':'<label for="t'+i+'">Tamanho</label><select id="t'+i+'" aria-label="Tamanho de '+esc(p[0])+'">'+p[4].split(" ").map(t=>'<option>'+esc(t)+'</option>').join("")+'</select><button class="go" data-add="'+i+'">Adicionar</button>')+'</div></article>';
let current="catalogo",pending=null,toastTimer;
const toast=message=>{const el=by("storeToast");el.textContent=message;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,2700)};
const categoryItems=()=>PRODUTOS.map((p,i)=>({p,i})).filter(({p})=>current==="catalogo"||p[2]===CATS[current]);
const filterSearch=()=>norm(by("catalogQuery").value.trim());
function filterOptions(){const list=categoryItems(),brand=by("filterBrand"),size=by("filterSize"),brands=[...new Set(list.map(({p})=>p[1]))].sort((a,b)=>a.localeCompare(b,"pt-BR")),sizes=[...new Set(list.flatMap(({p})=>p[4].split(" ")))];brand.innerHTML='<option value="">Todas</option>'+brands.map(b=>'<option value="'+esc(b)+'">'+esc(b)+'</option>').join("");size.innerHTML='<option value="">Todos</option>'+sizes.map(t=>'<option value="'+esc(t)+'">'+esc(t)+'</option>').join("")}
function renderCatalog(){const q=filterSearch(),brand=by("filterBrand").value,size=by("filterSize").value,order=by("sortProducts").value;let list=categoryItems().filter(({p})=>(!q||q.split(/\s+/).every(w=>norm([p[0],p[1],p[2],p[8]].join(" ")).includes(w)))&&(!brand||p[1]===brand)&&(!size||p[4].split(" ").includes(size)));if(order==="low")list.sort((a,b)=>a.p[6]-b.p[6]);else if(order==="high")list.sort((a,b)=>b.p[6]-a.p[6]);else if(order==="az")list.sort((a,b)=>a.p[0].localeCompare(b.p[0],"pt-BR"));else list.sort((a,b)=>Number(!!b.p[5])-Number(!!a.p[5])||a.i-b.i);by("grid").innerHTML=list.map(({p,i})=>card(p,i)).join("");by("productCount").textContent=list.length+" "+(list.length===1?"produto":"produtos")+(q?' para “'+by("catalogQuery").value.trim()+'”':'');by("emptyCatalog").hidden=list.length!==0;by("grid").hidden=list.length===0;}
function clearFilters(){by("catalogQuery").value="";by("filterBrand").value="";by("filterSize").value="";by("sortProducts").value="featured";renderCatalog();}
function updateNav(active){document.querySelectorAll(".desktop-nav a,#catalogTabs a").forEach(a=>{if((a.getAttribute("href")==="#"+active||a.dataset.seoCategory===active)&&a.id!=="navOfertas")a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});}
const oldRoute=rota;removeEventListener("hashchange",oldRoute);
rota=()=>{const k=location.hash.slice(1),isCat=k==="catalogo"||Object.hasOwn(CATS,k),isCart=k==="carrinho";by("home").hidden=isCat||isCart;by("cat").hidden=!isCat;by("cx").hidden=!isCart;document.body.className=isCat?"catalog-page":isCart?"cart-page":"inicio";carrinho();if(isCat){current=k;by("ct").textContent=k==="catalogo"?"Todos os produtos":CATS[k];by("catalogCrumb").textContent=k==="catalogo"?"Catálogo":CATS[k];by("catalogQuery").value=pending??"";pending=null;filterOptions();by("sortProducts").value="featured";renderCatalog();}updateNav(isCat?k:"");window.scrollTo(0,0);};
addEventListener("hashchange",rota);
by("catalogTabs").innerHTML=links.map(([k,c])=>'<a href="#'+k+'">'+esc(c)+'</a>').join("");
by("links").innerHTML=[["inicio","Início"],...links].map(([k,c])=>'<a href="#'+k+'">'+esc(c)+'</a>').join("");
by("catalogQuery").addEventListener("input",renderCatalog);["filterBrand","filterSize","sortProducts"].forEach(id=>by(id).addEventListener("change",renderCatalog));by("clearFilters").onclick=clearFilters;by("emptyClear").onclick=clearFilters;
by("grid").onclick=e=>{const b=e.target.closest("[data-thumb]");if(!b)return;const a=b.closest("[data-product]"),p=PRODUTOS[Number(a.dataset.product)],img=a.querySelector(".ft img");if(!img||!p[7]?.[Number(b.dataset.thumb)])return;img.src=p[7][Number(b.dataset.thumb)];a.querySelectorAll("[data-thumb]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));};
function categoryCards(){const keys=["tenis","camisas","calcas","jaquetas"],set=PRODUTOS.find(p=>p[0]==="Agasalho Nike Club Masculino preto"&&p[2]===CATS.conjuntos&&p[5]);const spotlight=set?'<a class="tile home-set-card" href="#conjuntos" aria-label="Ver '+esc(set[0])+' por '+esc(R(set[6]))+' no Pix"><div class="ft">'+image(set,set[0],false)+'</div><div class="home-set-copy"><span class="home-set-category">Conjuntos</span><h3>'+esc(set[0])+'</h3><div class="home-set-price">'+R(set[6])+' <small>no Pix</small></div><p>Jaqueta + calça · P ao GGG</p><span class="home-set-cta">Ver produto <span aria-hidden="true">↗</span></span></div></a>':"";by("tiles").innerHTML=spotlight+keys.map(k=>{const list=PRODUTOS.filter(p=>p[2]===CATS[k]),p=list.find(p=>p[5])||list[0];return '<a class="tile" href="#'+k+'"><div class="ft">'+(p?image(p):'<span class="ic">011</span>')+'</div><div class="tile-info"><span>'+esc(k==="camisas"?"Camisetas e camisas":CATS[k])+'</span><span aria-hidden="true">↗</span></div></a>'}).join("");}
categoryCards();by("featuredGrid").innerHTML=featured().map(i=>card(PRODUTOS[i],i,{feature:true})).join("");by("dealShirt").innerHTML=image(PRODUTOS[NOVOS],"");by("dealShoe").innerHTML=image(PRODUTOS[NOVOS_CALCADOS],"");
slide=n=>{atual=n;const [i,k,t]=OFERTAS[n],p=PRODUTOS[i];by("slide").innerHTML='<button class="ft" type="button" data-quick="'+i+'" aria-label="Detalhes de '+esc(p[0])+'">'+image(p)+'</button><div class="slide-copy"><span class="eyebrow">DESTAQUE</span><h3>'+esc(p[0])+'</h3><p>'+esc(p[1])+'</p>'+rowPrice(p)+'<a class="cta" href="#'+k+'">Ver coleção ↗</a></div>';by("pts").innerHTML=OFERTAS.map((o,i)=>'<button data-s="'+i+'" aria-label="Oferta '+(i+1)+'" aria-pressed="'+(i===n)+'" class="'+(i===n?"on":"")+'"></button>').join("");};slide(0);
by("pts").onclick=e=>{const b=e.target.closest("[data-s]");if(b)slide(Number(b.dataset.s));};
const search=by("searchDialog");by("searchOpen").onclick=()=>{if(!search.open)search.showModal();by("searchInput").focus()};by("searchClose").onclick=()=>search.close();by("searchSuggestions").innerHTML='<p class="eyebrow">BUSCAS RÁPIDAS</p><div class="suggestions">'+["Tênis branco","Dri-FIT","Camiseta preta","Boné","Jaqueta"].map(t=>'<button type="button" data-suggest="'+esc(t)+'">'+esc(t)+'</button>').join("")+'</div>';
function globalSearch(q){pending=String(q??"").trim();search.close();if(location.hash==="#catalogo"){current="catalogo";by("catalogQuery").value=pending;pending=null;filterOptions();renderCatalog();window.scrollTo(0,0);}else location.hash="catalogo";}
by("searchForm").onsubmit=e=>{e.preventDefault();globalSearch(by("searchInput").value);};by("searchSuggestions").onclick=e=>{const b=e.target.closest("[data-suggest]");if(b)globalSearch(b.dataset.suggest);};
const product=by("productDialog");let activeProduct=-1;
function openProduct(i){const p=PRODUTOS[i];if(!p||!p[5])return;activeProduct=i;const photos=p[7]?.length?p[7]:(p[5]?[p[5]]:[]);by("productDetails").innerHTML='<div class="quick-layout"><div><div class="quick-photo">'+image(p)+'</div>'+(photos.length>1?'<div class="quick-thumbs">'+photos.map((src,k)=>'<button type="button" aria-label="Foto '+(k+1)+'" aria-pressed="'+(k===0)+'" data-quick-thumb="'+k+'"><img src="'+esc(src)+'" alt=""></button>').join("")+'</div>':"")+'</div><div class="quick-info"><span class="product-brand">'+esc(p[1])+'</span><h3>'+esc(p[0])+'</h3>'+rowPrice(p)+''+(p[9]?'<p class="section-description">'+esc(p[9])+'</p>':'')+'<p class="section-description">Frete incluído. Escolha o tamanho e adicione o produto ao carrinho.</p><label for="quickSize">Tamanho</label><select id="quickSize">'+p[4].split(" ").map(t=>'<option>'+esc(t)+'</option>').join("")+'</select><button class="go" id="quickAdd">Adicionar ao carrinho</button><a class="section-link" href="#'+categoryKey(p[2])+'" id="quickCategory">Ver categoria ↗</a></div></div>';if(!product.open)product.showModal();by("quickAdd").onclick=()=>{cart.push({i:activeProduct,t:by("quickSize").value});carrinho();product.close();toast("Produto adicionado ao carrinho.");};by("quickCategory").onclick=()=>product.close();}
by("productClose").onclick=()=>product.close();
by("productDetails").onclick=e=>{const b=e.target.closest("[data-quick-thumb]");if(!b)return;const p=PRODUTOS[activeProduct],img=by("productDetails").querySelector(".quick-photo img");if(img&&p[7]?.[Number(b.dataset.quickThumb)]){img.src=p[7][Number(b.dataset.quickThumb)];by("productDetails").querySelectorAll("[data-quick-thumb]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));}};
document.addEventListener("click",e=>{const q=e.target.closest("[data-quick]");if(q){openProduct(Number(q.dataset.quick));return;}if(e.target.closest("[data-add]"))toast("Produto adicionado ao carrinho.");});
function jump(id){if(location.hash&&location.hash!=="#inicio"){location.hash="inicio";setTimeout(()=>by(id).scrollIntoView({behavior:"smooth"}),130);}else by(id).scrollIntoView({behavior:"smooth"});}
by("navOfertas").onclick=e=>{e.preventDefault();jump("ofertasNatal")};by("footerAjuda").onclick=e=>{e.preventDefault();jump("ajuda")};by("footerChat").onclick=()=>{const host=document.querySelector("#c011-assistente")||Array.from(document.querySelectorAll("aside")).find(x=>x.shadowRoot?.querySelector("#open"));const b=host?.shadowRoot?.querySelector("#open");if(b&&b.getAttribute("aria-expanded")!=="true")b.click();};
[search,product,by("nav")].forEach(d=>{d.addEventListener("click",e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();});});
// Links rastreáveis apontam para páginas reais; numa sessão de compra, mantenha o carrinho atual.
document.addEventListener("click",e=>{
  const a=e.target.closest("a[data-seo-category]");
  if(!a||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  const k=a.dataset.seoCategory;
  if(!Object.hasOwn(CATS,k))return;
  e.preventDefault();location.hash=k;
});
rota();
// Entrada de pesquisa: abrir exatamente o produto escolhido, sem iniciar cobrança.
const query=new URLSearchParams(location.search);
const selectedName=query.get("produto"),selectedBrand=query.get("marca");
if(selectedName&&selectedBrand){
  const i=PRODUTOS.findIndex(p=>p[0]===selectedName&&p[1]===selectedBrand&&p[5]);
  if(i>=0)openProduct(i);
}
})();
// Métricas opcionais: sem gravação de formulários, IP, identificação real ou pesquisa digitada.
(()=>{
 "use strict";
 const key="c011-analytics-choice",sessionKey="c011-analytics-session";
 const getChoice=()=>{try{return localStorage.getItem(key)}catch{return null}};
 const getCart=()=>typeof cart!=="undefined"?cart.map(c=>c.i):[];
 const page=()=>{const p=location.hash.slice(1);return ["catalogo","camisas","tenis","bones","jaquetas","calcas","bermudas","meias","conjuntos","carrinho"].includes(p)?p:"inicio"};
 let session=null,lastCart=getCart(),lastPage=null;
 function identify(){try{let s=sessionStorage.getItem(sessionKey);if(!/^v-[a-f0-9]{32}$/.test(s||"")){s="v-"+crypto.randomUUID().replace(/-/g,"");sessionStorage.setItem(sessionKey,s);}return s;}catch{return "v-"+crypto.randomUUID().replace(/-/g,"")}}
 function track(event,extra={}){if(getChoice()!=="yes")return;session=session||identify();fetch("/api/atividade",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({session,event,page:page(),...extra}),keepalive:true}).catch(()=>{});}
 function visit(){if(getChoice()!=="yes")return;const p=page();if(lastPage===p)return;lastPage=p;track("visita");if(p==="carrinho")track("carrinho",{count:getCart().length});}
 function compareCart(){const next=getCart();let a=[...lastCart],b=[...next];for(const i of a.slice()){const j=b.indexOf(i);if(j>=0){b.splice(j,1);a.splice(a.indexOf(i),1);}}for(const i of b)track("adicionou",{product:i,count:next.length});for(const i of a)track("removeu",{product:i,count:next.length});lastCart=next;}
 const box=document.createElement("aside");
 box.setAttribute("aria-label","Preferências de privacidade");box.style.cssText="position:fixed;bottom:16px;left:16px;right:16px;margin:auto;max-width:560px;background:#fffdf9;color:#24251e;padding:18px;border:1px solid #d4cbbd;border-radius:14px;box-shadow:0 8px 32px #0003;z-index:9999;display:none;font:14px system-ui";
 const title=document.createElement("strong");title.textContent="Sua privacidade";
 const message=document.createElement("p");message.textContent="Podemos usar métricas opcionais de navegação para melhorar a loja? Registramos páginas, produtos e etapas de compra em sessões sem nome por até 7 dias e totais diários por até 30 dias. Também contamos sessões recentes enquanto a página está visível. Não registramos IPs nas métricas, dados digitados nem cartões. Recusar não impede comprar.";
 const row=document.createElement("div");row.style.cssText="display:flex;flex-wrap:wrap;gap:8px";
 for(const [v,t] of [["no","Recusar"],["yes","Aceitar métricas"]]){const b=document.createElement("button");b.type="button";b.textContent=t;b.style.cssText="padding:10px 16px;border-radius:8px;border:1px solid #1b352a;background:"+(v==="yes"?"#1b352a;color:white":"#fff;color:#1b352a");b.onclick=()=>{try{localStorage.setItem(key,v);if(v==="no"){sessionStorage.removeItem(sessionKey);session=null;}else{lastPage=null;lastCart=getCart();visit();}}catch{}box.style.display="none";};row.append(b);}
 box.append(title,message,row);document.body.append(box);
 const preference=document.createElement("button");preference.type="button";preference.textContent="Preferências de privacidade";preference.style.cssText="display:block;margin:10px auto;border:0;background:transparent;color:inherit;text-decoration:underline;font:inherit";preference.onclick=()=>{box.style.display="block";};document.querySelector("footer")?.append(preference);
 if(getChoice()===null)box.style.display="block";else visit();
 addEventListener("hashchange",visit);
 function presence(){if(document.visibilityState==="visible")track("presenca");}
 document.addEventListener("visibilitychange",presence);
 setInterval(presence,45000);
 document.addEventListener("click",e=>{
  const el=e.target.closest("button");if(!el)return;
  if(el.hasAttribute("data-quick"))track("produto",{product:Number(el.dataset.quick)});
  if(el.id==="ir")setTimeout(()=>{if(!document.getElementById("dados")?.hidden)track("dados",{count:getCart().length})},0);
  if(el.id==="mpContinue"&&!el.disabled)track("iniciou_pagamento",{count:getCart().length,method:document.querySelector('input[name="mp-method"]:checked')?.value});
  if(["montar4","montar2","montarTenis"].includes(el.id))track("combo",{count:getCart().length});
  setTimeout(compareCart,0);
 },true);
 document.addEventListener("submit",e=>{if(e.target.id==="dados")setTimeout(()=>{if(document.getElementById("tit")?.textContent==="Forma de pagamento")track("pagamento",{count:getCart().length})},0);if(e.target.id==="searchForm")track("busca");},true);
})();
