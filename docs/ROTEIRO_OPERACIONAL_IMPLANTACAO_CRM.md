# Roteiro operacional único — Integração CRM

Este roteiro é sequencial. Nenhuma etapa futura fica autorizada por este documento. Categorias: **A** Codex poderá executar após autorização de implantação; **B** intervenção manual do proprietário/administrador; **C** exige autorização expressa imediatamente antes da execução.

## 0. Gates obrigatórios

1. **B — Aprovação de negócio/LGPD.** Plataforma: documentação administrativa. Página: checklist da fase. Ação: aprovar consentimento, recorrência, retenção e responsáveis. Risco: tratamento sem base ou regra ambígua. Esperado: decisões assinadas. Verificação: checklist completo. Recuperação: manter integração desligada e revisar decisões.
2. **B — Janela e responsáveis.** Plataforma: operação interna. Página: plano de mudança. Ação: definir janela, contatos de Vellance/CRM/GPTMaker/Telegram e autoridade de rollback. Risco: indisponibilidade sem coordenação. Esperado: responsáveis presentes. Verificação: aceite de todos. Recuperação: cancelar janela.
3. **C — Autorizar acessos remotos de leitura.** Plataforma: Supabase/Vellance/GPTMaker/Telegram. Ação: autorizar inventário sem mutação. Risco: acesso a produção. Esperado: evidências sanitizadas. Verificação: logs de auditoria. Recuperação: revogar sessão/token temporário.

## 1. Verificações prévias

4. **B — Vellance.** Plataforma: painel Vellance/Vellance Core; menu de integrações e formulários. Ação: registrar endpoints, consumers e fluxo vigente, sem alterar. Risco: omitir dependência. Esperado: inventário atual. Verificação: lead controlado próprio da Vellance continua no fluxo vigente, somente se houver autorização específica. Recuperação: nenhuma mudança; interromper se houver divergência.
5. **B — CRM.** Plataforma: Supabase do CRM; Database/Functions/Logs/Vault ou Secrets. Ação: conferir saúde, versão das quatro Functions, trigger, RLS, backups e ausência de incidentes. Risco: implantar sobre ambiente degradado. Esperado: baseline datado. Verificação: dashboards e logs. Recuperação: adiar implantação.
6. **B — GPTMaker.** Plataforma: painel GPTMaker; integrações/webhooks. Ação: inventariar URL, autenticação, retries e comportamento de duplicidade sem editar. Risco: quebrar entrada existente. Esperado: baseline. Verificação: configuração exportada de forma sanitizada. Recuperação: não prosseguir.
7. **B — Telegram.** Plataforma: BotFather/painel do bot e Supabase Functions/Logs. Ação: confirmar proprietário, chat permitido, fluxo `hyper-api` e responsáveis. Risco: interrupção de alertas. Esperado: mapa de consumidores. Verificação: sem envio real nesta etapa. Recuperação: não rotacionar.
8. **A — Revisão técnica local.** Ação: conferir hash do código, proposta SQL, testes, flag false e ausência de secrets. Risco: artefato divergente. Esperado: release candidate reproduzível. Verificação: bateria local. Recuperação: descartar candidate.

## 2. Decisões de arquitetura bloqueantes

9. **B/C — Identidade técnica.** Plataforma: Supabase CRM; Database/Roles e Functions/Secrets. Ação: escolher mecanismo suportado para a Edge Function assumir privilégio equivalente ao writer sem `service_role`; validar schema RPC. Risco: privilégio excessivo ou função incapaz de escrever. Esperado: prova em ambiente autorizado não produtivo. Verificação: EXECUTE permitido e leitura/escrita direta negada. Recuperação: revogar role/login/secret criado.
10. **B/C — Notificação única.** Plataforma: arquitetura CRM. Ação: declarar `telegram-alert`/`hyper-api` como único sender e rejeitar deploy da outbox simulada. Risco: alertas duplicados. Esperado: um único owner de envio. Verificação: diagrama e teste controlado. Recuperação: desabilitar apenas o caminho novo.
11. **B/C — Falha do trigger.** Plataforma: ambiente autorizado não produtivo equivalente. Ação: simular timeout/HTTP não 2xx e observar transação. Risco: perder lead por falha Telegram. Esperado: lead persistido ou mitigação aprovada antes de produção. Verificação: consulta transacional. Recuperação: restaurar configuração de teste; não avançar.

## 3. Rotação coordenada das credenciais expostas

