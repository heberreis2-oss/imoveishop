# Supabase — aplicação manual da Fase 03

Nenhuma migração é executada automaticamente. Use o SQL Editor do projeto `heber-reis-imoveis` somente após autorização explícita.

## Estado remoto

A migração `202612080001` foi aplicada manualmente, validada e registrada no histórico remoto do projeto `ahcvqxrlpiudpnjbvryp`. Os testes de RLS e Storage, o lint do esquema e o Security Advisor foram aprovados em 2026-12-08. Não reaplique a migração inicial.

A migração incremental `202612080002_admin_auth.sql` foi aplicada e validada remotamente. Ela cria a lista fechada de administradores, a função de autorização e políticas administrativas de RLS/Storage sem alterar as políticas públicas existentes.

A migração incremental `202612080003_multisource_architecture.sql` foi aplicada isoladamente e validada remotamente. `tests/multisource_security_checks.sql`, os testes administrativos e a regressão da Fase 03 foram aprovados sem registros residuais.

A migração incremental `202612080004_property_management.sql` foi aplicada isoladamente e validada. `tests/property_management_checks.sql` e todas as regressões anteriores foram aprovados sem registros residuais.

## Ordem de aplicação

1. Confirme que está no projeto correto no painel Supabase.
2. Abra **SQL Editor > New query**.
3. Cole e execute `migrations/202612080001_initial_real_estate_schema.sql`. A migração usa uma única transação e será integralmente revertida se ocorrer erro.
4. Verifique o resultado no **Database > Tables** e no **Security Advisor**.
5. Execute, separadamente, as consultas de `tests/security_checks.sql`.
6. Confirme que a consulta de privilégios de escrita retorna zero linhas e que o bloco transacional de tentativas de acesso termina sem exceção.
7. Não execute `seed/demo_seed.sql` em produção. Ele é opcional, fictício e cria somente um rascunho.

## Subetapa 4.1 concluída

O administrador foi convidado pelo Supabase Auth e seu UUID foi vinculado explicitamente a `public.admin_users`. Os testes `admin_auth_preflight.sql`, `admin_auth_checks.sql` e a regressão da Fase 03 foram aprovados. O lint remoto não apresentou erros. O Security Advisor registra somente a proteção contra senhas vazadas, indisponível no plano atual; nenhum serviço pago foi contratado. Convites usam `http://localhost:3000/admin/auth/callback`; a senha é definida somente pela sessão do convite em `/admin/definir-senha`.

## Ativar a fonte Supabase

Depois da migração e dos testes reais, defina no ambiente desejado:

```env
PROPERTY_DATA_SOURCE=supabase
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Se o banco estiver vazio, o catálogo exibirá o estado vazio. Se houver falha de conexão, a interface mostrará erro explícito; dados locais não serão usados como fallback.

## Storage

São preparados três buckets privados:

- `property-photos`: JPEG, PNG, WebP ou AVIF; até 10 MB.
- `property-floor-plans`: JPEG, PNG, WebP ou PDF; até 15 MB.
- `property-materials`: PDF, JPEG, PNG ou WebP; até 20 MB.

Somente arquivos marcados como públicos e associados a imóveis publicados, não demonstrativos e vinculados a empreendimentos públicos podem ser lidos. Não há políticas de upload, alteração ou exclusão para `anon` ou `authenticated`. Vídeos permanecem como URLs externas.

## Visibilidade pública

- Imóveis e empreendimentos com `is_demo=true` nunca são expostos por RLS.
- Registros relacionados herdam a restrição do imóvel ou empreendimento.
- Plantas e unidades exigem `is_public=true`; unidades ligadas a imóvel em rascunho ou demonstrativo permanecem privadas.
- `site_settings` expõe somente registros com `is_public=true` e não permite escrita pública.
- `tests/security_checks.sql` valida leitura e tentativas de escrita como `anon` e `authenticated`, dentro de uma transação revertida ao final.

## Limite atual

As subetapas 4.1 e 4.2 e os blocos 4.3.1 e 4.3.2 estão concluídos. Não há adaptador DWV, chamada externa ou upload novo.
