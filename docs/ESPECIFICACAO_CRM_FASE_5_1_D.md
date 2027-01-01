# Fase 5.1-D — Especificação técnica da integração CRM

Data: 11/12/2026

Estado: especificação local; implementação, acesso remoto e deploy não autorizados.

## 1. Objetivo e fronteiras

Integrar futuramente o site Heber Reis Imóveis ao CRM existente em `https://crm.imoveishop.com.br/`, project ref `lwqjdxvzxollwkcqmbjc`, por uma nova Edge Function independente denominada `heber_reis_receive_lead`.

A integração deve ser aditiva e preservar integralmente Vellance, GPTMaker, Telegram, Vellance Core, funções e triggers existentes. Ela não pertence à arquitetura multifonte de imóveis e não altera `PROPERTY_DATA_SOURCE`.

Esta especificação não autoriza migrations, secrets, deploy, chamadas reais, testes em produção ou leitura de dados pessoais. O mapeamento físico para as tabelas do CRM permanece bloqueado até revisão controlada dos artefatos estruturais, sem dados.

## 2. Arquitetura lógica

Fluxo futuro:

`Navegador -> endpoint server-side do site -> heber_reis_receive_lead -> validação/autenticação/idempotência -> adaptador CRM -> lead ou histórico -> fluxo existente de notificação`

Responsabilidades:

- Navegador: coleta mínima, consentimento e feedback acessível; nunca conhece segredo ou endpoint interno do CRM.
- Servidor do site: valida origem e imóvel público, normaliza dados, aplica proteção inicial contra spam, cria `request_id` e assina a requisição.
- Edge Function nova: autentica HMAC, impede replay, aplica rate limit secundário, valida contrato, coordena idempotência e chama exclusivamente o adaptador do CRM.
- Adaptador CRM: traduz o modelo canônico para o esquema confirmado, trata recorrência e grava histórico atomicamente quando suportado.
- Fluxo existente: continua responsável pelas integrações atuais; não será chamado diretamente pelo site.

## 3. Endpoint e versionamento

- Método: `POST`.
- Caminho lógico: `/functions/v1/heber_reis_receive_lead`.
- Content-Type aceito: `application/json; charset=utf-8`.
- Versão do contrato: `X-HR-Integration-Version: 1`.
- Tamanho máximo do corpo: 16 KiB.
- Encoding: UTF-8.
- Campos desconhecidos: rejeitados com `400 unknown_field` na versão 1.
- Redirecionamentos HTTP: não devem ser seguidos pelo cliente server-side.

## 4. Cabeçalhos obrigatórios

- `Content-Type: application/json; charset=utf-8`
- `X-HR-Integration-Version: 1`
- `X-HR-Key-Id: <identificador não secreto da chave>`
- `X-HR-Timestamp: <Unix timestamp em segundos>`
- `X-HR-Nonce: <UUID v4>`
- `Idempotency-Key: <UUID v4>`
- `X-HR-Signature: v1=<HMAC-SHA-256 hexadecimal em minúsculas>`

Não registrar `X-HR-Signature`, corpo integral, telefone ou e-mail em logs.

## 5. Contrato de entrada v1

```json
{
  "request_id": "00000000-0000-4000-8000-000000000000",
  "occurred_at": "2026-12-11T12:00:00.000Z",
  "source": {
    "system": "heber-reis-imoveis",
    "channel": "property-contact",
    "campaign": null
  },
  "contact": {
    "name": "Pessoa Fictícia",
    "phone": "+5544999999999",
    "email": "pessoa.ficticia@example.invalid"
  },
  "interest": {
    "property_id": "00000000-0000-4000-8000-000000000000",
    "property_reference": "IMOVEL-FICTICIO",
    "property_url": "https://example.invalid/imoveis/imovel-ficticio",
    "message": "Mensagem fictícia."
  },
  "privacy": {
    "consent": true,
    "consent_text_version": "lead-v1"
  }
}
```

