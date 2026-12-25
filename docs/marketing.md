# Marketing IA — Cabide 011

Acesse /admin.html com o token administrativo existente e escolha Marketing IA. A criação local de legendas e artes JPG funciona sem serviço externo. A imagem é gerada no navegador; para anunciar um produto, use foto autorizada. O painel não acessa pedidos ou dados dos clientes para criar anúncios.

## Integração de IA (opcional)
Somente após instalar e proteger uma instância própria do FreeLLMAPI (ou um servidor OpenAI-compatible autorizado para uso comercial) com provedor gratuito, configure no ambiente de produção da Vercel:
- MARKETING_AI_ENABLED=true
- MARKETING_AI_BASE_URL=https://seu-servidor/v1
- MARKETING_AI_KEY (segredo)
- MARKETING_AI_MODEL (modelo habilitado cujo plano permita uso comercial)
O endpoint deve ser HTTPS e não deve ser publicado sem autenticação. O modelo gera apenas uma frase introdutória, com limite de 20 gerações/dia; os fatos e ofertas vêm do catálogo e das regras da loja. Se falhar, é usado um texto local, sinalizado como tal. Não habilite rotas pagas.

## Envio via Upload-Post (opcional)
No Upload-Post, confirme o perfil default com Instagram cabide011_ e página Facebook cabide011 (1552606351268120). Gere uma chave API no painel da conta; adicione somente como variável secreta de produção da Vercel UPLOAD_POST_API_KEY. Confirme a cota gratuita e configure MARKETING_PUBLISH_ENABLED=true, com o Redis existente. Nunca cole a chave no navegador, no GitHub ou em mensagens.
O servidor confere a página (incluindo eventual página fixada), o Instagram e a cota antes de cada solicitação. Só agenda uma foto mediante revisão, até 14 dias adiante; no máximo quatro solicitações por rede/mês, uma por dia UTC, sem mesma legenda dentro de 30 dias. O painel não compra anúncios, cria contas, posta em grupos ou envia DMs. Uma solicitação aceita não confirma a publicação. Em caso de dúvida, confira o histórico/status no Upload-Post antes de tentar novamente. O histórico local não inclui publicações externas ao painel. Gerencie/cancele agendamentos na plataforma.

## Métricas
Consulta métricas retornadas pelo Upload-Post; Facebook com janela de 7 dias, Instagram com a janela padrão do provedor. Os links usam UTM, mas ainda não há atribuição de cliques/vendas por campanha. Consulte a atividade geral na aba Atividade.
