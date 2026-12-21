const crypto = require("crypto");
const { np, saveOrder } = require("../lib/now");
const { validarCliente } = require("../lib/validar");
const CATALOGO = require("../lib/catalog.json");

// Moedas aceitas. Confira as ativas na sua conta em GET /v1/merchant/coins.
const MOEDAS = ["btc", "eth", "usdttrc20", "ltc"];

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ erro: "Método não permitido." });
  try {
    const b = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const erro = validarCliente(b.cliente);
    if (erro) return res.status(400).json({ erro });
    if (!MOEDAS.includes(b.moeda)) return res.status(400).json({ erro: "Moeda não disponível." });
    if (!Array.isArray(b.itens) || b.itens.length < 1 || b.itens.length > 20)
      return res.status(400).json({ erro: "Carrinho inválido." });

    // O preço vem SEMPRE do catálogo do servidor, nunca do navegador.
    let totalCent = 0;
    const itens = [];
    for (const it of b.itens) {
      const p = CATALOGO[it && it.id];
      if (!p || !p.tamanhos.includes(it.tamanho)) return res.status(400).json({ erro: "Produto indisponível." });
      const cent = p.avista; // preço à vista em cripto, já com 20% de desconto
      totalCent += cent;
      itens.push({ id: it.id, nome: p.nome, marca: p.marca, tamanho: it.tamanho, centavos: cent });
    }

    const orderId = `c011-${Date.now().toString(36)}-${crypto.randomBytes(4).toString("hex")}`;
    const site = (process.env.SITE_URL || "https://cabide011.vercel.app").replace(/\/$/, "");
    const moedaPreco = (process.env.NOWPAYMENTS_PRICE_CURRENCY || "brl").toLowerCase();

    const pg = await np("/payment", {
      method: "POST",
      body: JSON.stringify({
        price_amount: totalCent / 100,
        price_currency: moedaPreco,
        pay_currency: b.moeda,
        order_id: orderId,
        order_description: `Cabide 011 | ${itens.length} item(ns) | ${b.cliente.nome.trim().slice(0, 40)}`,
        ipn_callback_url: `${site}/api/ipn`,
      }),
    });

    await saveOrder(orderId, {
      orderId, paymentId: String(pg.payment_id), status: pg.payment_status || "waiting",
      totalCent, moedaPreco, moeda: b.moeda, itens,
      cliente: {
        nome: b.cliente.nome.trim(), tel: b.cliente.tel.trim(), mail: b.cliente.mail.trim(),
        cpf: b.cliente.cpf.trim(), cep: b.cliente.cep.trim(), uf: b.cliente.uf,
        bairro: b.cliente.bairro.trim(), rua: b.cliente.rua.trim(), num: b.cliente.num.trim(),
      },
      criadoEm: new Date().toISOString(),
    });

    return res.status(200).json({
      order_id: orderId,
      payment_id: String(pg.payment_id),
      status: pg.payment_status,
      pay_address: pg.pay_address,
      pay_amount: pg.pay_amount,
      pay_currency: pg.pay_currency,
      price_amount: totalCent / 100,
    });
  } catch (e) {
    console.error("create-payment", e.status || "", e.message, e.body ? JSON.stringify(e.body) : "");
    return res.status(502).json({ erro: "Não foi possível gerar o pagamento agora. Tente novamente em instantes." });
  }
};
