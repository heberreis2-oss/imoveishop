# Relatório técnico — Fase 5.2-A

Data: 11/12/2026

Checkpoint de origem: `876d5efd42ac54f791a55c636dcf559b3250e0ed`

Escopo: desenvolvimento exclusivamente local e isolado da infraestrutura de integração CRM, sem acesso remoto, deploy, migration, credencial real ou dado pessoal.

## Resultado

Foi implementado um núcleo independente de plataforma para o contrato v1 definido na Fase 5.1-D. O código usa somente Web APIs e dependências já presentes no projeto. Toda persistência de teste é em memória e todos os dados são fictícios.

A integração continua desativada por padrão por `CRM_INTEGRATION_ENABLED=false`. Nenhuma rota pública ou formulário foi conectado nesta etapa. A futura Edge Function é apenas uma factory injetável, sem binding de runtime, cliente Supabase, secrets ou mapeamento do banco real.

## Componentes

- `types.ts`: contratos tipados, estados, erros e interfaces de dependência.
- `validation.ts`: schema fechado, validação, Unicode, telefone E.164 e e-mail conservador.
- `crypto.ts`: SHA-256, string canônica, HMAC-SHA-256, comparação constante e fingerprint HMAC.
- `handler.ts`: autenticação, janela temporal, replay, validação, rate limit, escrita abstrata e respostas seguras.
- `client.ts`: adaptador HTTP assinado, HTTPS obrigatório fora de localhost, timeout e retentativas.
- `site-service.ts`: feature flag, honeypot, tempo mínimo e resolução server-side do imóvel publicado.
- `memory.ts`: replay, rate limit e repositório CRM simulados com serialização de concorrência.
- `logger.ts`: contrato de log com campos permitidos e coletor em memória.
- `supabase/functions/heber_reis_receive_lead`: estrutura local da futura função, sem código remoto executável.

## Decisões

- O browser não monta o contrato CRM. O serviço do site deriva origem, referência e URL por dependências server-side.
- O HMAC cobre método, caminho, versão, timestamp, nonce, idempotency key e hash dos bytes do corpo.
- Cada retry preserva `request_id` e idempotency key, mas gera timestamp, nonce e assinatura novos.
- Nonce, idempotência e recorrência são interfaces distintas; a implementação real deverá ser transacional.
- O repositório em memória diferencia replay, lead recorrente e identidade conflitante.
- Replay idempotente não agenda nova notificação.
- Novo interesse recorrente agenda no máximo uma notificação por operação lógica simulada.
- Logs aceitam somente metadados estruturados; payload, telefone, e-mail, assinatura e segredo não fazem parte do tipo.
- URL CRM requer HTTPS, exceto loopback para testes isolados.
- Campos desconhecidos são rejeitados.

## Cenários automatizados

- contrato válido e campos desconhecidos;
- telefone E.164, DDI incorreto, ausência de DDD e ramal;
- preservação da parte local do e-mail;
- HMAC válido e inválido;
- timestamp expirado;
- nonce repetido;
- idempotência e prevenção de notificação duplicada;
- lead recorrente e histórico simulado;
- conflito entre proprietários de telefone e e-mail;
- rate limiting sem escrita adicional;
- retry de falha temporária;
- falha de rede após limite de tentativas;
- feature flag desligada;
- nenhuma consulta ou chamada quando desligada;
- referência e URL derivadas por resolvedor server-side;
- ausência de telefone, e-mail e segredo nos logs.

## Limitações mantidas

- Não há mapeamento para colunas do CRM real.
- Não há migration ou persistência real de nonce/idempotência.
- Não há cliente Supabase ou uso de `service_role`.
- Não há binding `Deno.serve` nem deploy da Edge Function.
- Não há integração com trigger, Telegram, GPTMaker ou Vellance Core.
- O marcador de notificação é apenas comportamento do repositório simulado.
- Parâmetros finais de rate limit e timeout ainda dependem de volume e SLA.
- Consentimento, retenção e base legal ainda exigem aprovação.
- A rotação das credenciais expostas permanece bloqueante.
- O resolvedor real de imóvel publicado e o endpoint/formulário público não foram conectados.

## Validações executadas

- `npm test`: 31/31 testes aprovados, incluindo 14 cenários novos da integração CRM.
- `npm run typecheck`: aprovado.
- `npm run lint`: aprovado sem avisos.
- `npm run build`: compilação, TypeScript e geração das páginas aprovados.
- `npm audit --omit=dev`: zero vulnerabilidades.
- `npm audit`: zero vulnerabilidades.
- Varredura local por padrões de tokens, secrets e JWT: nenhum achado.
- Verificação de backups rastreados pelo Git: nenhum arquivo encontrado.
- Validação JSON de `ESTADO_PROJETO.json`: aprovada.
- `git diff --check`: aprovado.

Após o build terminar com código zero, o Node/libuv no Windows repetiu a asserção ambiental `UV_HANDLE_CLOSING` já registrada na Fase 04. O artefato foi produzido e todas as etapas do Next.js foram concluídas.

## Gates antes de implementação real

1. Revisar artefatos estruturais sanitizados e mapear campos/constraints.
2. Definir persistência transacional e privilégio mínimo.
3. Confirmar comportamento do trigger e prevenção de notificação duplicada no fluxo existente.
4. Rotacionar coordenadamente credenciais expostas.
5. Aprovar LGPD, retenção, rate limits e SLA.
6. Autorizar ambiente remoto não produtivo, migrations, secrets e deploy em etapas separadas.

Nenhuma pendência da Fase 5.1-D foi considerada resolvida por esta implementação simulada.
