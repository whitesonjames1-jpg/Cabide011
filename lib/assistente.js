const catalogo = require("./assistente-catalogo.json");
const crypto = require("node:crypto");
const promos={quatro:{n:4,off:40,tipo:"camiseta",gift:true},dupla:{n:2,off:30,tipo:"camiseta"},tenis:{n:2,off:25,tipo:"tenis"}};
const faq="Pix e cartões compatíveis via Mercado Pago; confirmação após verificação na API oficial. Descontos exclusivos do Pix. Se já pagou, não pague novamente. Frete incluído; prazo depende do endereço e deve ser combinado com atendimento. Compare medidas antes de pagar. Quatro camisetas + tênis grátis: 40% sobre preço cheio das camisetas; dupla de camisetas 30%; dupla de tênis 25%; avulsos 20%; ofertas não acumulam. Tênis não inclui chinelo. Produtos marcados esgotado=true não estão disponíveis para compra ou como brinde. Não prometa disponibilidade futura, prazo, autenticidade ou pagamento confirmado.";
const fmt=n=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(n/100);
const norm=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const privateText=s=>/[^\s@]+@[^\s@]+\.[^\s@]+|(?:\d[\s().-]*){8,}|(?:cpf|senha|chave pix|cartão|endereço)\s*[:=]/i.test(s);
function answer(q){
 const t=norm(q);
 if(/pedido|rastre|comprovante|ja paguei|confirm/.test(t))return "A confirmação é feita pelo Mercado Pago. Se já pagou, não pague novamente. Consulte o status na página do pedido e procure o atendimento se precisar.";
 if(/promo|combo|brinde|desconto/.test(t))return "No Pix: 4 camisetas com 40% de desconto sobre o preço cheio e 1 tênis grátis à escolha; 2 camisetas com 30%; 2 tênis com 25%; peças avulsas com 20%. As ofertas não acumulam.";
 if(/frete|entrega|prazo/.test(t))return "O frete está incluído. O prazo depende do endereço e deve ser combinado com o atendimento.";
 if(/pix|cartao|parcel/.test(t))return "A loja aceita Pix e cartões de crédito e débito compatíveis pelo Mercado Pago. Os descontos anunciados são exclusivos do Pix.";
 if(/troca|defeito|devolver|desist/.test(t))return "Consulte as dúvidas frequentes da loja e contate o atendimento para solicitar troca ou devolução.";
 const words=t.split(/\W+/).filter(x=>x.length>2);
 const matches=catalogo.map(p=>({p,score:words.filter(w=>norm(p.nome+" "+p.marca+" "+p.categoria).includes(w)).length})).filter(x=>x.score).sort((a,b)=>b.score-a.score).slice(0,5).map(x=>x.p);
 if(matches.length)return matches.map(p=>p.nome+" — "+p.marca+": "+(p.esgotado?"Esgotado no momento.":fmt(p.pix)+" no Pix. Tamanhos anunciados: "+p.tamanhos.join(", "))).join("\n")+"\nConfirme disponibilidade com o atendimento.";
 if(/tamanho|medida/.test(t))return "Compare as medidas de uma peça que veste bem com as do produto. Peça as medidas ao atendimento antes de pagar.";
 return "Posso explicar promoções, formas de pagamento, frete e produtos do catálogo. Qual peça ou oferta você quer conhecer?";
}
const redisConfig=()=>({url:process.env.UPSTASH_REDIS_REST_URL||process.env.KV_REST_API_URL,token:process.env.UPSTASH_REDIS_REST_TOKEN||process.env.KV_REST_API_TOKEN});
const redisOn=()=>{const c=redisConfig();return !!(c.url&&c.token)};
async function redis(...command){const {url,token}=redisConfig();if(!url||!token)throw Error("storage unavailable");const r=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(command),signal:AbortSignal.timeout(4000)});const j=await r.json();if(!r.ok||j.error)throw Error("storage failure");return j.result;}
async function quota(req,kind,perMinute,perDay){
 const ip=String(req.headers["x-vercel-forwarded-for"]||req.headers["x-real-ip"]||"unknown").split(",")[0].trim();
 const key=crypto.createHash("sha256").update(ip).digest("hex").slice(0,20);
 const day=new Date().toISOString().slice(0,10);const minute=Math.floor(Date.now()/60000);
 const script="local a=redis.call('INCR',KEYS[1]); if a==1 then redis.call('EXPIRE',KEYS[1],120) end; if a>tonumber(ARGV[1]) then return 0 end; local b=redis.call('INCR',KEYS[2]); if b==1 then redis.call('EXPIRE',KEYS[2],172800) end; if b>tonumber(ARGV[2]) then return 0 end; return 1";
 return (await redis("EVAL",script,2,"c011:"+kind+":"+key+":"+minute,"c011:"+kind+":day:"+day,perMinute,perDay))===1;
}
function authorized(req){const secret=process.env.CABIDE_ADMIN_TOKEN;if(!secret||secret.length<32)return false;const a=Buffer.from(String(req.headers.authorization||"")),b=Buffer.from("Bearer "+secret);return a.length===b.length&&crypto.timingSafeEqual(a,b);}
function checkout(items){
 if(!Array.isArray(items)||!items.length||items.length>40)throw Error("Itens inválidos");
 let total=0;const groups=new Map();const out=[];
 const isTee=p=>/^Camiseta/i.test(p.nome),isShoe=p=>p.categoria==="Tênis e chinelos"&&!/^Chinelo/i.test(p.nome);
 for(const item of items){const p=catalogo[item?.i];if(!Number.isInteger(item?.i)||!p||!p.tamanhos.includes(item.t))throw Error("Item ou tamanho inválido");if(p.esgotado)throw Error("Produto esgotado");
 const entry={id:p.id,nome:p.nome,marca:p.marca,tamanho:item.t,brinde:item.brinde===true};out.push(entry);
 if(!item.grupo){if(entry.brinde||item.tipo)throw Error("Brinde inválido");total+=p.pix;continue;}
 if(!/^combo-\d{1,8}$/.test(item.grupo)||!Object.hasOwn(promos,item.tipo))throw Error("Combo inválido");
 if(!groups.has(item.grupo))groups.set(item.grupo,{tipo:item.tipo,items:[]});
 const g=groups.get(item.grupo);if(g.tipo!==item.tipo)throw Error("Combo inválido");g.items.push({p,brinde:entry.brinde});
 }
 for(const g of groups.values()){const c=promos[g.tipo],paid=g.items.filter(x=>!x.brinde),gift=g.items.filter(x=>x.brinde);
 if(paid.length!==c.n||gift.length!==(c.gift?1:0)||!paid.every(x=>c.tipo==="tenis"?isShoe(x.p):isTee(x.p))||!gift.every(x=>isShoe(x.p)))throw Error("Combo inválido");
 total+=Math.round(paid.reduce((n,x)=>n+x.p.cheio,0)*(100-c.off)/100);
 }
 return {itens:out,totalCent:total};
}
module.exports={catalogo,faq,answer,privateText,authorized,redisOn,redis,quota,checkout};