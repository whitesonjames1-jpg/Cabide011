const { np, loadOrder, ORDER_RE } = require("../lib/now");

// Devolve só o status do pagamento. Nenhum dado pessoal sai daqui.
module.exports = async (req, res) => {
  if (req.method !== "GET") return res.status(405).json({ erro: "Método não permitido." });
  const { id, order } = req.query || {};
  if (!/^\d{1,20}$/.test(String(id)) || !ORDER_RE.test(String(order)))
    return res.status(400).json({ erro: "Pedido inválido." });
  try {
    const salvo = await loadOrder(order);
    if (salvo && salvo.paymentId !== String(id)) return res.status(404).json({ erro: "Pedido não encontrado." });
    const p = await np(`/payment/${id}`);
    if (p.order_id !== order) return res.status(404).json({ erro: "Pedido não encontrado." });
    return res.status(200).json({
      status: p.payment_status,
      pay_amount: p.pay_amount,
      actually_paid: p.actually_paid,
      pay_currency: p.pay_currency,
    });
  } catch (e) {
    console.error("payment-status", e.status || "", e.message);
    return res.status(502).json({ erro: "Não foi possível consultar o pagamento." });
  }
};
