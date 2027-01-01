# Plano coordenado de rotação de credenciais — Fase 5.4

Este plano não contém valores secretos e não autoriza execução.

## Escopo prioritário

1. Token do bot Telegram anteriormente incorporado ao código.
2. Credencial privilegiada anteriormente incorporada na definição do trigger.
3. Cópias dessas credenciais em históricos, exports, logs, builds e estações autorizadas.

## Preparação

- Nomear responsável, janela de mudança, aprovador e canal de contingência.
- Inventariar consumidores por nome, sem copiar valores.
- Confirmar backup e rollback operacional dos componentes afetados.
- Preparar secrets gerenciados para `hyper-api` e autenticação do trigger.
- Confirmar que logs e mensagens de erro não exibem headers ou tokens.
- Definir teste sintético autorizado e critérios de sucesso.

## Sequência coordenada

1. Criar uma credencial substituta pelo mecanismo oficial do provedor, sem revogar a antiga ainda.
2. Atualizar primeiro o consumidor em ambiente autorizado, lendo exclusivamente de secret gerenciado.
3. Validar autenticação, resposta HTTP e ausência de segredo em logs.
4. Trocar o produtor/trigger para a identidade de privilégio mínimo aprovada.
5. Executar um único teste sintético autorizado e confirmar lead e entrega separadamente.
6. Revogar imediatamente a credencial antiga.
7. Verificar falhas em Vellance, GPTMaker, Telegram e demais consumidores inventariados.
8. Invalidar artefatos históricos acessíveis e registrar apenas IDs/horários da rotação.

## Cuidados específicos

- Telegram: rotacionar o token do bot existente; não criar outro bot. Atualizar a `hyper-api` via secret antes de revogar o token exposto.
- Credencial privilegiada: não reutilizar `service_role` geral se uma identidade estreita puder autenticar o request. A forma exata depende da revisão administrativa do Supabase atual.
- Trigger: retirar headers incorporados somente em mudança versionada e autorizada, preservando o comportamento dos demais canais.
- Rollback: reverter configuração, não reintroduzir a credencial já declarada exposta. Emitir outra credencial se a substituta precisar ser descartada.

## Evidências obrigatórias

- IDs das mudanças e responsáveis, sem valores secretos.
- horários de criação, ativação e revogação;
- teste de saúde da `hyper-api` e resposta confirmada do Telegram;
- ausência de regressão nos fluxos Vellance/GPTMaker;
- varredura final de código, logs e definições exportadas.
