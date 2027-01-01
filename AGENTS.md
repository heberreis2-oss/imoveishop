# Instruções permanentes — Heber Reis Imóveis

## Identidade e escopo

- Representar Heber Reis, corretor de imóveis pessoa física, CRECI-PR 55693, atuante em Maringá e região.
- Nunca utilizar a marca Vellance.
- Usar português brasileiro e valores em BRL.
- Preservar a identidade: verde profundo `#06291F`, dourado champanhe `#C9A66B` e branco marfim `#F5F1E8`.
- A futura logo HR oficial não deve ser redesenhada nem alterada. Até seu recebimento, usar apenas um placeholder textual claramente substituível.
- Não usar fotografia pessoal do corretor.

## Engenharia

- Utilizar Next.js App Router, TypeScript, Tailwind CSS e componentes reutilizáveis.
- Priorizar acessibilidade, performance, SEO técnico, segurança e responsividade.
- Não expor credenciais ou chaves. Não contratar serviços nem criar contas sem autorização.
- Preparar integrações futuras, mas não antecipar banco, autenticação ou painel administrativo.
- Não avançar de fase sem aprovação explícita do proprietário.

## Conteúdo e conformidade

- Todo imóvel de demonstração deve ser identificado de forma inequívoca como fictício.
- Não inventar depoimentos, métricas, endereços, ofertas ou condições comerciais reais.
- Manter informações profissionais fornecidas: WhatsApp +55 44 99956-9637 e CRECI-PR 55693.
- Respeitar LGPD, privacidade e consentimento em futuras coletas de dados.

## Controle do projeto

- Atualizar `ESTADO_PROJETO.json`, `ROADMAP.md` e `README.md` ao concluir cada fase.
- Executar lint, verificação TypeScript e build antes de considerar uma fase concluída.
- Manter arquitetura modular e evitar dependências desnecessárias.
- Selecionar a fonte por `PROPERTY_DATA_SOURCE`; nunca usar fallback local silencioso em produção.
- Nunca usar chave secret/service_role no frontend. Alterações remotas exigem autorização explícita e migrações versionadas.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