12. **B — Inventário final.** Plataforma: Supabase Functions/Database trigger/Vellance/GPTMaker/Telegram. Ação: localizar todos os consumidores sem reproduzir valores. Risco: consumidor esquecido. Esperado: matriz consumer × credencial. Verificação: revisão por dois responsáveis. Recuperação: adiar rotação.
13. **B/C — Criar novo token Telegram.** Plataforma: Telegram BotFather; menu do bot/API Token. Ação: gerar substituto na janela. Risco: token antigo parar antes da atualização. Esperado: novo token guardado em cofre, nunca em Git/chat. Verificação: formato e armazenamento; teste real só quando autorizado. Recuperação: concluir atualização rapidamente; se possível revogar o novo e repetir — nunca documentar o valor.
14. **B/C — Configurar secret da `hyper-api`.** Plataforma: Supabase CRM; Edge Functions → Secrets. Ação: cadastrar o novo token e publicar revisão autorizada sem token no código. Risco: indisponibilidade/secret incorreto. Esperado: função lê secret. Verificação: logs sem valor e teste controlado. Recuperação: rollback da revisão; não recolocar credencial exposta como solução permanente.
15. **B/C — Substituir credencial privilegiada do trigger.** Plataforma: Supabase CRM; SQL Editor/Database Functions ou mecanismo seguro aprovado. Ação: remover segredo incorporado e usar mecanismo suportado. Risco: trigger parar ou credencial vazar. Esperado: definição sem segredo literal. Verificação: inspeção sanitizada e fluxo controlado. Recuperação: rollback da definição durante a janela com credencial temporária segura aprovada.
16. **B — Revogar antigos.** Plataforma: Telegram/Supabase. Ação: revogar somente após todos os consumers aprovados. Risco: consumer omitido. Esperado: valores expostos inválidos. Verificação: antigos falham e novos funcionam. Recuperação: emitir novas credenciais; não reativar as expostas.

## 4. Aplicação controlada

17. **C — Autorizar SQL remoto.** Plataforma: Supabase CRM; SQL Editor/CLI isolada. Ação: revisar e aplicar em transação, nesta ordem: roles → schema/tabelas/índices → ownership/RLS/revokes → grants/policies legados → funções `claim_nonce`/`receive_lead`/`cleanup` → grants EXECUTE. Risco: conflito de objeto, policy ou trigger. Esperado: objetos novos, nenhum legado alterado. Verificação: catálogo, privileges e testes negativos. Recuperação: rollback da transação; se já commitado, script reverso aprovado.
18. **A — Validar permissões.** Ação: comprovar `anon`/`authenticated` sem acesso, writer apenas EXECUTE e cleanup apenas administrativo. Risco: elevação. Esperado: matriz mínima. Verificação: `has_*_privilege` e tentativas negativas. Recuperação: REVOKE imediato e flag false.
19. **B/C — Cadastrar secrets novos.** Plataforma: Supabase CRM; Edge Functions → Secrets. Ação: HMAC, key ID e pepper dedicados; no site, endpoint e segredo server-only. Risco: vazamento ou mismatch. Esperado: secrets separados por sistema. Verificação: nomes presentes, valor nunca exibido/logado. Recuperação: revogar e recriar.
20. **C — Deploy da nova Edge Function.** Plataforma: Supabase CRM; Edge Functions. Ação: publicar `heber_reis_receive_lead` com binding real aprovado. Risco: endpoint público incorreto. Esperado: função disponível, sem alterar as quatro existentes. Verificação: health/assinatura inválida rejeitada. Recuperação: remover/rollback da nova função.

## 5. Testes controlados e ativação

21. **C/B — Teste técnico sem Telegram.** Plataforma: site de staging + CRM autorizado. Ação: enviar dado inteiramente fictício/controlado, validar HMAC, nonce, idempotência, interesse e logs. Risco: registro residual. Esperado: uma escrita e zero alerta quando envio estiver deliberadamente isolado. Verificação: IDs e contagens. Recuperação: remover somente fixture autorizada por procedimento auditado.
22. **C/B — Teste Telegram real.** Plataforma: formulário controlado, CRM e chat Telegram autorizado. Ação: um envio, um replay e uma recorrência. Risco: alerta real/duplicado. Esperado: novo lead = 1 alerta; replay = 0 adicional; recorrência = 0 adicional. Verificação: CRM, histórico, chat e recibos. Recuperação: flag false, suspender novo caminho e reconciliar.
23. **C — Ativação gradual.** Plataforma: ambiente do site; variável `CRM_INTEGRATION_ENABLED`. Ação: habilitar em janela, inicialmente com escopo/tráfego controlado permitido pela arquitetura. Risco: falha comercial pública. Esperado: confirmações somente após persistência. Verificação: métricas e amostras autorizadas. Recuperação: flag false imediata; WhatsApp permanece.
24. **A/B — Monitoramento.** Métricas: 2xx/4xx/5xx, latência, retries, replay, conflitos, requests presos, notificações e divergência de contagens, sem PII. Risco: incidente silencioso. Esperado: baseline estável. Verificação: revisão em 15 min, 1 h, 24 h e 7 dias. Recuperação: aplicar critérios de interrupção do plano de rollback.

## 6. Encerramento da mudança

25. **B** confirmar Vellance, GPTMaker, Telegram e Vellance Core sem regressões.
26. **A** registrar versões, hashes, resultados e limitações sem secrets/PII.
27. **C** autorizar manutenção da integração ativa após a janela; sem autorização, retornar a flag para `false`.

## Operações que não cabem ao Codex

O Codex não deve manipular BotFather, visualizar/copiar secrets, aprovar base legal, decidir impacto comercial ou executar ações de painel que exijam responsabilidade administrativa. Ele poderá preparar comandos, revisar evidências sanitizadas e executar operações técnicas somente após autorização específica, com alvo e rollback confirmados.
