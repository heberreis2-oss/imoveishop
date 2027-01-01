# Checklist de aprovação administrativa — Fases 5.5 e 5.6

## Negócio e LGPD

- [ ] Aprovar texto e versão do consentimento.
- [ ] Aprovar finalidade, base legal, retenção e descarte.
- [ ] Aprovar regra: recorrência registra interesse e não gera novo alerta.
- [ ] Aprovar tratamento manual de conflito de identidade.
- [ ] Aprovar responsáveis por incidentes, rollback e atendimento a titulares.

## Segurança

- [ ] Inventariar todos os consumidores das credenciais expostas.
- [ ] Definir janela de rotação e responsáveis por sistema.
- [ ] Aprovar identidade técnica sem `service_role` genérica.
- [ ] Aprovar policies, grants, owner, rotina de limpeza e auditoria.
- [ ] Confirmar que secrets serão cadastrados somente em cofres/painéis apropriados.

## Compatibilidade operacional

- [ ] Confirmar comportamento do trigger diante de timeout/falha HTTP.
- [ ] Confirmar validação de sucesso do Telegram pela `hyper-api`.
- [ ] Escolher um único mecanismo de notificação.
- [ ] Confirmar campos efetivamente disponíveis na mensagem.
- [ ] Validar ausência de regressão nos fluxos Vellance, GPTMaker e Vellance Core.

## Gates de implantação

- [ ] Backup e recuperação verificados imediatamente antes da mudança.
- [ ] Ambiente autorizado não produtivo disponível para ensaio.
- [ ] SQL revisado e autorizado separadamente.
- [ ] Deploy da nova função autorizado separadamente.
- [ ] Teste real e envio Telegram autorizados separadamente.
- [ ] Critérios de parada, rollback e responsáveis em plantão confirmados.
- [ ] `CRM_INTEGRATION_ENABLED` permanece `false` até aceite completo.