### 5.1 Regras de validação

- `request_id`: UUID v4, igual ao identificador usado para correlação.
- `occurred_at`: ISO 8601 UTC; não pode estar mais de 5 minutos no futuro nem fora da retenção idempotente definida.
- `source.system`: valor fechado `heber-reis-imoveis`.
- `source.channel`: enum inicial `property-contact`, `general-contact` ou `whatsapp-intent` apenas se este último vier a ser aprovado.
- `source.campaign`: texto opcional, máximo de 100 caracteres, originado somente de lista controlada do servidor.
- `contact.name`: obrigatório, Unicode NFKC, espaços normalizados, 2 a 120 caracteres.
- `contact.phone`: opcional se e-mail existir; quando presente, deve resultar em E.164 brasileiro válido.
- `contact.email`: opcional se telefone existir; máximo de 254 caracteres e validação sintática conservadora.
- Pelo menos um entre telefone e e-mail é obrigatório.
- `interest.property_id`: UUID de imóvel publicado no site; opcional somente para contato geral.
- `interest.property_reference`: referência pública confirmada pelo servidor, máximo de 80 caracteres.
- `interest.property_url`: URL HTTPS gerada pelo servidor e pertencente ao domínio permitido; nunca aceita diretamente do navegador.
- `interest.message`: opcional, texto simples, máximo de 2.000 caracteres, sem caracteres de controle.
- `privacy.consent`: deve ser `true`.
- `privacy.consent_text_version`: enum versionado e ativo, máximo de 40 caracteres.

Endereço, coordenadas, cookies, dados administrativos, HTML, arquivos e credenciais são proibidos no payload.

## 6. Contrato de saída v1

### 6.1 Sucesso

```json
{
  "request_id": "00000000-0000-4000-8000-000000000000",
  "status": "created",
  "lead_id": "identificador-opaco",
  "retryable": false
}
```

Estados de sucesso:

- `created`: novo lead criado, HTTP `201`.
- `interest_recorded`: lead recorrente encontrado e novo interesse registrado, HTTP `200`.
- `replayed`: mesma operação idempotente, com o mesmo resultado original e sem nova notificação, HTTP `200`.

`lead_id` deve ser opaco para o site e não concede acesso ao CRM.

### 6.2 Erro

```json
{
  "request_id": "00000000-0000-4000-8000-000000000000",
  "error": {
    "code": "validation_failed",
    "message": "Não foi possível aceitar os dados enviados.",
    "retryable": false
  }
}
```

Códigos HTTP:

- `400`: JSON inválido, versão, cabeçalho ou campo inválido.
- `401`: chave ou assinatura ausente/inválida.
- `403`: chave conhecida sem permissão para a origem.
- `409`: mesma idempotency key com hash de payload diferente ou identidade conflitante.
- `413`: corpo maior que 16 KiB.
- `422`: regra semântica não atendida.
- `429`: limite excedido, com `Retry-After` inteiro em segundos.
- `500`: falha interna não classificada.
- `503`: dependência temporariamente indisponível.

Erros nunca incluem stack, SQL, credencial, telefone, e-mail ou corpo recebido.

## 7. Autenticação HMAC e proteção contra replay

### 7.1 Material de chave

- Chave aleatória de no mínimo 256 bits.
- Uso exclusivo do site Heber Reis Imóveis.
- Armazenamento somente em secret manager dos dois lados.
- Identificação pública por `key_id`; o segredo nunca é transportado após provisionamento.
- Duas chaves podem coexistir apenas durante janela de rotação aprovada.

### 7.2 String canônica

O servidor calcula o SHA-256 dos bytes exatos do corpo e monta, com `LF`:

```text
POST
/functions/v1/heber_reis_receive_lead
1
<timestamp>
<nonce>
<idempotency-key>
<sha256-do-corpo-em-hex>
```

