// Criação de cobranças em criptomoedas desativada.
// As rotas antigas de consulta/IPN podem permanecer enquanto houver pagamentos anteriores pendentes.
module.exports = async (_req, res) => res.status(410).json({ erro: "Pagamento em criptomoedas desativado. A loja aceita apenas Pix." });
