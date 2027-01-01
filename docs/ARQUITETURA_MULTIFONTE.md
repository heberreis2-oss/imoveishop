# Arquitetura multifonte — Fase 04.3, bloco 1

## Decisão

`properties` permanece como modelo canônico utilizado pelo site e pelo painel. Dados externos ficam isolados em `property_source_records`; nenhuma resposta de fornecedor é publicada diretamente. Assim, troca ou inclusão de fornecedor não exige reconstruir catálogo, SEO ou páginas públicas.

Cada imóvel possui uma origem principal em `data_sources`. A fonte técnica `manual` é criada pela migração e atribuída aos registros existentes. Fontes futuras usam `adapter_key`, enquanto `secret_reference` guarda somente uma referência opaca para um cofre futuro — nunca credenciais.

## Sincronização futura

- `(source_id, external_id)` impede duplicidades dentro da mesma fonte.
- `imported_payload` preserva o último espelho recebido para auditoria e nova normalização.
- Os valores publicados continuam nas tabelas canônicas.
- `manual_override_fields` impede que sincronizações sobrescrevam campos personalizados pelo corretor.
- `publication_status` permanece independente da disponibilidade ou do estado da integração.
- `last_seen_at`, `last_synced_at`, `unavailable_since`, `status` e `last_error` tratam indisponibilidade sem apagar o imóvel.
- `integration_sync_runs` e `integration_sync_items` registram execuções, contadores, cursores e falhas.
- `PropertySourceAdapter` define o contrato genérico de fornecedores; não existe adaptador DWV ou chamada externa neste bloco.

## Segurança

As quatro tabelas novas não possuem leitura pública. Somente usuários autenticados que passam por `private.is_admin()` podem consultar ou alterar fontes e histórico. A migração não adiciona credencial, endpoint externo, função `SECURITY DEFINER` ou política de Storage.

## Riscos e limites

- O formato real da API DWV ainda é desconhecido; o payload bruto reduz o risco, mas o mapeamento será definido somente após documentação e autorização.
- Construtoras, empreendimentos, plantas e unidades continuam canônicos. Mapeamentos externos específicos podem ser adicionados incrementalmente quando um contrato real exigir, evitando modelagem especulativa.
- A migração adiciona enums e tabelas; depois de aplicada, alterações devem ocorrer por nova migração, nunca editando seu histórico.
- A sincronização concorrente exigirá idempotência e bloqueio por fonte no bloco futuro.

## Aplicação

`202612080003_multisource_architecture.sql` foi aplicada isoladamente ao projeto `ahcvqxrlpiudpnjbvryp` em 2026-12-08, após autorização explícita. `multisource_security_checks.sql`, os testes administrativos e a regressão das fases anteriores foram aprovados; o lint remoto não encontrou erros e nenhuma fixture permaneceu.
