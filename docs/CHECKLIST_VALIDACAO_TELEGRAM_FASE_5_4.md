# Checklist de validação real do Telegram — Fase 5.4

Executar somente após autorização administrativa específica.

## Antes do teste

- [ ] Credenciais expostas rotacionadas conforme plano coordenado.
- [ ] Código da `hyper-api` revisado sem copiar ou registrar secrets.
- [ ] Comportamento do trigger em erro e timeout confirmado.
- [ ] Canal/chat de destino e responsáveis pelo teste confirmados.
- [ ] Dados exclusivamente fictícios e claramente identificados.
- [ ] Vellance e GPTMaker preservados e responsáveis avisados.
- [ ] Métricas e logs seguros disponíveis, sem PII em texto aberto.

## Cenário autorizado

- [ ] Enviar um único lead fictício com chave idempotente controlada.
- [ ] Confirmar persistência do lead antes de avaliar o Telegram.
- [ ] Confirmar exatamente uma chamada do trigger.
- [ ] Confirmar HTTP 2xx real do Telegram, não apenas disparo da função.
- [ ] Confirmar exatamente uma mensagem no chat autorizado.
- [ ] Conferir nome, telefone e origem.
- [ ] Conferir imóvel, referência, finalidade e mensagem somente se a `hyper-api` tiver sido aprovada para consultá-los.
- [ ] Repetir a mesma chave e confirmar ausência de nova mensagem.
- [ ] Simular recorrência autorizada e confirmar ausência de alerta.

## Falhas e recuperação

- [ ] Simular timeout sem usar o Telegram real, quando possível.
- [ ] Confirmar que o lead permanece persistido.
- [ ] Confirmar estado rastreável e retry limitado.
- [ ] Confirmar reconciliação sem reinserir o lead.
- [ ] Confirmar alerta operacional para estado final `failed`.

## Encerramento

- [ ] Remover todos os dados sintéticos conforme procedimento aprovado.
- [ ] Confirmar ausência de mensagens ou leads duplicados.
- [ ] Registrar evidências sem tokens, headers, telefone ou e-mail.
- [ ] Manter feature flag desativada até aprovação final.
