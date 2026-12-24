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

## Segurança e atividade
- MP_DATA_KEY é um segredo hexadecimal aleatório de 32 bytes, exclusivo do ambiente, armazenado como variável sensível na Vercel. A produção não recebe pagamentos sem essa chave. O nome, contato e endereço dos novos pedidos MP são cifrados com AES-256-GCM (IV aleatório e referência do pedido como dado autenticado). Não substituir a chave sem migração/backup seguro; prévias sem chave só podem usar dados fictícios.
- Atividade opcional mediante consentimento: sessões aleatórias, página/categoria, produto, carrinho e etapas. Não coleta conteúdo digitado, números de cartão, CPF, e-mail, telefone, IP em registros de atividade ou texto de buscas. Limite de 2.000 eventos/dia e retenção de sete dias. Apenas o painel autenticado consulta a atividade. Recusar não impede a compra e a escolha pode ser alterada no rodapé.
- Repositório público e versões/cache anteriores podem conter informações antigas. Tornar o repositório privado não remove cópias já feitas; verifique o impacto na integração Git/Vercel antes da alteração.

## Alternativa ao Webhook: consulta automática
Para operar sem login no painel MP, a consulta autenticada de cada order pela API é a fonte oficial de confirmação. O servidor valida referência, identificador, moeda, valor e status; jamais confia em comprovante enviado ou em dados do navegador.
- Em Production, configurar `MP_POLLING=enabled` e `CRON_SECRET` (segredo randômico de pelo menos 32 caracteres). `MP_MODE=production` somente após validar a integração. A aplicação pode trabalhar com webhook e/ou consulta.
- A fila de pedidos é persistida no Redis; a rotina agendada roda uma vez ao dia (limite do plano Hobby). Com o painel administrativo aberto, consulta a cada minuto; a página de retorno também consulta automaticamente enquanto aberta. Pedidos aguardando pagamento são elegíveis a nova verificação após dois minutos; confirmados são revistos periodicamente para detectar estornos.
- Lote limitado a 12 por execução; o painel é necessário para reduzir atrasos se houver fila volumosa. O processo depende de disponibilidade da API e não garante confirmação em tempo real. Monitorar atrasos e revisar pedidos divergentes. O webhook continua recomendado.
- Teste de reconciliação: `node tests/mp-reconcile.test.js`. Testes locais simulam as respostas de pagamento; não movimentam dinheiro real.
