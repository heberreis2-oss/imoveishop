# Mapeamento estrutural do CRM — Fase 5.2-B

Data: 11/12/2026

Fonte: leitura local e restrita de `estrutura_colunas.csv`, `politicas_rls.csv` e `constraints_indices_triggers.csv`. Nenhum backup, dump ou CSV com dados pessoais foi aberto. Os arquivos-fonte permanecem fora do Git.

## Tabela de leads

Tabela: `public.app_69cc5d8d80_leads`.

| Coluna | Tipo | Nulo | Default | Uso proposto |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | não | `gen_random_uuid()` | identificador gerado pelo CRM |
| `nome` | `text` | não | — | `contact.name` |
| `telefone` | `text` | sim | — | telefone E.164 normalizado |
| `email` | `text` | sim | — | e-mail normalizado conservadoramente |
| `origem` | `text` | sim | `manual` | valor explícito `heber-reis-imoveis` |
| `canal` | `text` | sim | `site` | valor compatível `site` |
| `status` | `text` | não | `novo` | valor inicial `novo` |
| `corretor_id` | `uuid` | sim | — | nulo até regra de atribuição confirmada |
| `resumo` | `text` | sim | — | nulo; semântica administrativa não confirmada |
| `observacoes` | `text` | sim | — | nulo; semântica administrativa não confirmada |
| `assumed_at` | `timestamptz` | sim | — | nulo; controlado pelo fluxo existente |
| `created_at` | `timestamptz` | não | UTC atual | omitido no insert |
| `updated_at` | `timestamptz` | não | UTC atual | omitido no insert; atualização automática não confirmada |

Não há constraint de unicidade por telefone ou e-mail no export autorizado.

## Tabela de histórico

Tabela: `public.app_69cc5d8d80_lead_history`.

| Coluna | Tipo | Nulo | Default | Uso proposto |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | não | `gen_random_uuid()` | identificador gerado pelo CRM |
| `lead_id` | `uuid` | não | — | FK do lead |
| `user_id` | `uuid` | sim | — | nulo para evento server-to-server |
| `action` | `text` | não | — | candidato `heber_reis_interest_received` |
| `description` | `text` | sim | — | descrição mínima, sem telefone/e-mail |
| `old_status` | `text` | sim | — | nulo; recorrência não muda status |
| `new_status` | `text` | sim | — | nulo; recorrência não muda status |
| `created_at` | `timestamptz` | não | UTC atual | omitido no insert |

O valor candidato de `action` depende de aprovação administrativa porque o export estrutural não descreve a taxonomia usada pela interface.

## Constraints e relacionamentos

- PK de leads: `id`.
- PK de histórico: `id`.
- FK `lead_history.lead_id -> leads.id` com `ON DELETE CASCADE`.
- `status` aceita somente: `novo`, `contato_iniciado`, `qualificado`, `agendamento`, `proposta`, `fechado` ou `perdido`.
- Não foi encontrada FK exportada para `corretor_id` ou `user_id`; ausência no CSV não prova inexistência de semântica aplicacional.

## Índices existentes

- Leads: PK única em `id`.
- Leads: índices simples em `corretor_id`, `created_at DESC` e `status`.
- Histórico: PK única em `id`.
- Histórico: índices simples em `lead_id` e `created_at DESC`.
- Não há índice exportado em `telefone`, `email`, `origem` ou `canal`.

## RLS

RLS está ativo nas duas tabelas.

- Histórico INSERT: role `authenticated`, `WITH CHECK true`.
- Histórico SELECT: role `authenticated`, `USING true`.
- Leads INSERT: role `authenticated`, `WITH CHECK true`.
- Leads SELECT: role `authenticated`, condicionado a perfil aprovado.
- Leads UPDATE: role `authenticated`, `USING true`; não foi exportado `WITH CHECK` específico.

Avaliação: as políticas de escrita são amplas para qualquer sessão `authenticated`. A nova integração não deve depender delas como mecanismo de mínimo privilégio. Alterá-las pode quebrar fluxos existentes e exige auditoria administrativa separada.

## Trigger `telegram-alert`

Resumo estrutural sanitizado:

- tabela: `app_69cc5d8d80_leads`;
- momento: `AFTER`;
- evento: `INSERT`;
- granularidade: `FOR EACH ROW`;
- executor: `supabase_functions.http_request`;
- argumentos: deliberadamente omitidos porque contêm material sensível.

Consequências:

- cada insert físico de lead pode disparar uma solicitação ao fluxo existente;
- idempotência precisa impedir um segundo insert, não apenas uma segunda resposta;
- lead recorrente registrado apenas no histórico não dispara esse trigger;
- sucesso HTTP, retries e efeito transacional do executor não são demonstrados pelo DDL exportado;
- o trigger não será modificado pela integração proposta.

## Compatibilidade com o contrato v1

Compatível diretamente:

- nome, telefone, e-mail;
- origem e canal em campos textuais;
- estado inicial `novo`;
- relacionamento de histórico por `lead_id`;
- histórico textual sem mudança de status.

Exige estrutura incremental isolada:

- nonce e expiração;
- idempotency key, hash e resposta original;
- fingerprints de identidade;
- origem/canal detalhados, imóvel e versão de consentimento;
- estado de notificação por operação.

Exige confirmação administrativa:

- taxonomia válida para `action` no histórico;
- significado esperado de `resumo` e `observacoes`;
- regra de atribuição de `corretor_id`;
- manutenção de `updated_at`;
- comportamento desejado de alerta para interesse recorrente;
- identidade técnica e ownership da futura função transacional.

## Persistência transacional proposta

A proposta SQL local cria quatro tabelas isoladas:

- `heber_reis_integration_nonces`: unicidade de `(key_id, nonce)` e expiração;
- `heber_reis_integration_requests`: idempotência, hash, resultado e notificação;
- `heber_reis_lead_identities`: fingerprints HMAC de telefone/e-mail vinculados ao lead;
- `heber_reis_lead_interests`: origem, imóvel, mensagem e consentimento por solicitação.

Operação futura ideal, em uma única transação:

1. reservar nonce;
2. reservar idempotency key;
3. consultar fingerprints com bloqueio apropriado;
4. inserir lead ou identificar recorrência/conflito;
5. inserir identidade quando novo;
6. inserir interesse estruturado;
7. inserir histórico para recorrência, se a ação for aprovada;
8. concluir resposta idempotente e estado de notificação;
9. commit.

O insert de novo lead delegaria a notificação ao trigger existente e registraria `delegated_existing_trigger`. Replays não inserem lead. Para recorrência, o estado permanece `not_requested` até decisão administrativa; nenhum novo mecanismo de Telegram foi presumido.

## Identidade de escrita

Requisitos:

- não usar usuário humano;
- não expor `service_role` ao site;
- não conceder acesso direto amplo às tabelas;
- permitir somente execução da operação transacional com contrato fechado;
- segredo armazenado apenas na Edge Function;
- ownership e `search_path` fixos e revisados;
- revogar execução de `public`, `anon` e `authenticated` por padrão.

Alternativas que exigem decisão:

1. role PostgreSQL dedicado com conexão server-side e `EXECUTE` apenas em função estreita;
2. identidade JWT dedicada, se houver forma segura de emitir e restringir claims no ambiente existente;
3. Edge Function com credencial privilegiada confinada e RPC estreita, reconhecendo que a credencial ainda é ampla.

A alternativa 1 oferece o menor privilégio no banco, mas requer confirmar suporte operacional de conexão, pooler e gestão do segredo. Nenhuma identidade foi criada nesta fase.