`signature = hex_lower(HMAC_SHA256(secret, canonical_string))`

A função reconstrói a string a partir da requisição recebida e compara os bytes da assinatura em tempo constante. Rejeita algoritmo, prefixo, tamanho ou hexadecimal inválidos antes de acessar o banco.

### 7.3 Replay

- Janela de relógio: ±300 segundos, usando horário UTC confiável.
- `nonce` é único por `key_id` durante no mínimo 10 minutos.
- Reutilização de nonce retorna `409 replay_detected`.
- `Idempotency-Key` repetida com mesmo hash é aceita como replay idempotente; nonce ainda deve ser novo em uma retentativa legítima.
- Nonces e idempotência exigem persistência atômica futura; memória da função não é suficiente.

## 8. Normalização de contato

### 8.1 Telefone

1. Aplicar Unicode NFKC e remover espaços, parênteses, hífen e ponto.
2. Aceitar entrada iniciada por `+55`, `55` ou telefone nacional com DDD.
3. Rejeitar extensão, letras, DDD ausente, DDI não autorizado ou quantidade inválida.
4. Não adicionar nono dígito nem corrigir número de forma heurística.
5. Persistir a forma canônica `+55` seguida por 10 ou 11 dígitos nacionais.
6. Gerar fingerprint com HMAC/pepper separado; não usar hash simples de telefone.

### 8.2 E-mail

- Trim e Unicode NFKC.
- Domínio em minúsculas e normalizado para ASCII quando aplicável.
- Parte local preservada, sem remoção de pontos ou aliases.
- Fingerprint com HMAC/pepper separado.

## 9. Idempotência, recorrência e histórico

### 9.1 Estados distintos

- Duplicidade de transporte: mesma idempotency key e mesmo hash; devolver resultado original.
- Conflito idempotente: mesma chave e hash diferente; retornar `409`.
- Lead recorrente: contato inequivocamente associado a um lead existente; não criar novo lead.
- Conflito de identidade: telefone e e-mail apontam para leads diferentes; não mesclar automaticamente.

### 9.2 Fluxo transacional futuro

1. Reservar idempotency key com constraint única.
2. Buscar candidatos pelos identificadores normalizados/fingerprints.
3. Sem candidato: inserir em `app_69cc5d8d80_leads` pelo adaptador confirmado.
4. Um candidato inequívoco: preservar o lead e inserir evento de novo interesse em `app_69cc5d8d80_lead_history`.
5. Candidatos conflitantes: registrar estado técnico sem PII em log e retornar `409 identity_conflict`.
6. Concluir registro idempotente com resposta serializada e marcador de notificação.
7. Commit único; falha em etapa obrigatória reverte a operação.

O formato físico do histórico e o evento aceito ainda dependem do esquema exportado. Nenhuma coluna será presumida.

## 10. Origem e imóvel de interesse

- Origem lógica fixa: `heber-reis-imoveis`.
- Canal definido pelo endpoint do site, não pelo navegador.
- Campanha somente por allowlist e sem identificadores pessoais.
- `property_id` deve existir, estar publicado e ser confirmado no banco do site antes do envio.
- Referência e URL são obtidas no servidor a partir do mesmo imóvel.
- O CRM recebe snapshot mínimo da referência; não ganha acesso ao banco imobiliário.
- Contato geral usa `property_id`, referência e URL nulos.

## 11. Spam e rate limiting

Camadas futuras:

1. Site: CSRF, honeypot, tempo mínimo de preenchimento, limites de tamanho e rate limit por chave de rede pseudonimizada.
2. Integração: rate limit por `key_id`, origem e fingerprint de contato.
3. Global: circuit breaker para proteger o CRM de rajadas.

Parâmetros iniciais para teste, sujeitos a ajuste por métricas:

- por rede no site: 5 tentativas/10 minutos e 20/dia;
- por contato normalizado: 3 aceitações/hora e 10/dia;
- por chave da integração: 30 requisições/minuto e burst máximo de 10;
- corpo máximo: 16 KiB.

