# Fase 5.1-C — Planejamento de segurança, backup e integração com o CRM

Data: 11/12/2026

Estado: planejamento local concluído; nenhuma implementação ou alteração remota autorizada.

## Escopo e limites

Este documento planeja a futura entrega de leads do site Heber Reis Imóveis ao CRM externo atualmente identificado como `crm`, project ref `lwqjdxvzxollwkcqmbjc`. O nome Vellance aparece apenas para identificar o sistema externo informado pelo proprietário; não integra a identidade pública do site Heber Reis Imóveis.

Nesta etapa não houve acesso ao CRM, alteração de banco, migração, publicação de Edge Function, mudança de RLS, chamada de webhook, inserção de lead, notificação real ou manipulação de credenciais. A integração permanece desativada.

## Evidências confirmadas pela auditoria anterior

- O CRM está em produção, em outra conta Supabase, e respondeu corretamente pela Management API com autenticação temporária.
- A CLI apresentou problemas durante a auditoria; sua autenticação permanente não deve ser usada ou alterada para esta integração.
- Project ref do CRM: `lwqjdxvzxollwkcqmbjc`.
- Tabela principal informada: `app_69cc5d8d80_leads`.
- Tabela de histórico informada: `app_69cc5d8d80_lead_history`.
- Edge Functions ativas informadas: `app_69cc5d8d80_receive_lead`, `app_69cc5d8d80_webhook_leads`, `hyper-api` e `rapid-action`.
- O gatilho informado `telegram-alert` roda após inserção de lead e aciona `hyper-api`.
- `hyper-api` envia notificações ao Telegram.
- Não foi identificada restrição de unicidade por telefone ou e-mail.

Esses itens são um retrato da auditoria, não uma especificação completa. Nomes de colunas, tipos, constraints, políticas, payloads e semântica das funções ainda precisam de confirmação formal antes de qualquer implementação.

## Riscos de segurança e integridade

### Prioridade crítica

1. Token do Telegram incorporado ao código: deve ser considerado exposto, revogado e substituído por segredo gerenciado.
2. Credencial `service_role` incorporada à definição do gatilho: deve ser considerada exposta, rotacionada e removida de SQL/código.
3. A rotação deve ser coordenada para não interromper silenciosamente o recebimento de leads ou alertas.

### Prioridade alta

1. Funções antigas de recebimento sem autenticação própria confirmada podem aceitar chamadas não autorizadas.
2. Ausência aparente de unicidade por telefone/e-mail permite leads e notificações duplicados.
3. `hyper-api` não confirma adequadamente o sucesso HTTP do Telegram, podendo registrar uma tentativa como sucesso.
4. O gatilho síncrono cria acoplamento operacional entre inserção, função externa e Telegram; timeout ou indisponibilidade precisa ter comportamento conhecido.

### Prioridade média

1. Retenção, base legal, consentimento e descarte de dados pessoais ainda não estão documentados.
2. Limites, logs e mascaramento de PII das funções existentes não foram confirmados.
3. Não há evidência suficiente sobre backup, PITR, exportações ou teste de restauração no plano Free.

## Arquitetura-alvo

Fluxo planejado:

`Site Heber Reis Imóveis -> validação server-side -> heber_reis_receive_lead -> idempotência/deduplicação -> CRM -> histórico -> telegram-alert existente -> hyper-api -> Telegram`

Princípios:

- O navegador nunca recebe credencial do CRM nem chama o projeto CRM diretamente.
- O site envia ao seu próprio servidor; o servidor aplica validação, rate limiting, consentimento e redução de dados.
- A nova Edge Function deverá ser independente das funções legadas e possuir autenticação própria.
- A gravação do lead e do histórico deve ser atômica quando a lógica residir no banco.
- Falha de Telegram não deve apagar, repetir ou invalidar um lead aceito.
- A integração de leads não altera a arquitetura multifonte de imóveis nem `PROPERTY_DATA_SOURCE`.
- Nenhum segredo deve ficar em repositório, frontend, payload, log, SQL de gatilho ou mensagem de erro.

## Contrato de integração proposto — versão 1

O contrato somente poderá ser estabilizado após confirmar as colunas reais do CRM. Os nomes abaixo são canônicos do site e deverão ser mapeados por uma camada adaptadora.

### Requisição

