const { np, verifyIpn, loadOrder, saveOrder, claim, release, notify, ORDER_RE } = require("../lib/now");

const brl = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function resumo(o, p) {
  const c = o.cliente;
  return [
    `Pedido ${o.orderId}`,
    `Pagamento ${p.payment_id}: ${p.actually_paid ?? p.pay_amount} ${String(p.pay_currency).toUpperCase()}`,
    `Total: ${brl(o.totalCent)}`,
    "Itens:",
    ...o.itens.map((i) => `- ${i.marca} ${i.nome} (${i.tamanho}) ${brl(i.centavos)}`),
    `Cliente: ${c.nome} | CPF ${c.cpf}`,
    `Contato: ${c.tel} | ${c.mail}`,
    `Entrega: ${c.rua}, ${c.num}, ${c.bairro}, ${c.uf}, CEP ${c.cep}`,
  ].join("\n");
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).end();
  const body = typeof req.body === "string" ? safeJson(req.body) : req.body;

  // 1) Assinatura: sem ela válida, nada é processado.
  if (!verifyIpn(body, req.headers["x-nowpayments-sig"])) {
    console.warn("ipn: assinatura inválida");
    return res.status(401).json({ erro: "Assinatura inválida." });
  }
  const orderId = String(body.order_id || "");
  if (!ORDER_RE.test(orderId)) return res.status(200).json({ ok: true, ignorado: true });

  try {
    const salvo = await loadOrder(orderId);
    const status = body.payment_status;
    if (salvo) await saveOrder(orderId, { ...salvo, status });

    if (status === "finished") {
      // 2) Confirma direto na API antes de liberar o pedido.
      const p = await np(`/payment/${body.payment_id}`);
      if (p.payment_status !== "finished" || p.order_id !== orderId) {
        console.warn("ipn: divergência na confirmação", orderId);
        return res.status(200).json({ ok: true, divergente: true });
      }
      if (salvo && (Number(p.price_amount) !== salvo.totalCent / 100 ||
          String(p.price_currency).toLowerCase() !== salvo.moedaPreco)) {
        await notify(`⚠️ Pedido ${orderId}: valor confirmado diferente do esperado. Confira no painel antes de enviar.`);
        return res.status(200).json({ ok: true, divergente: true });
      }
      // 3) Avisa uma única vez.
      if (await claim(orderId)) {
        try {
          await notify(
            "✅ PAGAMENTO CONFIRMADO (cripto)\n" +
            (salvo ? resumo(salvo, p) : `Pedido ${orderId}\nPagamento ${p.payment_id}\n(Detalhes do pedido: configure o Upstash Redis.)`)
          );
        } catch (e) {
          await release(orderId); // deixa a NOWPayments tentar de novo
          throw e;
        }
      }
    } else if (status === "partially_paid") {
      await notify(`⚠️ Pedido ${orderId}: cliente pagou a menos. Não envie ainda; veja o painel da NOWPayments.`);
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error("ipn", e.message);
    return res.status(500).json({ erro: "Falha ao processar." });
  }
};

function safeJson(t) { try { return JSON.parse(t); } catch { return null; } }
