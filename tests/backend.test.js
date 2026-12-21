// Teste local com a NOWPayments simulada: node tests/backend.test.js
process.env.NOWPAYMENTS_API_KEY = "chave-teste";
process.env.NOWPAYMENTS_IPN_SECRET = "segredo-teste";
const crypto = require("crypto"), assert = require("assert");
const calls = [];
global.fetch = async (url, o = {}) => {
  calls.push({ url, o });
  const j = (b, ok = true) => ({ ok, status: ok ? 200 : 400, text: async () => JSON.stringify(b), json: async () => b });
  if (url.endsWith("/payment") && o.method === "POST") return j({ payment_id: 111, payment_status: "waiting", pay_address: "bc1qteste", pay_amount: 0.0005, pay_currency: "btc" });
  if (url.includes("/payment/111")) return j({ payment_id: 111, payment_status: "finished", order_id: global.__order, price_amount: global.__total, price_currency: "brl", pay_amount: 0.0005, pay_currency: "btc" });
  throw new Error("fetch inesperado " + url);
};
const mk = (method, body, headers = {}, query = {}) => {
  const r = { method, body, headers, query }, out = {};
  const res = { status(c) { out.code = c; return res; }, json(b) { out.body = b; return res; }, end() { return res; } };
  return { r, res, out };
};
(async () => {
  const cat = require("../lib/catalog.json"), id = Object.keys(cat)[0];
  const cliente = { nome: "Maria Teste", tel: "11999999999", mail: "m@x.com", cpf: "529.982.247-25", cep: "01001-000", uf: "SP", bairro: "Sé", rua: "Praça da Sé", num: "1" };
  const create = require("../api/create-payment");
  // preço adulterado pelo cliente é ignorado; item inexistente é recusado
  let t = mk("POST", { moeda: "btc", itens: [{ id: "nao-existe", tamanho: "P", preco: 1 }], cliente }); await create(t.r, t.res); assert.equal(t.out.code, 400);
  t = mk("POST", { moeda: "btc", itens: [{ id, tamanho: "P", preco: 0.01 }], cliente: { ...cliente, cpf: "111.111.111-11" } }); await create(t.r, t.res); assert.equal(t.out.code, 400);
  t = mk("POST", { moeda: "doge", itens: [{ id, tamanho: "P" }], cliente }); await create(t.r, t.res); assert.equal(t.out.code, 400);
  t = mk("POST", { moeda: "btc", itens: [{ id, tamanho: "P", preco: 0.01 }], cliente }); await create(t.r, t.res);
  assert.equal(t.out.code, 200); assert.equal(t.out.body.price_amount, cat[id].avista / 100);
  const sent = JSON.parse(calls.find((c) => c.url.endsWith("/payment")).o.body);
  assert.equal(sent.price_amount, cat[id].avista / 100); assert.equal(calls[0].o.headers["x-nowpayments-sig"], undefined);
  assert.ok(!JSON.stringify(t.out.body).includes("chave-teste"));
  global.__order = t.out.body.order_id; global.__total = cat[id].avista / 100;
  // IPN
  const ipn = require("../api/ipn"), { verifyIpn } = require("../lib/now");
  const body = { payment_id: 111, payment_status: "finished", order_id: global.__order, price_amount: global.__total, price_currency: "brl", pay_currency: "btc" };
  const sort = (o) => Object.keys(o).sort().reduce((a, k) => ((a[k] = o[k]), a), {});
  const sig = crypto.createHmac("sha512", "segredo-teste").update(JSON.stringify(sort(body))).digest("hex");
  assert.ok(verifyIpn(body, sig)); assert.ok(!verifyIpn({ ...body, price_amount: 1 }, sig)); assert.ok(!verifyIpn(body, "00"));
  t = mk("POST", body, { "x-nowpayments-sig": "assinatura-falsa" }); await ipn(t.r, t.res); assert.equal(t.out.code, 401);
  t = mk("POST", body, { "x-nowpayments-sig": sig }); await ipn(t.r, t.res); assert.equal(t.out.code, 200);
  // status
  const st = require("../api/payment-status");
  t = mk("GET", null, {}, { id: "111", order: global.__order }); await st(t.r, t.res); assert.equal(t.out.body.status, "finished");
  t = mk("GET", null, {}, { id: "111", order: "../x" }); await st(t.r, t.res); assert.equal(t.out.code, 400);
  console.log("todos os testes passaram");
})().catch((e) => { console.error("FALHOU:", e); process.exit(1); });
