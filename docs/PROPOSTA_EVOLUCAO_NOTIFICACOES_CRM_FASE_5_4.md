# Proposta não aplicada — rastreabilidade das notificações

Esta proposta existe porque o trigger HTTP comprova apenas delegação, não entrega. Nenhuma alteração foi aplicada.

## Opção preferencial

Evoluir o mecanismo existente, sem criar bot ou canal paralelo:

1. `telegram-alert` continua sendo o único ponto de acionamento para novos leads.
2. `hyper-api` passa a validar explicitamente status e corpo seguro da resposta do Telegram.
3. Um estado persistente por operação registra `pending`, `delivering`, `retry_scheduled`, `delivered` ou `failed`.
4. `request_id` ou outro identificador único aprovado impede notificações duplicadas.
5. Um reconciliador restrito recupera pendências sem reinserir o lead.
6. Recorrências permanecem sem alerta até nova aprovação.

## Dados da mensagem

O trigger sobre a tabela de leads dispõe estruturalmente de nome, telefone, origem e canal. Para incluir imóvel, referência, finalidade e mensagem, a `hyper-api` precisaria consultar o interesse pelo vínculo aprovado da operação. Essa consulta deve ser autorizada com privilégio mínimo e não pode ser presumida.

## Gate

Antes de qualquer mudança: revisar código atual da `hyper-api`, confirmar payload do trigger, aprovar schema/retention/RLS, rotacionar credenciais, testar fora de produção e preparar rollback. Se o mecanismo existente já oferecer recibo e reconciliação equivalentes, esta proposta deve ser descartada em favor dele.
