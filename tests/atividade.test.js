const assert=require("node:assert/strict"),{normalize}=require("../api/atividade");
const session="v-"+"a".repeat(32);
const record=normalize({event:"produto",session,page:"camisas",product:0,cpf:"do-not-store",email:"do-not-store"});
assert.ok(record);assert.equal(record.cpf,undefined);assert.equal(record.email,undefined);
assert.equal(normalize({event:"digitacao",session,page:"camisas"}),null);
assert.equal(normalize({event:"visita",session:"nome-real",page:"camisas"}),null);
assert.equal(normalize({event:"produto",session,page:"camisas",product:9999999}),null);
assert.equal(normalize({event:"visita",session,page:"https://invalid.example/personal"}),null);
const event=normalize({event:"iniciou_pagamento",session,page:"carrinho",count:2,method:"pix",card:"do-not-store"});
assert.equal(event.method,"pix");assert.equal(event.card,undefined);
console.log("Atividade: validação e minimização passaram.");
const {localDay,summarizeDaily}=require("../api/atividade");
assert.equal(localDay(Date.parse("2026-12-25T01:00:00Z")),"2026-12-24");
assert.equal(localDay(Date.parse("2026-12-25T04:00:00Z")),"2026-12-25");
const daily=summarizeDaily("2026-12-24",["sessions","3","visita","5","produto","2","page:inicio","4","product:0","2"]);
assert.equal(daily.sessions,3);assert.equal(daily.visits,5);assert.equal(daily.topPages[0].name,"inicio");assert.equal(daily.topProducts[0].count,2);
assert.equal(summarizeDaily("2026-12-23",[]).tracked,false);
const heartbeat=normalize({event:"presenca",session,page:"inicio",ip:"127.0.0.1",card:"private"});
assert.ok(heartbeat);assert.equal(heartbeat.ip,undefined);assert.equal(heartbeat.card,undefined);
console.log("Atividade: presença, contagem por dia de Brasília e resumo passaram.");
const {groupSessions,safeRecord}=require("../api/atividade");
const second="v-"+"b".repeat(32);
const grouped=groupSessions([
 {session,event:"visita",page:"inicio",at:"2026-12-24T15:00:00Z"},
 {session:second,event:"visita",page:"tenis",at:"2026-12-24T15:01:00Z"},
 {session,event:"produto",page:"camisas",at:"2026-12-24T15:02:00Z"}
],[{session,lastSeen:Date.parse("2026-12-24T15:03:00Z")}]);
assert.equal(grouped.length,2);assert.equal(grouped[0].eventCount,2);assert.equal(grouped[0].lastPage,"camisas");assert.equal(grouped[0].active,true);
assert.equal(safeRecord({session,event:"visita",page:"inicio",at:"2026-12-24T15:00:00Z",ip:"private",card:"private"}).ip,undefined);
console.log("Agrupamento e filtro de sessão passaram.");
