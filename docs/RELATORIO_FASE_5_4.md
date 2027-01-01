# Relatório técnico — Fase 5.4

Data: 11/12/2026

Checkpoint de origem: `a02d035518787097a2cf378e92712c1bf0ccae09`.

## Escopo

O fluxo de notificação foi preparado e validado exclusivamente com adaptadores locais e dados fictícios. Nenhum endpoint do Telegram, Supabase ou CRM foi acessado. O trigger `telegram-alert`, a `hyper-api`, o bot existente e os fluxos Vellance/GPTMaker não foram modificados.

## Arquitetura validada

`formulário → API comercial → HMAC → Edge Function simulada → CRM em memória → evento idempotente → dispatcher simulado → Telegram simulado`

O aceite do lead e a entrega da notificação são estados independentes:

- a API comercial confirma o lead após persistência no CRM simulado;
- a notificação começa como `pending`;
- o worker assume `delivering` e conclui como `delivered`, `retry_scheduled` ou `failed`;
- uma falha de entrega não altera o resultado já confirmado do lead;
- reconciliação recupera eventos que ficaram em `delivering` após interrupção.

## Regras implementadas

- somente `created` agenda notificação;
- `replayed` reapresenta o mesmo identificador à outbox: a unicidade impede novo alerta e permite reparar um evento ausente;
- `interest_recorded` registra recorrência sem alerta;
- `request_id` é a identidade única do evento;
- timeout é tratado por `AbortSignal`;
- retries usam atraso exponencial limitado;
- após o limite, o evento fica `failed` para intervenção/reconciliação controlada;
- logs contêm IDs, estado, tentativa e classe de erro, nunca payload, nome, telefone, e-mail ou mensagem.

## Compatibilidade com a infraestrutura existente

Confirmado pelo mapeamento sanitizado:

- o trigger é `AFTER INSERT FOR EACH ROW` em `app_69cc5d8d80_leads`;
- um novo lead físico pode acionar o fluxo existente;
- replay idempotente e recorrência sem insert não acionam o trigger novamente;
- nome, telefone, `origem=heber-reis-imoveis` e `canal=site` existem na linha do lead.

Não confirmado sem revisar/alterar a implementação existente:

- se a `hyper-api` recebe ou consulta o interesse estruturado;
- disponibilidade de imóvel, referência, finalidade e mensagem na notificação atual;
- confirmação do HTTP 2xx do Telegram;
- timeout, retry, persistência de recibo e reconciliação reais;
- efeito exato de falha do request HTTP do trigger sobre a transação.

Assim, nome, telefone e origem são estruturalmente compatíveis. Imóvel, referência, finalidade e mensagem somente podem ser prometidos após validação administrativa da `hyper-api`; esses dados ficam em `heber_reis_integration.lead_interests`, não na linha principal do lead.

## Resultados locais

- novo lead: um evento e uma entrega simulada;
- reenvio simultâneo: um lead e um evento;
- recorrência: histórico sem novo evento;
- indisponibilidade: retry persistido;
- timeout: retry persistido e entrega posterior;
- limite de tentativas: estado `failed` rastreável;
- interrupção: reconciliação de `delivering` para nova tentativa;
- falha ao enfileirar: lead continua persistido e aceito;
- logs: ausência de PII e credenciais comprovada;
- fluxo comercial completo: campos desejados disponíveis no payload local simulado.

## Limitações

- A outbox desta fase é uma implementação local em memória para validação; não está conectada ao site nem ao CRM real.
- O trigger atual representa delegação, não comprovação de entrega no Telegram.
- A garantia operacional real exige persistência de estado e confirmação explícita pela infraestrutura existente.
- Não se considera validado o comportamento concorrente do trigger real ou dos outros canais.
- `CRM_INTEGRATION_ENABLED=false` permanece preservado.

Nenhum bot paralelo foi criado e nenhuma mensagem real foi enviada.
