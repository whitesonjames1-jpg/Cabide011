const crypto = require("crypto");

const BASE = () =>
  process.env.NOWPAYMENTS_SANDBOX === "true"
    ? "https://api-sandbox.nowpayments.io/v1"
    : "https://api.nowpayments.io/v1";

// Chamada autenticada. A chave só existe no servidor.
async function np(path, opts = {}) {
  const key = process.env.NOWPAYMENTS_API_KEY;
  if (!key) throw new Error("NOWPAYMENTS_API_KEY não configurada");
  const r = await fetch(BASE() + path, {
    ...opts,
    headers: { "x-api-key": key, "Content-Type": "application/json", ...(opts.headers || {}) },
  });
  const txt = await r.text();
  let body;
  try { body = JSON.parse(txt); } catch { body = { raw: txt }; }
  if (!r.ok) {
    const e = new Error(body.message || "Erro na NOWPayments");
    e.status = r.status;
    e.body = body;
    throw e;
  }
  return body;
}

const sortKeys = (o) =>
  Array.isArray(o) ? o.map(sortKeys)
  : o && typeof o === "object"
    ? Object.keys(o).sort().reduce((a, k) => ((a[k] = sortKeys(o[k])), a), {})
    : o;

// Assinatura do IPN: HMAC-SHA512 do JSON com chaves ordenadas, usando o IPN secret.
function verifyIpn(body, sig) {
  const secret = process.env.NOWPAYMENTS_IPN_SECRET;
  if (!secret || !sig || !body || typeof body !== "object") return false;
  const calc = crypto.createHmac("sha512", secret).update(JSON.stringify(sortKeys(body))).digest("hex");
  const a = Buffer.from(calc), b = Buffer.from(String(sig).trim().toLowerCase());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Armazenamento opcional (Upstash Redis via REST).
const KV_URL = () => process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const KV_TOKEN = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const kvOn = () => !!(KV_URL() && KV_TOKEN());
async function kv(...cmd) {
  const r = await fetch(KV_URL(), {
    method: "POST",
    headers: { Authorization: "Bearer " + KV_TOKEN(), "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}
const TTL = 60 * 60 * 24 * 30;
async function saveOrder(id, o) { if (kvOn()) await kv("SET", "order:" + id, JSON.stringify(o), "EX", TTL); }
async function loadOrder(id) {
  if (!kvOn()) return null;
  const v = await kv("GET", "order:" + id);
  return v ? JSON.parse(v) : null;
}
// Garante que o aviso de pagamento seja enviado uma única vez.
async function claim(id) { return kvOn() ? (await kv("SET", "paid:" + id, "1", "NX", "EX", TTL)) === "OK" : true; }
async function release(id) { if (kvOn()) await kv("DEL", "paid:" + id); }

async function notify(text) {
  const t = process.env.TELEGRAM_BOT_TOKEN, c = process.env.TELEGRAM_CHAT_ID;
  console.log("[cabide011]", text.replace(/\n/g, " | "));
  if (!t || !c) return;
  const r = await fetch(`https://api.telegram.org/bot${t}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: c, text }),
  });
  if (!r.ok) throw new Error("Falha ao avisar no Telegram");
}

const ORDER_RE = /^c011-[a-z0-9]+-[a-f0-9]{8}$/;
module.exports = { np, verifyIpn, kvOn, saveOrder, loadOrder, claim, release, notify, ORDER_RE };
