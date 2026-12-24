# Checkout Pro – API de Orders
A versão de teste usa a variável secreta MP_ACCESS_TOKEN (Preview). Os registros de teste usam c011:mp:test:pedido:* no Redis e não são despacháveis. A produção só é habilitada com MP_MODE=production e MP_WEBHOOK_SECRET, além de MP_ACCESS_TOKEN e MP_SITE_URL (https://cabide011.vercel.app), no ambiente Production da Vercel.

- A API valida catálogo, estoque, tamanho, grupos e brindes no servidor. Pix mantém descontos; cartões pagam o preço cheio dos itens pagos (brinde não cobrado).
- A cobrança é criada via POST /v1/orders e usa chave de idempotência vinculada à referência única do pedido. O retorno consulta a API em vez de confiar nos parâmetros do navegador.
- No painel Mercado Pago, em Webhooks, configure o evento comercial da API Orders do Checkout Pro (orders_v2, conforme o painel), com URL de teste pública /api/mp-webhook do deploy Preview e, após validação, URL de produção https://cabide011.vercel.app/api/mp-webhook. Copie o segredo de assinatura para MP_WEBHOOK_SECRET no ambiente correspondente. Não envie segredos pelo chat, não coloque em código público.
- Se a proteção do deploy Preview bloquear os webhooks externos, configure exclusivamente o bypass oficial da Vercel para webhooks de teste, sem expor toda a administração.
- Confirme que a API lista Pix, crédito e débito compatível; execute testes com compradores/cartões fictícios, retorno, webhook, pagamento rejeitado e estorno. Verifique o nome exibido no comprovante real antes de anunciar privacidade do titular.
- Nenhum dado de cartão é coletado pela loja. O CPF não é persistido; confirme requisitos de faturamento/nota antes de produção. Dados de entrega são armazenados no Redis e acessados só pelo admin autenticado; TTL 24h de teste e 90 dias de produção. Exportar/ajustar retenção fiscal conforme a operação.
- As chaves pessoais antigas não aparecem na nova versão, mas podem existir no histórico público do repositório e em versões anteriores; considere revogar a chave Pix pessoal antiga se relevante. A versão anterior segue ativa até publicar a nova.
- Testes locais: node tests/mercadopago.test.js e node tests/assistente.test.js. Sem transações reais.
