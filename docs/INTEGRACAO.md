# Integração Cabide 011 (revisão)
Checkout, QR e confirmação do Pix manual permanecem inalterados. Registro opcional salva itens, preço calculado no servidor e referência aleatória; não salva dados pessoais nem confirma pagamentos. Expira em 30 dias.
## Vercel — configurar primeiro em Preview
- CABIDE_ADMIN_TOKEN: gerar token aleatório de 32+ caracteres, nunca colocar no GitHub. Acesso em /admin.html.
- UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN (ou KV equivalentes): armazenamento dos registros e limite de chamadas IA. Sem Redis, checkout continua disponível.
- OPENAI_API_KEY e OPENAI_MODEL: conta de API e modelo disponível; custos separados. Sem esses valores ou Redis, atendimento usa respostas locais. Limite de cinco chamadas por minuto por origem e 200 por dia global; configure limites financeiros também. Revise privacidade antes de ativar IA e não envie dados pessoais ao chat.
- Catálogo é snapshot da vitrine desta revisão; atualizar quando preços/produtos mudarem.
- Verifique o pagamento diretamente no banco antes de marcar como confirmado. Não há integração bancária, estoque físico, rastreamento ou notificações. GitHub permite editar código e promoções. ChatGPT consultar pedidos em tempo real exige serviço autenticado de leitura restrita, ainda não conectado.
- Teste Preview antes de publicar. Teste autorização sem token, fallback, fluxo Pix sem pagamento real e criação de registro de teste com Redis.