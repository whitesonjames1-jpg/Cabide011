"use strict";
const crypto = require("node:crypto");
const {checkout,catalogo,redis,redisOn,quota} = require("./assistente");
const {validarCliente} = require("./validar");
const ID = /^c011-[a-f0-9]{32}$/;
const MPID = /^ORD[A-Z0-9]{10,80}$/i;
const TYPES = {pix:"bank_transfer",credito:"credit_card",debito:"debit_card"};
const money = cents => (cents/100).toFixed(2);
const mode = () => process.env.VERCEL_ENV === "production" ? (process.env.MP_MODE === "production" && (process.env.MP_WEBHOOK_SECRET || (process.env.MP_POLLING === "enabled" && (process.env.CRON_SECRET||"").length>=32)) ? "live" : null) : "test";
const dataKey=()=>{const s=process.env.MP_DATA_KEY||"";return /^[a-f0-9]{64}$/i.test(s)?Buffer.from(s,"hex"):null;};
const ready=()=>!!(mode()&&process.env.MP_ACCESS_TOKEN&&redisOn()&&(mode()!=="live"||dataKey()));
function encryptCustomer(c,id,key=dataKey()){
 if(!key)throw Error("Chave de proteção indisponível");
 const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv("aes-256-gcm",key,iv);cipher.setAAD(Buffer.from(id));
 const ciphertext=Buffer.concat([cipher.update(JSON.stringify(c),"utf8"),cipher.final()]);
 return {v:1,iv:iv.toString("base64"),tag:cipher.getAuthTag().toString("base64"),data:ciphertext.toString("base64")};
}
function decryptCustomer(record,key=dataKey()){
 if(!record.clienteEnc)return record.cliente||null;
 if(!key||record.clienteEnc.v!==1)throw Error("Chave de proteção indisponível");
 const {iv,tag,data}=record.clienteEnc,dec=crypto.createDecipheriv("aes-256-gcm",key,Buffer.from(iv,"base64"));
 dec.setAAD(Buffer.from(record.id));dec.setAuthTag(Buffer.from(tag,"base64"));
 return JSON.parse(Buffer.concat([dec.update(Buffer.from(data,"base64")),dec.final()]).toString("utf8"));
}
const prefix=()=> "c011:mp:"+mode()+":pedido:";
const ttl=()=>mode()==="live"?60*60*24*90:60*60*24;
const queueKey=()=> "c011:mp:"+mode()+":reconcile";
const digest=v=>crypto.createHash("sha256").update(JSON.stringify(v)).digest("hex");
function orderDetails(items,method) {
 if(!Object.hasOwn(TYPES,method))throw Error("Forma de pagamento inválida.");
 const order=checkout(items);
 const totalCent=method==="pix"?order.totalCent:order.itens.reduce((sum,i)=>sum+(i.brinde?0:catalogo[i.id].cheio),0);
 if(!Number.isSafeInteger(totalCent)||totalCent<=0)throw Error("Valor inválido.");
 // O valor do Pix é validado no servidor; cartões não recebem o desconto exclusivo do Pix.
 // O brinde continua no registro e não é cobrado nos cartões.
 return {...order,totalCent,method};
}
function customer(c){
 const err=validarCliente(c);if(err)throw Error(err);
 return Object.fromEntries(["nome","tel","mail","cep","uf","bairro","rua","num","complemento"].map(k=>[k,String(c[k]||"").trim().slice(0,k==="rua"||k==="mail"?120:80)]));
}
function diagnosticFields(data){
 // Retorna somente rótulos constantes; jamais registra texto bruto, valores ou dados do comprador.
 const raw=JSON.stringify(data?.errors||data?.cause||[]).toLowerCase();
 const fields=["payer.email","config.payment_method.not_allowed_types","not_allowed_types","not_allowed_ids","max_installments","default_type","success_url","failure_url","pending_url","auto_return","capture_mode","processing_mode","external_reference","total_amount","unit_price","items","expiration_time","allowed_user_type","email","payment_method"];
 const types=["account_money","wallet","digital_wallet","ticket","bank_transfer","credit_card","debit_card","prepaid_card","consumer_credits","voucher","atm"];
 return [...new Set([...fields,...types].filter(v=>raw.includes(v)))].join(",")||"unspecified";
}
async function mp(path,opts={}){
 const r=await fetch("https://api.mercadopago.com"+path,{...opts,signal:AbortSignal.timeout(6500),headers:{Authorization:"Bearer "+process.env.MP_ACCESS_TOKEN,"Content-Type":"application/json",...(opts.headers||{})}});
 const data=await r.json();
 if(!r.ok){const e=Error("Mercado Pago indisponível");e.http=r.status;e.code=String(data.errors?.[0]?.code||data.error||"").slice(0,80);e.fields=diagnosticFields(data);throw e;}
 return data;
}
function restrictions(method,methods){
 if(!Array.isArray(methods))throw Object.assign(Error("Meios indisponíveis."),{code:"METHODS_INVALID"});
 const selected=TYPES[method],allowed=m=>m.payment_type_id===selected&&(method!=="pix"||m.id==="pix");
 if(!methods.some(m=>allowed(m)&&m.status!=="inactive"))throw Object.assign(Error("Meio não disponível nesta conta."),{code:"METHOD_UNAVAILABLE_"+method});
 // A API de Orders desta aplicação rejeita tipos fora desta lista.
 // Tipos retornados por payment_methods mas não aceitos em not_allowed_types são
 // bloqueados pelos seus IDs. Nunca permite automaticamente outra forma de pagamento.
 const accepted=["account_money","ticket","bank_transfer","credit_card","debit_card","prepaid_card","atm"];
 const excluded=accepted.filter(t=>t!==selected);
 const ids=[...new Set(methods.filter(m=>!allowed(m)&&(!accepted.includes(m.payment_type_id)||m.payment_type_id===selected)).map(m=>m.id).filter(id=>typeof id==="string"&&/^[a-zA-Z0-9_-]{1,80}$/.test(id)))];
 return {not_allowed_types:excluded,...(ids.length?{not_allowed_ids:ids}:{}),...(method==="credito"?{max_installments:18}:{})};
}
function baseUrl(){
 const host=mode()==="live"?process.env.MP_SITE_URL:(process.env.MP_PREVIEW_URL||(process.env.VERCEL_URL?"https://"+process.env.VERCEL_URL:"https://cabide011-git-integracao-mercado-pago-cabide011.vercel.app"));
 let u;try{u=new URL(host)}catch{throw Object.assign(Error("URL de retorno não configurada"),{code:"RETURN_URL_INVALID"})}if(u.protocol!=="https:"||!u.hostname||u.username||u.password)throw Object.assign(Error("URL de retorno não configurada"),{code:"RETURN_URL_INVALID"});
 return u.origin;
}
function checkoutUrl(raw){
 const u=new URL(raw);
 if(u.protocol!=="https:"||!(u.hostname==="mercadopago.com.br"||u.hostname.endsWith(".mercadopago.com.br"))||u.username||u.password)throw Error("URL de pagamento inválida");
 return u.href;
}
function payload(record,methods){
 const url=baseUrl()+"/mp-retorno.html?pedido="+encodeURIComponent(record.id);
 return {
  type:"online",processing_mode:"manual",capture_mode:"automatic_async",total_amount:money(record.totalCent),external_reference:record.id,
  payer:{email:decryptCustomer(record).mail},items:[{title:"Pedido Cabide 011 ("+record.itens.length+" itens)",quantity:1,unit_price:money(record.totalCent)}],
  config:{online:{success_url:url,failure_url:url,pending_url:url,auto_return:"all"},payment_method:restrictions(record.method,methods)}
 };
}
async function load(id){
 const v=await redis("GET",prefix()+id);return v?JSON.parse(v):null;
}
async function create(req){
 let stage="validacao";
 try{
 const {id,itens,method,cliente}=req.body||{};
 if(typeof id!=="string"||!ID.test(id))throw Object.assign(Error("Referência inválida."),{http:400});
 let details,c;try{details=orderDetails(itens,method);c=customer(cliente)}catch(e){throw Object.assign(e,{http:400})}
 // Um mesmo id gera sempre a mesma cobrança, mesmo se uma resposta se perder.
 const fingerprint=digest([details,c]);
 stage="redis-load";
 let record=await load(id);
 if(record&&record.fingerprint!==fingerprint)throw Object.assign(Error("Referência já utilizada."),{http:409});
 if(record?.checkoutUrl)return record;
 stage="redis-quota";
 if(!await quota(req,"mp-"+mode(),6,300))throw Object.assign(Error("Aguarde antes de tentar novamente."),{http:429});
 stage="redis-save";
 if(!record){
  record={id,...details,...(dataKey()?{clienteEnc:encryptCustomer(c,id)}:{cliente:c}),fingerprint,status:"aguardando_pagamento",criado:new Date().toISOString(),environment:mode()};
  if(await redis("SET",prefix()+id,JSON.stringify(record),"NX","EX",ttl())!=="OK"){
   record=await load(id);if(!record||record.fingerprint!==fingerprint)throw Object.assign(Error("Referência já utilizada."),{http:409});
   if(record.checkoutUrl)return record;
  }
 }
 stage="mp-methods";
 const methods=await mp("/v1/payment_methods");
 stage="mp-payload";
 const requestPayload=payload(record,methods);
 stage="mp-create";
 const remote=await mp("/v1/orders",{method:"POST",headers:{"X-Idempotency-Key":record.id},body:JSON.stringify(requestPayload)});
 stage="mp-response";
 if(!MPID.test(String(remote.id))||remote.external_reference!==id||remote.currency!=="BRL"||Number(remote.total_amount)!==record.totalCent/100)throw Error("Resposta de ordem divergente.");
 stage="mp-redirect";
 const url=checkoutUrl(remote.checkout_url);
 stage="redis-finalize";
 // Preserva eventuais atualizações concorrentes. Não publica os dados do comprador.
 const script="local v=redis.call('GET',KEYS[1]); if not v then return 0 end; local o=cjson.decode(v); if o.mpId and o.mpId~=ARGV[1] then return 0 end; o.mpId=ARGV[1]; o.checkoutUrl=ARGV[2]; redis.call('SET',KEYS[1],cjson.encode(o),'KEEPTTL'); redis.call('ZADD',KEYS[2],ARGV[3],ARGV[4]); return 1";
 if(await redis("EVAL",script,2,prefix()+id,queueKey(),remote.id,url,Date.now(),id)!==1)throw Error("Pedido não registrado");
 return {...record,mpId:remote.id,checkoutUrl:url};
 }catch(e){if(stage.startsWith("mp-")||![400,409,429].includes(e.http))console.warn("mp-diagnostic stage="+stage+" http="+(Number(e.http)||0)+" code="+String(e.code||"").replace(/[^a-zA-Z0-9_.-]/g,"").slice(0,64)+" fields="+(e.fields||"none"));throw e;}
}
function confirmedStatus(record,remote){
 if(remote.id!==record.mpId||remote.external_reference!==record.id||remote.currency!=="BRL"||Number(remote.total_amount)!==record.totalCent/100)return "divergente";
 if(remote.status==="processed"&&remote.status_detail==="accredited"&&Number(remote.total_paid_amount)>=record.totalCent/100){
  const payments=remote.transactions?.payments;
  const match=p=>p.status==="processed"&&p.payment_method?.type===TYPES[record.method]&&(record.method!=="pix"||p.payment_method.id==="pix");
  const paid=Array.isArray(payments)?payments.filter(match).reduce((sum,p)=>sum+Math.round(Number(p.amount)*100),0):0;
  if(paid!==record.totalCent)return "divergente";
  return "confirmado_automaticamente";
 }
 if(remote.status==="refunded"||remote.status==="charged_back"||remote.status_detail==="partially_refunded")return "revisar_estorno";
 if(["failed","canceled","expired"].includes(remote.status))return "pagamento_nao_concluido";
 return "aguardando_pagamento";
}
async function sync(record,remote){
 if(!record.mpId||remote.id!==record.mpId)throw Error("Order divergente");
 const status=confirmedStatus(record,remote);
 const stamp=String(remote.last_updated_date||"");
 // Atualiza somente a partir da API autenticada; eventos repetidos e fora de ordem não regridem.
 const script="local v=redis.call('GET',KEYS[1]); if not v then return 0 end; local o=cjson.decode(v); if o.mpId~=ARGV[1] then return 0 end; if o.mpUpdated and ARGV[3]~='' and o.mpUpdated>ARGV[3] then return 1 end; if (o.status=='confirmado_automaticamente' or o.status=='enviado') and ARGV[2]=='aguardando_pagamento' then return 1 end; if o.status~='enviado' or ARGV[2]~='confirmado_automaticamente' then o.status=ARGV[2] end; o.mpUpdated=ARGV[3]; o.atualizado=ARGV[4]; redis.call('SET',KEYS[1],cjson.encode(o),'KEEPTTL'); return 1";
 await redis("EVAL",script,1,prefix()+record.id,record.mpId,status,stamp,new Date().toISOString());
 return await load(record.id);
}
function signature(req,secret=process.env.MP_WEBHOOK_SECRET){
 const raw=req.headers?.["x-signature"],requestId=req.headers?.["x-request-id"],id=req.query?.["data.id"];
 if(!secret||typeof raw!=="string"||typeof requestId!=="string"||typeof id!=="string"||!MPID.test(id))return false;
 const parts=Object.fromEntries(raw.split(",").map(s=>s.trim().split("=")));
 if(!/^\d{10,16}$/.test(parts.ts||"")||!(/^[a-f0-9]{64}$/i.test(parts.v1||"")))return false;
 const manifest="id:"+id.toLowerCase()+";request-id:"+requestId+";ts:"+parts.ts+";";
 const expected=crypto.createHmac("sha256",secret).update(manifest).digest();
 return crypto.timingSafeEqual(expected,Buffer.from(parts.v1,"hex"));
}
module.exports={ID,MPID,mode,ready,prefix,queueKey,encryptCustomer,decryptCustomer,orderDetails,restrictions,payload,customer,create,load,mp,sync,signature,confirmedStatus,diagnosticFields};
