# Relatório técnico — Fase 5.3

Data: 11/12/2026

Checkpoint de origem: `ab7e187b61b830859199c9087802179841a0b41e`.

## Inventário comercial

O site não possuía formulários comerciais de envio. Foram encontrados CTAs de WhatsApp para atendimento, agendamento e investimentos, além dos formulários não comerciais de busca, filtros e administração. Os links de WhatsApp foram integralmente preservados.

Foi criado um único formulário comercial reutilizável em:

- página pública do imóvel, para informações, visita e lançamentos;
- seção de contato da página inicial, para compra, investimento, venda e contato geral.

Não foi criado CRM, banco de leads ou fluxo paralelo.

## Implementação

- Route Handler `POST /api/commercial-leads`, somente JSON, sem cache e com limite de corpo.
- Proteção de mesma origem para requisições do navegador.
- Validação fechada de campos e rejeição de propriedades desconhecidas.
- Normalização brasileira E.164 e normalização de e-mail reutilizadas.
- Consentimento explícito `commercial-lead-v1` e honeypot invisível.
- Tempo mínimo de preenchimento e rate limiting preservados no pipeline existente.
- UUID estável por tentativa usado como chave idempotente.
- Estados acessíveis: enviando, sucesso confirmado, validação, erro e indisponibilidade.
- Sucesso exibido somente após resposta confirmada da integração.
- Feature flag verificada antes de consultar imóvel ou transporte.
- Segredos HMAC lidos somente no módulo `server-only`.
- Resolvedor consulta exclusivamente o repositório público, que no Supabase retorna apenas `publication_status=published`.
- ID, referência e URL do imóvel são reconstruídos no servidor; dados enviados pelo navegador não são confiados.

## Rastreamento

São coletados página de origem, finalidade e `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` e `utm_term`. Para manter compatibilidade com o contrato e o esquema confirmados, `utm_campaign` ocupa o campo `source.campaign` e o contexto completo é anexado de forma estruturada ao campo de interesse existente. Nenhuma coluna do CRM foi presumida ou criada.

## Testes locais

O fluxo completo foi executado apenas com dados fictícios:

`formulário sintético → Route Handler → SiteLeadService → HMAC → Edge Function simulada → CRM em memória`.

Resultados:

- imóvel publicado resolvido no servidor;
- todos os parâmetros UTM preservados;
- HMAC e idempotência exercitados de ponta a ponta;
- duas submissões simultâneas produziram um lead e uma notificação;
- validações, consentimento, honeypot e origem cruzada rejeitados;
- imóvel inexistente rejeitado;
- feature flag desligada não consulta CRM nem informa sucesso;
- falha de dependência retorna indisponibilidade e mantém o WhatsApp como alternativa.

## Limitações e pendências

- `CRM_INTEGRATION_ENABLED=false` permanece obrigatório até autorização de implantação.
- Imóveis locais demonstrativos usam IDs não UUID; com a integração desligada recebem indisponibilidade, não falso sucesso. O catálogo Supabase real usa UUID.
- O texto definitivo de privacidade e consentimento ainda requer aprovação administrativa/LGPD.
- A persistência real, concorrência com outros canais, credenciais, rate limits de produção e observabilidade ainda não foram validados remotamente.
- Não houve acesso remoto, migration, deploy, envio real ou push.
