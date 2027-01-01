# Plano consolidado de rollback da integração CRM

## Princípios

- interromper novas entradas antes de desfazer infraestrutura;
- preservar leads já aceitos e evidências sem copiar PII para logs;
- nunca reverter credencial rotacionada para um valor comprovadamente exposto;
- executar rollback por camada, com autorização e registro de horário/responsável.

## Gatilhos de interrupção

- duplicidade de lead ou Telegram;
- perda de lead, rollback causado por notificação ou divergência de histórico;
- HMAC/replay/rate limit inoperantes;
- acesso acima do privilégio mínimo ou exposição de segredo/PII;
- regressão em Vellance, GPTMaker, Telegram ou Vellance Core;
- taxa anormal de 5xx, timeout ou latência;
- impossibilidade de provar o estado persistido.

## Sequência

1. Desativar `CRM_INTEGRATION_ENABLED` no site e confirmar fallback para WhatsApp.
2. Interromper tráfego para a nova Edge Function sem tocar nos fluxos existentes.
3. Preservar IDs técnicos, horários, estados e métricas; não exportar payloads pessoais.
4. Se o problema for notificação, manter leads persistidos e suspender apenas o novo caminho autorizado de notificação.
5. Revogar o secret HMAC da integração e a identidade técnica criada, se comprometidos.
6. Reverter somente objetos SQL novos, em ordem inversa e após confirmar que não há requests em processamento. Não alterar tabelas/triggers legados.
7. Restaurar dados apenas se houver corrupção comprovada; preferir correção transacional auditada a restore amplo.
8. Validar Vellance, GPTMaker, Telegram e CRM no estado anterior.
9. Registrar causa, alcance, leads afetados e decisão sobre reprocessamento idempotente.

## Verificação do rollback

- endpoint do site responde indisponível e nunca sucesso falso;
- WhatsApp continua disponível;
- fluxos legados continuam recebendo e notificando como antes;
- nenhuma chamada alcança a nova função;
- roles/secrets novos estão revogados quando aplicável;
- não existem processos `processing` órfãos nem notificações duplicadas;
- dados já aceitos permanecem íntegros.

Reativação exige nova autorização, causa raiz resolvida e repetição dos gates controlados.
