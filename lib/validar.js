const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
function cpfOk(v) {
  const d = String(v || "").replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  return [9, 10].every((n) => {
    let t = 0;
    for (let i = 0; i < n; i++) t += d[i] * (n + 1 - i);
    return ((t * 10) % 11) % 10 === Number(d[n]);
  });
}
const txt = (v, min, max) => typeof v === "string" && v.trim().length >= min && v.trim().length <= max;
function validarCliente(c) {
  if (!c || typeof c !== "object") return "Dados do cliente ausentes.";
  if (!txt(c.nome, 3, 80)) return "Informe o nome completo.";
  if (!/^\d{10,13}$/.test(String(c.tel || "").replace(/\D/g, ""))) return "Celular inválido.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c.mail || "")) || c.mail.length > 120) return "E-mail inválido.";
  if (!cpfOk(c.cpf)) return "CPF inválido.";
  if (!/^\d{8}$/.test(String(c.cep || "").replace(/\D/g, ""))) return "CEP inválido.";
  if (!UFS.includes(c.uf)) return "Estado inválido.";
  if (!txt(c.bairro, 2, 80) || !txt(c.rua, 2, 120) || !txt(c.num, 1, 20)) return "Endereço incompleto.";
  return null;
}
module.exports = { validarCliente };