- Método: `POST`.
- Content-Type: `application/json`.
- Versão: cabeçalho `X-Integration-Version: 1`.
- Identificador de idempotência: cabeçalho `Idempotency-Key`, UUID aleatório gerado no servidor do site e persistido durante o prazo de repetição.
- Autenticação: assinatura da requisição conforme a seção de segurança; nunca `service_role` compartilhada.
- Tamanho máximo inicial proposto: 16 KiB, a confirmar.

Payload canônico proposto:

```json
{
  "request_id": "00000000-0000-4000-8000-000000000000",
  "occurred_at": "2026-12-11T12:00:00.000Z",
  "source": "heber-reis-imoveis",
  "contact": {
    "name": "Pessoa Fictícia",
    "phone": "+5544999999999",
    "email": "pessoa.ficticia@example.invalid"
  },
  "interest": {
    "property_id": "00000000-0000-4000-8000-000000000000",
    "property_reference": "IMOVEL-FICTICIO",
    "property_url": "https://example.invalid/imoveis/imovel-ficticio",
    "message": "Mensagem fictícia para teste local."
  },
  "privacy": {
    "consent": true,
    "consent_text_version": "lead-v1"
  }
}
```

Regras:

- `request_id`, `occurred_at`, `source`, nome, pelo menos um canal de contato e consentimento são candidatos a obrigatórios.
- `property_id`, referência e URL são opcionais para contatos gerais e devem ser validados contra dados públicos quando presentes.
- Não enviar endereço privado, coordenadas privadas, dados administrativos, cookies, credenciais ou payload bruto do navegador.
- IP e user-agent não devem ser enviados ao CRM por padrão; se necessários para antifraude, exigem justificativa, minimização, retenção e documentação LGPD.
- Campos desconhecidos devem ser rejeitados ou ignorados de forma explicitamente versionada; a decisão permanece pendente.

### Respostas propostas

- `201`: novo lead criado; retorna identificador opaco e estado `created`.
- `200`: contato recorrente aceito e novo interesse registrado; estado `interest_recorded`.
- `200`: repetição da mesma chave idempotente; estado e resultado originais, sem nova notificação.
- `400`: JSON ou contrato inválido.
- `401`/`403`: autenticação ausente, inválida ou sem escopo.
- `409`: conflito de idempotência, quando a mesma chave vier com conteúdo diferente.
- `422`: dados semanticamente inválidos.
- `429`: limite excedido, com `Retry-After` quando aplicável.
- `500`/`503`: falha interna ou dependência indisponível, sem detalhes sensíveis.

Resposta mínima:

```json
{
  "request_id": "00000000-0000-4000-8000-000000000000",
  "status": "created",
  "lead_id": "identificador-opaco"
}
```

Erros não devem ecoar telefone, e-mail, segredos ou stack traces.

## Autenticação server-to-server

### Opção recomendada para desenho detalhado

Usar segredo dedicado exclusivamente à integração Heber Reis, armazenado nos secrets de cada ambiente e validado pela nova Edge Function. Assinar cada requisição com HMAC-SHA-256 sobre método, caminho, timestamp, nonce, hash do corpo e versão. A função deve:

1. exigir identificador de chave, timestamp, nonce e assinatura;
2. rejeitar relógio fora da janela definida, inicialmente sugerida em cinco minutos;
3. comparar assinatura em tempo constante;
4. impedir reutilização do nonce durante a janela;
5. limitar o segredo ao recebimento de leads, sem permissões administrativas gerais;
6. aceitar duas versões de chave por curto período durante rotação coordenada;
7. registrar apenas identificador da chave e resultado, nunca a assinatura ou o segredo.

Essa opção depende de confirmar se a Edge Function pode fazer a escrita necessária sob RLS sem reutilizar a `service_role` exposta. Alternativas aceitáveis são uma função SQL estreita com privilégios mínimos ou credencial dedicada suportada pela arquitetura do CRM. A decisão exige revisão do esquema e das políticas; não será presumida.

### Alternativa de contingência

Se assinatura própria não for aprovada, usar um mecanismo nativo de JWT com emissor, audiência, expiração e escopo exclusivos para essa integração. Não reutilizar token de usuário, publishable key como segredo, `service_role` geral ou credencial da CLI.

## Validação, normalização e prevenção de abuso

