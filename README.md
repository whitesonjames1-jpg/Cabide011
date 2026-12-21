# Cabide 011: loja com pagamento em criptomoedas (NOWPayments)

Site estático (`index.html`) + funções serverless na Vercel (`/api`).
As chaves ficam só no servidor (variáveis de ambiente). O navegador nunca as vê.

## Como funciona
1. O cliente escolhe "Pagar com criptomoedas". O site envia ao `/api/create-payment` só os **ids e tamanhos** dos produtos e os dados de entrega.
2. O servidor **recalcula o preço pelo catálogo** (`lib/catalog.json`, campo `avista`: preço já com 20% de desconto), valida CPF, CEP e endereço e cria o pagamento na NOWPayments.
3. O site mostra o QR Code, o endereço e o valor exato, e consulta `/api/payment-status` a cada 6 segundos.
4. A NOWPayments chama `/api/ipn`. O servidor **valida a assinatura** (HMAC-SHA512, cabeçalho `x-nowpayments-sig`), confirma o pagamento direto na API, confere o valor e avisa você **uma única vez**.

## Arquivos
| Arquivo | Para que serve |
|---|---|
| `index.html` | A loja (mesmo design) com o novo botão de cripto |
| `api/create-payment.js` | Cria o pagamento |
| `api/payment-status.js` | Status para o cliente (sem dados pessoais) |
| `api/ipn.js` | Recebe e valida as notificações |
| `lib/` | Funções comuns, validação e `catalog.json` |
| `scripts/gerar-catalogo.js` | Gera o catálogo a partir do `index.html` |
| `tests/backend.test.js` | Teste local com a NOWPayments simulada |

## Variáveis de ambiente (Vercel → Settings → Environment Variables)
- **Obrigatórias:** `NOWPAYMENTS_API_KEY`, `NOWPAYMENTS_IPN_SECRET`.
- `SITE_URL`: endereço do site (padrão `https://cabide011.vercel.app`). Usado no `ipn_callback_url`.
- `NOWPAYMENTS_SANDBOX=true`: usa o ambiente de testes (chaves de sandbox).
- `NOWPAYMENTS_PRICE_CURRENCY`: moeda dos preços (padrão `brl`).
- `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN` (ou `KV_REST_API_URL` e `KV_REST_API_TOKEN`): guardam os dados do pedido. **Sem isso, o aviso de pagamento não traz itens nem endereço.** Crie um Upstash Redis em Storage/Marketplace e conecte ao projeto.
- `TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_ID`: aviso de pedido pago no seu Telegram. Sem isso, o aviso aparece só nos logs da Vercel.

## Atualizar o GitHub
Copie tudo para a raiz do repositório (substitui o `index.html`), depois:
```
git add .
git commit -m "Pagamento em criptomoedas com NOWPayments"
git push
```
A Vercel faz o deploy sozinha.

## Antes de vender
1. Teste no **sandbox** (`NOWPAYMENTS_SANDBOX=true` com as chaves de sandbox) e depois volte para produção.
2. Confira as moedas ativas na sua conta. Elas estão em `MOEDAS` no `api/create-payment.js` e no `<select id="moeda">` do `index.html`.
3. Confirme que a conta aceita `brl` como moeda de preço. Se não aceitar, use `NOWPAYMENTS_PRICE_CURRENCY=usd` e ajuste os preços.
4. Só envie o pedido depois do aviso "PAGAMENTO CONFIRMADO". O status `partially_paid` (pagou a menos) não libera o envio.

## Ao mudar produtos ou preços
Edite o `index.html` e rode `npm install && npm run catalogo`. Depois faça commit do `lib/catalog.json`. Se esquecer, o servidor recusa produtos novos e cobra os preços antigos.

## Limitações
- Não há limite de requisições por IP. Se houver abuso, ative o Vercel Firewall/Rate Limiting.
- O site aceita **somente criptomoedas**. O Pix foi removido.
- Esta integração não substitui a política de privacidade: CPF e endereço ficam 30 dias no Redis. Ajuste o `TTL` em `lib/now.js` se quiser.
