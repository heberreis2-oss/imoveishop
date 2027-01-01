# Checklist de pendências de produção — Fase 5.2-B

## Estrutura e semântica

- [x] Colunas, tipos, nulabilidade e defaults das duas tabelas mapeados.
- [x] PKs, FK, status permitido e índices mapeados.
- [x] Políticas RLS aplicáveis avaliadas.
- [x] Trigger `telegram-alert` resumido sem material sensível.
- [ ] Confirmar taxonomia de `lead_history.action`.
- [ ] Confirmar semântica de `resumo` e `observacoes`.
- [ ] Confirmar regra de `corretor_id` e `user_id`.
- [ ] Confirmar mecanismo de atualização de `updated_at`.
- [ ] Confirmar se exports estruturais estão completos para as tabelas relacionadas.

## Persistência e concorrência

- [x] Proposta local de nonce, idempotência, identidade e interesses criada fora de migrations.
- [ ] Revisar nomes, retenção e limpeza de nonces/idempotência.
- [ ] Definir isolamento transacional e estratégia contra corrida.
- [ ] Definir resposta para operação presa em `processing`.
- [ ] Definir criptografia/retenção de mensagem e URL do imóvel.
- [ ] Aprovar ação de histórico para recorrência.

## Identidade e RLS

- [x] Políticas atuais amplas para `authenticated` registradas como risco.
- [ ] Escolher identidade de escrita de mínimo privilégio.
- [ ] Definir owner da futura função transacional.
- [ ] Fixar `search_path`, grants e revokes.
- [ ] Confirmar compatibilidade com pooler/runtime da Edge Function.
- [ ] Auditar impacto antes de qualquer ajuste nas políticas existentes.

## Telegram e integrações existentes

- [x] Trigger confirmado como `AFTER INSERT FOR EACH ROW`.
- [x] Argumentos sensíveis omitidos da documentação e do Git.
- [ ] Confirmar tratamento de resposta, timeout e retry de `http_request`.
- [ ] Decidir se recorrência deve gerar alerta.
- [ ] Definir reconciliação de notificação sem reinserir lead.
- [ ] Rotacionar credenciais expostas antes de ativação.
- [ ] Executar regressão autorizada de GPTMaker, Telegram e Vellance Core.

## LGPD e operação

- [ ] Aprovar base legal, consentimento, retenção e descarte.
- [ ] Definir acesso e mascaramento de mensagens e interesses.
- [ ] Definir RTO/RPO e recuperação operacional completa.
- [ ] Aprovar volume, SLA, timeout e limites finais.

## Gates remotos

- [ ] Revisar a proposta SQL por responsável do CRM.
- [ ] Autorizar migration incremental versionada.
- [ ] Testar em ambiente remoto não produtivo com dados fictícios.
- [ ] Autorizar secrets e deploy separadamente.
- [ ] Manter `CRM_INTEGRATION_ENABLED=false` até aceite final.

Nenhum item pendente foi considerado resolvido por inferência.