- Validar no servidor com esquema fechado e limites de comprimento.
- Remover caracteres de controle e normalizar espaços; armazenar texto como dado, nunca como HTML.
- Nome: Unicode normalizado, sem exigir formato cultural específico.
- E-mail: trim, lowercase no domínio e validação sintática conservadora; não alterar arbitrariamente a parte local.
- Telefone brasileiro: remover formatação, validar DDI/DDD e quantidade de dígitos, persistir forma canônica E.164 (`+55...`) e manter apresentação separada somente se necessária.
- Não inferir ou completar telefone ambíguo sem regra confirmada; retornar erro claro.
- Limitar tamanho da mensagem e rejeitar payload excessivo.
- Honeypot invisível para humanos, tempo mínimo plausível de preenchimento e token anti-CSRF no endpoint do site.
- Rate limiting em camadas: IP/rede no site, fingerprint de contato normalizado no servidor e limite global de proteção. Valores finais dependem do tráfego real.
- CAPTCHA somente se métricas mostrarem necessidade, após avaliação de privacidade e acessibilidade.
- Não bloquear definitivamente contatos legítimos apenas por recorrência.

## Idempotência, duplicidade e leads recorrentes

São conceitos distintos:

- Repetição técnica: mesma `Idempotency-Key` e mesmo hash do payload. Deve devolver o resultado original sem nova escrita ou alerta.
- Conflito técnico: mesma chave com payload diferente. Deve retornar `409`.
- Contato recorrente: telefone ou e-mail normalizado já associado a um lead. Não deve criar silenciosamente um segundo lead; deve registrar um novo interesse no histórico.
- Pessoa diferente com dado compartilhado: exige regra de negócio; não se deve fundir automaticamente apenas por e-mail ou telefone sem avaliar falsos positivos.

Estratégia proposta:

1. Criar fingerprint determinístico e não reversível a partir dos identificadores normalizados, com salt/pepper server-side.
2. Aplicar uma chave idempotente explícita para repetição de transporte.
3. Procurar candidatos por telefone e e-mail normalizados em uma transação.
4. Se houver correspondência inequívoca, manter o lead existente e inserir em `app_69cc5d8d80_lead_history` um evento de novo interesse, incluindo imóvel, origem, data e mensagem permitida.
5. Se telefone e e-mail apontarem para leads distintos, não mesclar automaticamente; registrar conflito para tratamento controlado.
6. Emitir no máximo uma notificação por operação lógica aceita.

Antes de implementar, é necessário confirmar se o histórico comporta esse evento, como referencia o lead e se o gatilho dispara somente na tabela principal ou também no histórico.

## Backup e reversão

### Antes de qualquer mudança futura

1. Inventariar esquema, funções, triggers, RLS, grants, secrets por nome, variáveis e versões das Edge Functions, sem exportar valores secretos.
2. Registrar hashes/versões do código atualmente publicado.
3. Obter backup lógico somente de esquema e, mediante autorização e proteção adequada, backup dos dados necessários.
4. Confirmar recursos reais de backup e retenção disponíveis no plano Free; não presumir PITR.
5. Definir responsável, local criptografado, prazo de retenção e teste de restauração em ambiente isolado.
6. Documentar contagens e checksums não sensíveis para validação pós-restauração.

### Implantação futura reversível

1. Adicionar componentes novos sem substituir funções legadas.
2. Manter o site com feature flag server-side desligada por padrão.
3. Publicar e testar a nova função com mocks antes de permitir tráfego real.
4. Ativar por pequena parcela ou lista controlada, se a infraestrutura permitir.
5. Monitorar aceites, rejeições, duplicidades, latência e falhas de notificação sem registrar PII em texto aberto.

### Reversão

- Desligar a feature flag do site interrompe novos envios sem alterar o CRM.
- Revogar somente a credencial dedicada da integração.
- Reverter a versão da nova função para o artefato anterior identificado por hash.
- Não apagar leads ou históricos automaticamente durante rollback.
- Reconciliar requisições por `request_id` e chaves idempotentes antes de repetir envios.
- Restaurar banco somente após incidente confirmado, autorização explícita e ensaio de restauração; preferir correção aditiva para erros lógicos limitados.

## Rotação coordenada de credenciais expostas

Esta atividade é prioritária e separada da implementação do novo canal.

1. Nomear responsáveis pelo CRM, Telegram, Supabase e validação funcional.
2. Mapear todas as cópias e consumidores por nome/local, sem copiar os valores para documentação ou tickets.
3. Preparar nova credencial do bot ou novo token do Telegram e segredo de chamada com escopo mínimo.
4. Armazenar novos valores apenas em secret manager/Edge Function secrets.
5. Atualizar consumidores em janela coordenada, aceitando sobreposição curta somente quando tecnicamente necessário.
6. Validar em ambiente seguro com destino simulado; notificações reais exigem autorização específica.
7. Revogar imediatamente as credenciais antigas após confirmar a troca.
8. Reimplantar/remover definições que ainda contenham valores históricos e verificar logs, bundles e histórico versionado acessível.
9. Auditar acessos no período de exposição e registrar incidente, impacto e medidas.
10. Confirmar que nenhuma credencial antiga continua válida.

