# Relatório consolidado — Fases 5.5 e 5.6

Data: 11/12/2026
Checkpoint de origem: `6116f027b520b31d224ba2f89d234986990985e2`

## Resultado

A integração comercial foi validada localmente do formulário até a notificação simulada, sempre com dados fictícios e `CRM_INTEGRATION_ENABLED=false`. Nenhum ambiente remoto, backup com dados pessoais, credencial real, Telegram ou CRM foi acessado.

O resultado é **apto para iniciar uma implantação controlada, mas não apto para ativação em produção**. Os bloqueios estão em `PENDENCIAS_BLOQUEANTES_PRODUCAO_CRM.md`.

## Matriz de validação

- Fluxo completo: formulário → API de mesma origem → validação/antispam → HMAC-SHA-256 → handler da futura Edge Function → persistência simulada → notificação simulada aprovado.
- Rastreamento: origem fixa `heber-reis-imoveis`, página, finalidade, ID/referência/URL do imóvel publicado e os cinco parâmetros UTM são preservados. O servidor recompõe dados do imóvel; o navegador não os torna autoritativos.
- Segurança: HMAC válido/inválido, janela temporal, nonce/replay, idempotência, rate limiting, honeypot, tempo mínimo, payload fechado, RLS e grants sintéticos aprovados. Logs testados sem telefone, e-mail, conteúdo ou segredo.
- Integridade: novo lead, recorrência, histórico, conflito de identidade, rollback, retry, timeout, reconciliação e supressão de duplicidade aprovados localmente.
- Concorrência PostgreSQL: duas sessões simultâneas retornaram `created` e `replayed`; resultado final de 1 lead, 1 request, 1 interesse e 1 notificação sintética.
- Experiência: estados enviando/sucesso/erro/indisponível, validação de campos, consentimento, controles com 44 px ou mais e canais WhatsApp preservados. Sucesso somente ocorre após resposta positiva do pipeline.
- Responsividade: inspeção real em Chromium nas larguras representativas de desktop, tablet e celular. Foi reforçado o isolamento de largura dos filhos do layout e do formulário para impedir estouro intrínseco em telas estreitas.

## Consistência entre camadas

- O contrato TypeScript e a função SQL usam as mesmas identidades de request, hash, contato, origem, canal, campanha, imóvel, mensagem e consentimento.
- A tabela real de leads recebe apenas colunas confirmadas: `nome`, `telefone`, `email`, `origem`, `canal`, `status`, `corretor_id`, `resumo`, `observacoes` e `assumed_at`.
- Dados comerciais adicionais ficam na proposta isolada `lead_interests`; não foram inventadas colunas no CRM.
- Recorrências geram histórico e interesse, sem alterar status, corretor, resumo ou observações.
- A Edge Function ainda é uma fábrica local sem binding de runtime. O adaptador RPC é tipado, mas a forma de assumir a role restrita e expor o schema da RPC não está confirmada.

## Notificações

A outbox da Fase 5.4 é exclusivamente um simulador de estados e **não deve ser implantada**. Em produção, o `telegram-alert` e a `hyper-api` existentes devem permanecer como único caminho de envio. `delegated_existing_trigger` significa delegação, não entrega confirmada.

O trigger enxerga estruturalmente nome, telefone, origem e canal na linha nova. Imóvel, referência, finalidade e mensagem ficam em `lead_interests` e somente poderão aparecer no Telegram se a implementação existente for autorizada e validada para consultá-los. O efeito de falhas HTTP do trigger sobre a transação e a validação de HTTP 2xx pela `hyper-api` continuam não comprovados.

## Verificações executadas

- testes Node: 45 aprovados, 0 falhas;
- TypeScript: aprovado;
- ESLint com zero warnings: aprovado;
- build Next.js 16.5.1: aprovado após o ajuste responsivo;
- `npm audit --audit-level=high`: 0 vulnerabilidades;
- PostgreSQL 17 descartável, sem porta publicada: scripts transacionais, rollback, RLS, grants, limpeza e concorrência aprovados;
- varredura de credenciais, backups rastreados, bundle público e `git diff --check`: aprovadas no fechamento;
- feature flag: mantida desligada.

Os avisos `MODULE_TYPELESS_PACKAGE_JSON` dos testes são informativos e não alteraram o resultado. A simulação local não comprova funcionamento em produção nem concorrência com os outros canais do CRM.

## Alteração corretiva

Foi adicionada contenção `min-width: 0` aos filhos de `.detail-layout` e ao formulário comercial. A mudança é estritamente visual e evita que conteúdo intrínseco expanda o grid em telas estreitas; nenhuma regra comercial foi alterada.

## Conclusão

As Fases 5.5 e 5.6 encerram a validação local e a preparação documental. A integração permanece inativa. Qualquer rotação, SQL remoto, secret, deploy, teste real ou ativação depende de autorização expressa e dos gates administrativos.
