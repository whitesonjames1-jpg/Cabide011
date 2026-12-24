"use strict";
const assert=require("node:assert/strict");
const {allowedCron,nextCheck,reconcile}=require("../lib/mp-reconcile");
const {mode,confirmedStatus}=require("../lib/mercadopago");
const now=1798100000000,secret="a".repeat(64);
assert.ok(allowedCron({headers:{authorization:"Bearer "+secret}},secret));
assert.equal(allowedCron({headers:{authorization:"Bearer "+"b".repeat(64)}},secret),false);
assert.equal(allowedCron({headers:{authorization:"Bearer short"}},"short"),false);
assert.equal(nextCheck("aguardando_pagamento",now),now+120000);
assert.equal(nextCheck("confirmado_automaticamente",now),now+86400000);
process.env.VERCEL_ENV="production";process.env.MP_MODE="production";delete process.env.MP_WEBHOOK_SECRET;
process.env.MP_POLLING="enabled";process.env.CRON_SECRET=secret;
assert.equal(mode(),"live");delete process.env.CRON_SECRET;assert.equal(mode(),null);
process.env.VERCEL_ENV="preview";
(async()=>{
 const a="c011-"+"a".repeat(32),b="c011-"+"b".repeat(32),c="c011-"+"c".repeat(32),d="c011-"+"d".repeat(32);
 const mpId="ORDTST012345678ABCDE",calls=[];
 const make=id=>({id,mpId,external_reference:id,totalCent:4999,status:"aguardando_pagamento"});
 const result=await reconcile({now,storage:async(...args)=>{calls.push(args);return args[0]==="EVAL"?[a,b,c,d]:1;},
 read:async id=>id===d?null:make(id),
 fetchOrder:async()=>({id:mpId,currency:"BRL",total_amount:"49.99",total_paid_amount:"49.99",status:"processed",status_detail:"accredited"}),
 update:async (o,r)=>{if(o.id===c)throw Error("API falhou");const status=confirmedStatus(o,{...r,external_reference:o.id,total_paid_amount:o.id===b?"0.00":"49.99"});return {...o,status};}});
 assert.equal(result.checked,2);assert.equal(result.retry,1);assert.equal(result.claimed,4);
 assert.ok(calls.some(x=>x[0]==="ZADD"&&x[2]===now+86400000&&x[3]===a));
 assert.ok(calls.some(x=>x[0]==="ZADD"&&x[2]===now+120000&&x[3]===b));
 assert.ok(calls.some(x=>x[0]==="ZADD"&&x[2]===now+300000&&x[3]===c));
 assert.ok(calls.some(x=>x[0]==="ZREM"&&x[2]===d));
 console.log("Reconciliação: credencial, fila, aprovação, pendência, retentativa e expiração passaram.");
})().catch(e=>{console.error(e);process.exitCode=1});
