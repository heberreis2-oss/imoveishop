# Proposta de substituição da credencial privilegiada do trigger

Status: preparada e validada localmente; nenhuma operação remota autorizada ou executada.

## Objetivo

Substituir o header privilegiado incorporado ao `telegram-alert` por autenticação HMAC dedicada. O CRM, o bot, a `hyper-api`, a tabela de leads e o nome do trigger permanecem os mesmos.

## Controles

- segredo HMAC dedicado, armazenado no Vault do CRM e nos secrets da Edge Function;
- assinatura SHA-256 sobre `timestamp.nonce.payload`, com janela máxima de cinco minutos;
- nonce UUID consumido atomicamente em tabela protegida; a repetição retorna conflito e não envia outro alerta;
- comparação criptográfica na `hyper-api` antes do envio ao Telegram;
- nenhum `service_role` no trigger final;
- nenhum JWT no trigger final;
- função de trigger com `SECURITY DEFINER`, `search_path` fixo e `EXECUTE` revogado de `public`;
- trigger legado renomeado e desativado, mas preservado durante a janela de rollback;
- remoção do trigger legado e revogação da credencial exposta somente após validação dos consumidores.

## Sequência controlada

1. Criar o mesmo segredo aleatório em `HYPER_API_WEBHOOK_SECRET` e no Vault como `hyper_api_webhook_secret`.
2. Configurar `HYPER_API_REQUIRE_HMAC=false` e publicar a `hyper-api` preparada, preservando inicialmente `verify_jwt=true`.
3. Cadastrar temporariamente a chave `anon` JWT no Vault como `hyper_api_anon_jwt`; nunca usar `service_role`.
4. Aplicar a proposta 004. O trigger original passa a `telegram-alert-legacy` e fica desativado; o novo `telegram-alert` usa HMAC, nonce persistente e a chave `anon` apenas para atravessar o gateway atual.
5. Executar um único teste fictício autorizado e confirmar CRM, Vellance e Telegram.
6. Publicar a mesma `hyper-api` com `verify_jwt=false` e configurar `HYPER_API_REQUIRE_HMAC=true`. A autenticação passa a ser exclusivamente HMAC.
7. Aplicar a proposta 005 para remover também a chave `anon` dos headers do trigger.
8. Executar um único teste fictício autorizado e confirmar ausência de regressão.
9. Após a janela de rollback, excluir `telegram-alert-legacy` e remover `hyper_api_anon_jwt` do Vault.
10. Revogar ou rotacionar a credencial privilegiada exposta somente após confirmar seus consumidores externos. Se for uma legacy `service_role` derivada do JWT secret, a rotação deve ser tratada como mudança global e não como revogação isolada.

## Comandos preparados

Todos os comandos abaixo exigem autorização separada antes da execução.

### Publicação compatível da hyper-api

Cadastre `HYPER_API_WEBHOOK_SECRET` diretamente na interface protegida de Edge Function Secrets e o mesmo valor como `hyper_api_webhook_secret` na interface protegida do Vault. Não passe o valor na linha de comando. Depois execute:

```powershell
npx --yes supabase@3.6.0 secrets set `
  "HYPER_API_REQUIRE_HMAC=false" `
  --remote=lwqjdxvzxollwkcqmbjc `
  --yes

& 'K:\HEBER-REIS-IMOVEIS\deploy-hyper-api.ps1'
```

### SQL da primeira troca

Executar no SQL Editor somente depois de criar no Vault os secrets `hyper_api_webhook_secret` e `hyper_api_anon_jwt`:

```text
supabase/proposals/004_replace_privileged_telegram_trigger_PROPOSAL.sql
```

Rollback correspondente:

```text
supabase/proposals/004_replace_privileged_telegram_trigger_ROLLBACK.sql
```

### Corte final sem JWT

Publicar a `hyper-api` com `--no-verify-jwt`, manter o mesmo segredo HMAC e configurar:

```powershell
npx --yes supabase@3.6.0 secrets set `
  "HYPER_API_REQUIRE_HMAC=true" `
  --remote=lwqjdxvzxollwkcqmbjc `
  --yes
```

Depois, aplicar:

```text
supabase/proposals/005_remove_legacy_jwt_from_telegram_trigger_PROPOSAL.sql
```

## Critérios de interrupção

- `verify_jwt`, versão ou status da função divergir do passo autorizado;
- ausência ou duplicação do trigger `telegram-alert`;
- notificação não chegar ou chegar duplicada;
- fluxo Vellance deixar de produzir o formato original;
- qualquer valor secreto aparecer em saída, log ou definição não prevista;
- consumidor confirmado ainda depender da credencial privilegiada antiga.

## Revogação

A credencial privilegiada antiga não será revogada junto com a proposta 004. Primeiro o caminho HMAC deve operar, a proposta 005 deve remover JWT do trigger e os consumidores externos devem ser confirmados. Só então será apresentada uma operação de revogação específica para o tipo real da chave, sem desativação indiscriminada das chaves legadas.

Antes de desativar as chaves legadas, o CRM Atoms deve trocar a chave `anon` por uma chave publicável e a função `app_69cc5d8d80_receive_lead` deve trocar `SUPABASE_SERVICE_ROLE_KEY` pela chave secreta nomeada `gptmaker-receiver`, obtida de `SUPABASE_SECRET_KEYS`. A proposta local falha de forma fechada e não possui fallback para a chave legada.
