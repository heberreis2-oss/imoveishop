# Pendências bloqueantes para produção

1. **Identidade da Edge Function:** definir e provar como o runtime assumirá privilégio equivalente a `heber_reis_lead_writer`. A role proposta é `NOLOGIN`; usar `service_role` seria privilégio excessivo. Confirmar também a exposição/chamada do schema `heber_reis_integration`.
2. **Caminho único de Telegram:** aprovar que o `telegram-alert`/`hyper-api` permanecerá único emissor. A outbox local não pode coexistir como segundo sender.
3. **Semântica do trigger:** validar, em ambiente autorizado, se falha/timeout do request HTTP pode abortar a transação que cria o lead.
4. **Entrega real:** confirmar que a `hyper-api` verifica HTTP 2xx, timeout e corpo de erro do Telegram e definir recibo, retry e reconciliação persistentes.
5. **Payload da notificação:** confirmar quais campos a `hyper-api` recebe ou consulta. Imóvel, referência, finalidade e mensagem não estão na linha principal.
6. **Credenciais expostas:** rotacionar coordenadamente token Telegram e credencial privilegiada incorporada ao trigger, com inventário de consumidores e rollback.
7. **Concorrência externa:** testar em ambiente não produtivo a deduplicação contra Vellance, GPTMaker e demais entradas. A prova local cobre somente o novo pipeline.
8. **Governança:** aprovar texto de consentimento, base legal, retenção, descarte, atendimento a titulares e acesso operacional.
9. **SQL:** revisão administrativa final de nomes de policies, ownership, grants, retenção e compatibilidade do trigger antes de qualquer aplicação.
10. **Recuperação operacional:** comprovar recuperação coordenada de Auth, Storage, Functions, secrets e integrações externas; o restore PostgreSQL isolado não cobre esses serviços.
11. **Teste real controlado:** somente após os itens anteriores, executar lead sintético autorizado e confirmar CRM, histórico, notificação única e logs seguros.

Nenhum item desta lista autoriza operação remota.