Exceder limite retorna `429`, não cria histórico e não aciona Telegram. CAPTCHA não integra a versão inicial; eventual adoção exige avaliação de acessibilidade e privacidade.

## 12. Falhas, retentativas e notificações

- `400`, `401`, `403`, `409`, `413` e `422`: não retentar automaticamente.
- `429`: respeitar `Retry-After`, máximo de 3 tentativas.
- `500`, `502`, `503`, `504`, timeout ou falha de rede: até 3 tentativas com backoff exponencial e jitter, por exemplo 1 s, 4 s e 16 s.
- Cada tentativa usa novo timestamp, nonce e assinatura, preservando a mesma `Idempotency-Key` e `request_id`.
- Timeout sugerido do cliente: 10 segundos por tentativa; orçamento total máximo deve ser definido antes da implementação.
- Se o resultado final for desconhecido, consultar o resultado idempotente antes de criar nova operação.

Prevenção de notificações duplicadas:

- a operação lógica possui um único marcador de notificação;
- replay idempotente nunca reinicia o fluxo de notificação;
- novo interesse recorrente pode notificar uma vez somente se a regra de negócio aprovar;
- resposta não `2xx` do Telegram é falha, não sucesso;
- recuperação da notificação deve reutilizar o mesmo evento, não reinserir o lead;
- o desenho final precisa considerar o comportamento real do trigger existente, sem modificá-lo nesta fase.

## 13. Dados pessoais e LGPD

- Finalidade: responder à solicitação imobiliária explicitamente enviada.
- Coletar apenas nome, meio de contato, interesse, mensagem e versão do consentimento.
- Exibir aviso claro de controlador, finalidade, compartilhamento com o CRM e canal para direitos do titular.
- Definir base legal, retenção e descarte com responsável jurídico antes do deploy.
- Não registrar PII em logs, métricas, traces ou alertas.
- Mascarar telefone/e-mail em ferramentas operacionais quando indispensáveis.
- Restringir acesso por menor privilégio e registrar acesso administrativo.
- Atender correção, exportação, oposição e exclusão conforme obrigação aplicável, preservando trilha mínima legal quando necessário.
- Backups contendo PII exigem criptografia, controle de acesso, retenção e descarte documentados.

## 14. Observabilidade

Campos permitidos em log: `request_id`, hash opaco da idempotency key, `key_id`, versão, status, duração, tentativa, classe de erro e marcador de notificação. Não registrar payload.

Métricas: aceitos, novos, recorrentes, replayed, conflitos, rejeitados, rate-limited, latência e falhas por dependência. Alertas devem cobrir aumento de `401/403`, `409`, `429`, `5xx`, timeout e falha de notificação.

## 15. Testes automatizados isolados

- Unitários: schema, campos desconhecidos, limites, E.164, e-mail, string canônica, HMAC, comparação constante, janela de tempo, nonce e idempotência.
- Concorrência: múltiplas requisições iguais resultam em uma operação lógica.
- Recorrência: novo lead, interesse recorrente e identidade conflitante.
- Integração: servidor do site contra mock da função; função contra banco descartável sem dados reais.
- Telegram simulado: `200`, `400`, `401`, `429`, `500`, timeout e resposta inválida.
- Segurança: assinatura forjada, corpo alterado, replay, oversized payload, abuso de limites e ausência de segredo/PII em logs.
- Falhas: commit/rollback, resposta perdida, retry com mesmo idempotency key e circuit breaker.
- LGPD: minimização do payload e sanitização de erros.

Fixtures usam somente pessoas fictícias, UUIDs reservados e domínios `example.invalid`. Nenhum teste aponta para produção ou envia notificação real.

## 16. Implantação reversível futura