Não se deve iniciar a integração do site antes de ao menos conter a exposição atual e aprovar a sequência de rotação. Rotacionar somente um dos consumidores pode interromper o CRM em produção; por isso a execução precisa de janela, responsáveis e rollback definidos.

## Plano de testes locais e simulados

Todos os dados devem ser inequivocamente fictícios e usar domínios reservados como `example.invalid`.

### Testes unitários

- validação do contrato e rejeição de campos/tamanhos inválidos;
- normalização de telefone brasileiro e casos ambíguos;
- normalização conservadora de e-mail;
- assinatura válida, inválida, expirada e replay de nonce;
- geração e conflito de idempotência;
- sanitização de logs e erros;
- política de lead recorrente e conflito entre identificadores.

### Testes de integração locais

- servidor do site contra mock HTTP da Edge Function;
- função local contra repositório/banco descartável com esquema mínimo confirmado;
- Telegram substituído por servidor simulado que retorna `200`, `400`, `401`, `429`, `500`, timeout e corpo inválido;
- confirmação de que respostas não `2xx` são tratadas como falha;
- concorrência com várias requisições iguais para provar uma única operação lógica;
- rollback transacional quando histórico falhar;
- indisponibilidade temporária e repetição segura.

### Testes de segurança

- ausência de segredo em bundle, resposta, logs e repositório;
- chamadas anônimas e assinaturas forjadas rejeitadas;
- replay, payload adulterado, JSON excessivo e abuso de rate limit;
- RLS e privilégios mínimos da futura identidade;
- nenhuma notificação ou endpoint real acessado pela suíte local.

## Observabilidade e critérios de aceite futuros

- Correlação por `request_id`, sem PII em logs.
- Métricas de criados, interesses recorrentes, idempotentes, rejeitados, limitados e falhas por dependência.
- Alertas para aumento de `401/403`, `429`, `5xx`, latência e falha do Telegram.
- Um envio aceito gera exatamente um resultado lógico e no máximo uma notificação.
- Retry não duplica lead nem histórico.
- Falha do Telegram fica visível e recuperável sem perder o lead.
- Feature flag permite interrupção imediata do site.

## Informações ainda necessárias

1. DDL exato, tipos, nulabilidade, defaults, índices, constraints e relacionamentos das duas tabelas.
2. Políticas RLS, grants, owner e funções SQL envolvidas no fluxo.
3. Código e configuração versionados das quatro Edge Functions, sem valores secretos.
4. Definição exata do trigger `telegram-alert`, incluindo timeout, tratamento de erro e efeito na transação.
5. Payloads atuais de entrada e saída das funções antigas e consumidores ainda ativos.
6. Critério de negócio para identificar a mesma pessoa, mesclar contatos e tratar telefone/e-mail compartilhados.
7. Estrutura e semântica dos eventos de histórico.
8. Campos mínimos desejados no formulário, texto de consentimento, base legal, retenção e processo de exclusão/correção LGPD.
9. Volume esperado, picos, limites aceitáveis e SLA.
10. Recursos efetivos de backup/restauração disponíveis no projeto CRM e política atual de retenção.
11. Mecanismo disponível para secrets e identidade de mínimo privilégio no CRM.
12. Ambientes não produtivos disponíveis; se inexistentes, autorização para criar ambiente isolado sem dados reais.
13. Comportamento desejado quando CRM ou Telegram estiver indisponível.
14. Responsáveis e janela aprovada para rotação coordenada.

## Sequência recomendada

1. Aprovar este planejamento e coletar as informações pendentes somente por canais seguros.
2. Executar a contenção e rotação coordenada das credenciais expostas como atividade prioritária independente.
3. Produzir especificação técnica 5.1-D com mapeamento real de campos, modelo de ameaça e plano de mudanças revisável.
4. Preparar ambiente local/simulado e testes, ainda sem produção.
5. Solicitar autorização separada para qualquer migration, Edge Function, segredo, alteração de trigger ou teste remoto.

Não iniciar a Fase 5.2 automaticamente.
