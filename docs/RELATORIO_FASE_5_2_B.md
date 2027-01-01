# Relatório técnico — Fase 5.2-B

Data: 11/12/2026

Checkpoint de origem: `3ca7a5d0a41a10578a1f8dab56bf5d42f0412a90`.

## Escopo executado

Foram lidos somente os três CSVs estruturais autorizados, fora do repositório. Não foram abertos dump, backup PostgreSQL, exports de dados, registros de clientes, usuários ou históricos.

O arquivo de constraints/triggers foi processado com filtro de sensibilidade. A definição do trigger não foi reproduzida; somente momento, evento, granularidade e nome do executor foram registrados.

## Resultados

- Estrutura real de leads e histórico mapeada.
- Tipos, nulabilidade, defaults, PKs, FK, `CHECK` de status e índices documentados.
- RLS ativo e políticas de escrita amplas para `authenticated` identificadas.
- Trigger de Telegram confirmado como `AFTER INSERT FOR EACH ROW`.
- Adaptador tipado criado para as colunas confirmadas.
- Campos administrativos ambíguos permanecem nulos.
- Persistência adicional desenhada em quatro tabelas isoladas.
- Proposta SQL armazenada fora de `supabase/migrations` e não aplicada.
- Estratégia de identidade de mínimo privilégio documentada, sem criação de role ou segredo.
- Testes usam apenas dados sintéticos.

## Decisões conservadoras

- `origem = heber-reis-imoveis`, `canal = site` e `status = novo`.
- Não usar `resumo` ou `observacoes` sem confirmação semântica.
- Não atribuir corretor automaticamente.
- Recorrência não muda status.
- Novo lead pode acionar o trigger existente uma vez; replay não reinsere.
- Recorrência não agenda Telegram até decisão administrativa.
- Nenhuma alteração nas políticas RLS ou no trigger existente.

## Limitações

- CSV estrutural não explica comportamento de aplicação ou taxonomias da interface.
- DDL do trigger não comprova resposta HTTP, retry ou efeito de falha.
- A completude dos exports para objetos relacionados não foi presumida.
- A função transacional e a identidade de execução não foram implementadas.
- A proposta SQL não foi executada nem validada contra PostgreSQL real.
- A feature flag permanece desativada.

## Validações

- Testes automatizados: 34/34 aprovados, incluindo 3 testes novos do adaptador estrutural.
- Typecheck: aprovado.
- ESLint: aprovado sem avisos.
- Build Next.js: compilação, TypeScript e geração de páginas aprovados.
- Varredura de credenciais no repositório: nenhum padrão sensível encontrado.
- Backups e CSVs estruturais no Git: nenhum incorporado.
- `CRM_INTEGRATION_ENABLED=false` preservado.
- `git diff --check`: aprovado.

O build terminou com código zero e repetiu a asserção ambiental `UV_HANDLE_CLOSING` do Node/libuv no Windows, já registrada nas fases anteriores.

## Próximo gate recomendado

Revisão administrativa das pendências do checklist, seguida de autorização específica para transformar a proposta em migration versionada e testá-la somente em ambiente isolado/não produtivo. Deploy, secrets e produção continuam fora do escopo.