1. Aprovar esquema físico, modelo de ameaça e rotação.
2. Conter e rotacionar credenciais expostas antes de ativar o novo canal.
3. Implementar e testar localmente com mocks.
4. Revisar migrations e função sem aplicá-las.
5. Obter autorização separada para ambiente remoto não produtivo.
6. Publicar componentes novos sem substituir os existentes.
7. Manter feature flag server-side desligada.
8. Executar smoke test fictício em destino simulado/autorizado.
9. Habilitar tráfego controlado e observar métricas.
10. Liberar gradualmente após critérios de aceite.

## 17. Rollback

- Desligar a feature flag do site interrompe novos envios.
- Manter a nova função sem tráfego ou retornar indisponibilidade controlada.
- Revogar somente a chave dedicada da integração quando necessário.
- Reverter artefato pelo hash/versão anterior.
- Não excluir leads ou histórico automaticamente.
- Reconciliar resultados por `request_id` e idempotência antes de repetir.
- Não restaurar o banco por erro lógico localizado; preferir correção aditiva auditada.
- Restauração completa exige incidente confirmado, autorização, backup validado e runbook específico.

## 18. Rotação das credenciais expostas

Ordem obrigatória planejada:

1. Congelar janela e nomear responsáveis por Supabase, Telegram, CRM e validação.
2. Inventariar consumidores por nome, sem copiar valores.
3. Preparar novos secrets em local seguro.
4. Atualizar consumidores compatíveis em modo de sobreposição curta.
5. Validar com destino simulado e observabilidade.
6. Trocar os consumidores restantes de forma coordenada.
7. Revogar token do Telegram e credencial privilegiada antigos.
8. Remover valores incorporados de código/definições e revisar histórico e logs acessíveis.
9. Auditar uso durante o período de exposição.
10. Confirmar invalidação das credenciais antigas e registrar evidências sem valores.

A rotação é um gate anterior à ativação da integração. Esta especificação não autoriza executá-la.

## 19. Critérios objetivos de aprovação

Todos devem ser atendidos:

- contrato v1 aprovado e validado por schema automatizado;
- HMAC válido aceito e assinatura inválida/replay rejeitados;
- nenhum segredo no frontend, Git, logs ou payload;
- idempotência comprovada sob concorrência;
- retry não duplica lead, histórico ou notificação;
- telefone normalizado conforme regras e entradas ambíguas rejeitadas;
- recorrência registra interesse sem criar lead duplicado;
- conflito de identidade não mescla pessoas automaticamente;
- origem e imóvel são derivados/validados no servidor;
- limites e spam retornam resposta controlada;
- Telegram simulado trata qualquer não `2xx` como falha;
- testes isolados aprovados sem endpoint ou dado real;
- RLS e privilégios mínimos revisados antes de qualquer migration;
- rotação das credenciais expostas concluída e validada;
- backup e procedimento de restauração aprovados;
- aviso, base legal, retenção e direitos LGPD aprovados;
- feature flag e rollback ensaiados;
- fluxos existentes apresentam regressão zero em ambiente autorizado;
- autorização expressa obtida para cada alteração remota e para o deploy.

## 20. Pendências bloqueantes

- Mapeamento entre contrato canônico e colunas reais das tabelas.
- Semântica e constraints reais do histórico.
- Comportamento transacional e de retry do trigger `telegram-alert`.
- Estratégia de mínimo privilégio para escrita no CRM sem reutilizar credencial geral.
- Forma de persistir nonce, idempotência, fingerprints e marcador de notificação.
- Regra de negócio para pessoas que compartilham telefone/e-mail.
- Retenção, descarte, base legal e texto de consentimento.
- Volume, SLA, orçamento total de timeout e parâmetros finais de rate limit.
- Ambiente remoto não produtivo ou substituto aprovado.
- Runbook de recuperação operacional de Auth, Storage, Functions, secrets e integrações externas.
- Rotação coordenada das credenciais expostas.

Nenhuma dessas pendências deve ser resolvida por suposição durante a implementação.
