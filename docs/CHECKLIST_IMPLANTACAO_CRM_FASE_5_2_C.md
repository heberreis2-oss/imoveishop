# Checklist de implantação — CRM Fase 5.2-C

Este checklist é um gate futuro; não autoriza produção.

## Segurança e governança

- [ ] Rotacionar coordenadamente todas as credenciais anteriormente expostas.
- [ ] Aprovar nomes, owner, writer, policies, grants e retenção com o responsável pelo CRM.
- [ ] Confirmar que a Edge Function assumirá somente o papel writer, sem `service_role` geral.
- [ ] Provisionar segredo HMAC e pepper por canal seguro, com IDs e processo de rotação.
- [ ] Revisar LGPD: base legal, consentimento, retenção, direitos e minimização.

## Compatibilidade

- [ ] Revalidar o esquema imediatamente antes da migration.
- [ ] Confirmar colisões de nomes de roles, schema, policies e functions.
- [ ] Validar concorrência com os demais canais do CRM em ambiente autorizado não produtivo.
- [ ] Confirmar semântica definitiva do histórico e a política para recorrências.
- [ ] Confirmar comportamento real do trigger `telegram-alert`, HTTP, timeout e retry.

## Implantação reversível

- [ ] Gerar novo backup e comprovar leitura/restauração antes da mudança.
- [ ] Transformar a proposta em migration exclusiva do CRM somente após autorização.
- [ ] Aplicar primeiro em ambiente isolado equivalente e executar toda a suíte SQL.
- [ ] Publicar a Edge Function ainda com `CRM_INTEGRATION_ENABLED=false`.
- [ ] Configurar observabilidade sem PII, limites e alertas.
- [ ] Executar smoke test fictício sem Telegram real.
- [ ] Ativar gradualmente somente após aprovação objetiva.

## Rollback

- [ ] Desativar imediatamente a feature flag.
- [ ] Revogar execução do writer e retirar a nova função da rota.
- [ ] Preservar leads aceitos; não apagar registros automaticamente.
- [ ] Reverter somente objetos novos após auditoria de dependências.
- [ ] Restaurar backup apenas como último recurso e por procedimento aprovado.
