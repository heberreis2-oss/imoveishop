# Relatório técnico — Fase 5.2-C

Data: 11/12/2026

Checkpoint de origem: `ad4b527a1431e613de1b7838739372b90409e0bc`.

## Resultado

A persistência transacional foi concluída e validada exclusivamente em PostgreSQL 17 descartável, sem rede e sem porta publicada. O ambiente continha apenas a estrutura equivalente confirmada e dados sintéticos; o banco restaurado do CRM e o banco local do site não foram usados.

Foram implementados:

- nonces persistentes com expiração e reivindicação atômica;
- idempotência concorrente vinculada à chave, ao `request_id` e ao hash do payload;
- recepção transacional de novo lead ou novo interesse;
- identidades por fingerprints HMAC de telefone e e-mail;
- detecção conservadora de conflitos de identidade;
- histórico para recorrências sem alterar status, corretor, resumo ou observações;
- estado persistente da decisão de notificação;
- limpeza administrativa de nonces e requisições concluídas expiradas;
- roles `NOLOGIN`, ownership dedicado, RLS nominada e execução restrita;
- adaptadores locais para as duas futuras RPCs, sem cliente remoto ou credencial;
- trigger sintético equivalente, sem qualquer chamada externa.

## Falha encontrada e correção

O primeiro ensaio comprovou que grants de tabela isolados não atravessam a RLS existente. A proposta foi corrigida com políticas nominadas exclusivamente para `heber_reis_integration_owner`. O writer continua sem acesso direto às tabelas e recebe somente `EXECUTE` nas funções de nonce e recepção. `anon` e `authenticated` não acessam o esquema ou as funções da integração.

## Validação transacional

- novo lead: uma inserção, um interesse e uma notificação sintética;
- recorrência: mesmo lead, novo interesse e histórico, sem nova notificação;
- replay: resposta persistida, sem nova escrita;
- concorrência: duas sessões simultâneas produziram respostas `created` e `replayed`, com um lead, uma requisição e uma notificação;
- conflito de identidade: rejeitado, sem resíduo da requisição;
- falha do trigger sintético: lead e requisição revertidos integralmente;
- limpeza: nonce expirado removido;
- permissões: acessos inesperados rejeitados e privilégios do writer limitados;
- HMAC válido/inválido, expiração, replay e feature flag: cobertos pela suíte da Edge Function local;
- dados e logs: somente valores fictícios, sem segredo ou dado pessoal real.

## Limitações

- A proposta não foi aplicada ao CRM e não comprova compatibilidade operacional em produção.
- A ausência de duplicidade com outros canais permanece não comprovada até teste concorrente autorizado no CRM real.
- O efeito real do trigger HTTP, timeout, retry e falhas do Telegram não foi testado.
- A criação das policies e roles exige revisão administrativa e aplicação versionada futura.
- Retenção LGPD, janela de limpeza e taxonomia definitiva do histórico ainda dependem de aprovação.
- A feature flag permanece `false`; não há formulário conectado, deploy, secret ou acesso remoto.

## Artefatos

- `supabase/proposals/202612110001_heber_reis_crm_integration_PROPOSAL.sql` — proposta revisada, fora de migrations.
- `supabase/proposals/tests/001_crm_equivalent_schema.sql` — estrutura sintética equivalente.
- `supabase/proposals/tests/002_transactional_checks.sql` — assertions transacionais e de privilégio.
- `src/lib/crm-integration/postgres-rpc-adapter.ts` — adaptadores tipados por injeção de RPC.
- `tests/crm-postgres-rpc-adapter.test.ts` — testes sem conexão externa.

Nenhuma operação remota, migration, deploy, notificação real ou push foi executado.
