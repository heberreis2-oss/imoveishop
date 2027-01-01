# Roadmap

## Fase 01 — Fundação técnica e protótipo visual ✅

- [x] Inicializar Next.js, TypeScript, Tailwind CSS e ESLint.
- [x] Criar documentação e controles do projeto.
- [x] Construir página inicial responsiva e acessível.
- [x] Preparar diretórios de marca e imagens.
- [x] Validar lint, tipos e build de produção.

## Fase 02 — Catálogo e páginas individuais ✅

- [x] Catálogo com filtros combináveis e ordenação.
- [x] Páginas individuais com galeria, detalhes e localização opcional.
- [x] Rotas amigáveis, SEO dinâmico e integração com WhatsApp.

## Fase 03 — Banco de dados e armazenamento ✅

- [x] Modelagem relacional, migrações, índices e integridade.
- [x] Clientes Supabase e implementação do PropertyRepository.
- [x] RLS restritivo, buckets privados e testes de segurança preparados.
- [x] Revisão pré-migração: bloqueio de demonstrações, visibilidade granular e migração atômica.
- [x] Aplicar a migração e validar segurança, Storage e integração no projeto remoto.

## Fase 04 — Painel administrativo e autenticação ✅

- [x] Autenticação, proxy, convite e autorização administrativa validados remotamente.
- [x] Aplicar e validar remotamente a migração incremental da subetapa 4.1.
- [x] Dashboard responsivo, menu administrativo e indicadores reais da subetapa 4.2.
- [x] Analisar o esquema e preparar localmente a arquitetura multifonte da subetapa 4.3.
- [x] Aplicar e validar remotamente a migração multifonte da subetapa 4.3.
- [x] Preparar localmente listagem, cadastro, edição, rascunho, pré-visualização e arquivamento de imóveis.
- [x] Aplicar e validar remotamente a migração 004 do gerenciamento de imóveis.
- [x] Concluir o bloco 4.3.2-B: geolocalização administrativa, privacidade, rate limiting persistente e validações locais/remotas.
- [x] Implementar localmente a etapa 4.4: gestão segura de fotografias, plantas, vídeos e tours.
- [x] Aplicar e validar remotamente a migração 007 da etapa 4.4.
- [x] Registrar a validação manual da gestão de fotografias e plantas da etapa 4.4; validação pública de mídias e vídeos permanece pendente.
- [x] Implementar a etapa 4.3.5: revisão, pré-visualização protegida e fluxo explícito de publicação.
- [x] Implementar os ajustes finais da etapa 4.3.5 identificados na validação visual manual.
- [x] Isolar e validar visualmente o rodapé administrativo da etapa 4.3.5 em desktop, tablet e celular.
- [x] Corrigir o fluxo de publicação da etapa 4.3.5, com validação visível, confirmação do banco, despublicação e filtros públicos dinâmicos.
- [x] Validar manualmente publicação e despublicação, retorno ao rascunho, preservação de dados e mídias e retirada do catálogo público; etapa 4.3.5 encerrada.
- [x] Executar a auditoria integrada da etapa 4.5, corrigir falhas de autorização, cache e acessibilidade e validar desktop, tablet e celular.
- [x] Encerrar tecnicamente a Fase 04 e autorizar o início do planejamento da Fase 05.
- [ ] Autorizar o push do checkpoint local de encerramento da Fase 04.
- [ ] Construtoras, empreendimentos, tipologias, unidades e condições estruturadas adiados por decisão do proprietário.
- [ ] Integração com a API da DWV adiada; lançamentos serão cadastrados manualmente.

## Fase 05 — Integrações e funcionalidades comerciais ✅

- [x] Fase 5.1-C: documentar auditoria, contrato, segurança, idempotência, backup, reversão, rotação de credenciais e testes simulados da integração com o CRM.
- [x] Fase 5.1-D: especificar contrato v1, HMAC, replay, idempotência, recorrência, rate limiting, falhas, LGPD, testes, implantação e rollback.
- [x] Registrar as evidências fornecidas do backup PostgreSQL e da restauração isolada, incluindo limitações da recuperação operacional.
- [x] Criar checklist de segurança e critérios objetivos de aprovação.
- [ ] Conter e rotacionar coordenadamente as credenciais expostas do CRM, mediante plano e autorização próprios.
- [ ] Concluir o mapeamento físico do esquema, RLS, payloads e histórico usando somente artefatos estruturais sanitizados.
- [ ] Aprovar regras de recorrência, retenção LGPD, privilégio mínimo e recuperação operacional completa.
- [x] Fase 5.2-A: implementar localmente contratos, HMAC, replay, idempotência, recorrência, proteções, adaptadores simulados e testes.
- [x] Manter feature flag desligada e estrutura da futura Edge Function sem binding remoto ou esquema presumido.
- [x] Fase 5.2-B: mapear colunas, defaults, relacionamentos, constraints, índices, RLS e trigger pelos exports estruturais autorizados.
- [x] Criar adaptador local para colunas confirmadas e propostas isoladas de persistência transacional.
- [x] Registrar identidade de mínimo privilégio, riscos e pendências administrativas sem alterar o CRM.
- [x] Fase 5.2-C: implementar e validar localmente nonce, idempotência concorrente, recepção transacional, recorrência, conflitos, notificações e limpeza.
- [x] Validar rollback, concorrência, RLS e mínimo privilégio em PostgreSQL descartável sem rede e apenas com dados sintéticos.
- [x] Preparar adaptadores RPC tipados e checklist reversível, mantendo a feature flag desligada e a proposta fora de migrations.
- [x] Fase 5.3: conectar localmente formulários comerciais, endpoint seguro, resolvedor de publicados, UTM, consentimento e estados acessíveis.
- [x] Validar ponta a ponta com CRM simulado, HMAC, idempotência, antispam, indisponibilidade e dados fictícios.
- [x] Fase 5.4: validar localmente novo lead, notificação simulada, replay, recorrência, timeout, retry e reconciliação.
- [x] Separar confirmação do lead e entrega no Telegram, preservando o lead diante de falhas de notificação.
- [x] Documentar compatibilidade do trigger existente, rotação coordenada, teste real e proposta não aplicada de rastreabilidade.
- [x] Fase 5.5: validar localmente rastreamento comercial, segurança, integridade, concorrência e experiência responsiva.
- [x] Fase 5.6: executar a bateria final e preparar roteiro operacional, aprovações, bloqueios e rollback.
- [x] Confirmar em PostgreSQL descartável `created/replayed` concorrente com um único lead, interesse e alerta sintético.
- [x] Manter a outbox como simulador e definir o `telegram-alert`/`hyper-api` como único caminho candidato à produção.
- [x] Implantar e validar `app_69cc5d8d80_receive_lead` no projeto CRM, versão 26, preservando `verify_jwt=false`.
- [x] Corrigir a identidade textual do candidato local da `hyper-api` e validar seus testes específicos.
- [x] Preparar a diferenciação server-side das notificações, preservando integralmente o formato das demais origens.
- [x] Rotacionar/configurar o token do Telegram e implantar a `hyper-api`, preservando `verify_jwt=true` e validando a versão 11 como `ACTIVE`.
- [x] Executar um único teste real controlado e confirmar a notificação Heber Reis no bot original em 13/12/2026 às 09:50.
- [ ] Aprovar administrativamente o texto de privacidade e consentimento antes de ativação.
- [ ] Resolver os bloqueios de identidade técnica, schema RPC, semântica do trigger, recibo Telegram e concorrência com outros canais.
- [x] Substituir com segurança a credencial privilegiada exposta incorporada ao trigger.
- [x] Preparar e validar localmente a substituição versionada por HMAC, incluindo rollback e remoção final do JWT do trigger.
- [x] Implantar a `hyper-api` versão 15 com suporte HMAC opcional, preservando `verify_jwt=true`.
- [x] Aplicar o SQL 004 e validar HMAC, timestamp, nonce, ausência de lead residual e uma única notificação.
- [x] Tornar HMAC obrigatório, validar rejeição unsigned, mudar `verify_jwt=false` e aplicar o SQL 005.
- [x] Validar a origem Vellance pelo novo trigger via SQL 007 e remover o trigger legado via SQL 008, mantendo somente `telegram-alert` ativo.
- [x] Migrar CRM Atoms, Vellance e Vellance Core para chaves publicáveis modernas.
- [x] Criar no CRM a Secret API Key com o nome exato `gptmaker_receiver`.
- [x] Preparar localmente a leitura exclusiva de `SUPABASE_SECRET_KEYS['gptmaker_receiver']`, o deploy e o teste controlado do receptor.
- [x] Implantar e validar GPTMaker e Webhook Leads com chaves secretas modernas exclusivas.
- [x] Desativar as chaves legadas, revogar HS256 e confirmar HTTP 401 para a antiga `service_role` como `apikey` e Bearer JWT.
- [x] Validar CRM Atoms, Vellance, Vellance Core, GPTMaker, Webhook Leads e Telegram após a revogação, removendo as fixtures.
- [x] Aplicar transacionalmente a proposta SQL versionada da integração Heber Reis no CRM existente.
- [x] Preparar consulta somente leitura para confirmar objetos, ownership, RLS e permissões da writer.
- [x] Preparar runtime, credenciais dedicadas e deploy da Edge Function `heber_reis_receive_lead`.
- [x] Confirmar os objetos no CRM, configurar a role dedicada e implantar a nova Edge Function.
- [x] Validar em produção o recebimento do lead, a notificação Telegram e a limpeza integral da fixture.
- [x] Autorizar a ativação local por `CRM_INTEGRATION_ENABLED=true`, mantendo secrets somente no servidor.
- [x] Validar o formulário real com novo lead e novo interesse recorrente, mantendo cadastro único, histórico, mensagens, imóvel e finalidade.
- [x] Validar no Telegram os títulos distintos de novo lead e novo interesse, sem alterar o fluxo Vellance.
- [x] Confirmar e remover, mediante autorização específica, os dois leads fictícios finais identificados pela consulta 018.
- [x] Autorizar e executar separadamente a publicação definitiva do site em `workers.dev`, sem domínio personalizado.

## Fase 06 — Segurança, testes, SEO e otimização ✅

- [x] Reaproveitar as auditorias, testes de segurança, acessibilidade, responsividade e LGPD já aprovados, sem repeti-los.
- [x] Validar a exposição atual em produção e preparar headers defensivos: CSP, HSTS, `nosniff`, anti-embedding, política de referência e permissões restritas.
- [x] Corrigir a URL canônica para o endereço `workers.dev` vigente e preparar metadados de página, Open Graph, Twitter e imagem social.
- [x] Criar `robots.txt` com bloqueio de áreas administrativas e APIs e sitemap dinâmico limitado a imóveis reais publicados.
- [x] Adicionar dados estruturados do corretor e dos imóveis reais, sem expor endereço privado e sem indexar demonstrações.
- [x] Preservar ISR, imagens otimizadas, fontes locais e carregamento tardio; validar build e pacote Cloudflare sem dependências novas.
- [x] Configurar observabilidade gratuita do Worker com logs de invocação, persistência, source maps e remoção de query strings.
- [x] Aprovar 60 testes existentes, ESLint sem avisos, TypeScript, build Next.js, build OpenNext e dry-run de 2,47 MiB compactados.
- [x] Publicar este checkpoint e validar externamente headers, login, rotas SEO, metadados, imagem social, dados estruturados e observabilidade.

## Fase 07 — Publicação

- [x] Selecionar Cloudflare Workers/OpenNext como candidato gratuito compatível com App Router, rotas server-side, SSR, SSG e ISR.
- [x] Preparar o adaptador Cloudflare, validar página inicial, catálogo, login, proteção administrativa, Supabase, CRM fechado para GET e `next/image` em preview local, sem publicar.
- [x] Resolver a incompatibilidade do `sharp` com recodificação Canvas no navegador e validação binária fechada no servidor, sem serviço pago.
- [x] Validar a rota administrativa no Workerd e o ciclo de upload/download/limpeza em Supabase Storage local isolado.
- [x] Preparar os comandos de secrets server-side e variáveis públicas de produção sem expor HMAC ou credenciais.
- [x] Publicar no Worker independente `heber-reis-imoveis` e validar início, catálogo, login, proteção administrativa, Supabase e endpoint comercial sem enviar leads.
- [x] Corrigir localmente a rejeição do perfil ICC adicionado pelo Canvas ao WebP e validar upload administrativo autenticado no Workerd com Storage local isolado.
- [x] Publicar a correção autorizada do sanitizador WebP no Worker `heber-reis-imoveis`, preservando endereço, variáveis, secrets e integrações.
- [ ] Configurar domínio personalizado, somente mediante autorização futura.
- [x] Preparar monitoramento básico com a observabilidade nativa gratuita da Cloudflare, sem serviço externo.

> A integração da Fase 05 está preservada e o site foi publicado no endereço gratuito `workers.dev`. Domínio personalizado permanece fora do escopo até nova autorização.

## Extensão local — vídeos institucionais da página inicial

- [x] Substituir os três elementos visuais institucionais por players HTML5 verticais com áudio individual e pausa fora da viewport.
- [x] Preparar painel autenticado com três posições, upload por seleção/arrastar, progresso real, prévia, substituição, exclusão e ativação.
- [x] Preparar upload R2 SigV4, validação de 20 MiB, MP4, limpeza pós-substituição e streaming HTTP Range.
- [x] Versionar a tabela Supabase de referências e RLS sem aplicar alteração remota.
- [x] Criar o bucket privado `heber-reis-imoveis-videos`, após autorização explícita.
- [x] Aplicar exclusivamente a migração 008 e validar credenciais locais e CORS autorizados.
- [x] Validar upload SigV4, streaming HTTP Range e limpeza com arquivo temporário, sem publicar.

## Extensão local — estabilização do cadastro e da homepage

- [x] Aplicar exclusivamente a migração `202612170009_property_identifiers.sql` após dry-run limpo e confirmar o histórico remoto alinhado de 001 a 009.
- [x] Validar referências sequenciais, proteção de códigos e slugs duplicados e preservação dos identificadores existentes.
- [x] Estabilizar o fluxo administrativo de seis etapas com salvamento automático em rascunho, edição do mesmo UUID, mapa, fotografias, plantas e revisão.
- [x] Restaurar os Destaques trapezoidais, a consulta de imóveis publicados e os três vídeos institucionais da página inicial.
- [x] Remover exclusivamente a planta `Capturar.JPG` criada no teste, preservando o imóvel publicado, seus dados e as seis fotografias adicionadas posteriormente.
- [x] Confirmar ausência de arquivo órfão: seis registros e seis objetos de fotografias, nenhuma planta residual e três posições de vídeo preservadas.
- [x] Aprovar 65 testes automatizados, ESLint, TypeScript e build de produção.
- [x] Publicar o checkpoint autorizado no Worker `heber-reis-imoveis` e validar por HTTPS as páginas públicas, documentos legais, SEO técnico e login administrativo.
- [x] Publicar a reformulação comercial no commit `94e18b6`, preservando a identidade textual sem fotografia pessoal e validando a versão `3458a372-17f8-416c-a550-65d3b90a6f5d`.
- [x] Reverter emergencialmente para `63ceb344-6761-4506-b571-dba225db37f2` após reproduzir erros intermitentes 1102 e confirmar a estabilização com 40 respostas HTTP 200 consecutivas.
- [x] Restaurar `49154484-fdbc-4221-bf6f-7905c69cab53` para recuperar as APIs administrativas de CEP e geocodificação, mantendo 40 respostas HTTP 200 consecutivas.
- [x] Reduzir o custo de renderização com assinatura de mídias em lote e cache por requisição na página de detalhe.
- [x] Habilitar cache incremental persistente OpenNext no bucket R2 existente, com prefixo isolado, fila e cache de tags em Durable Objects.
- [x] Publicar a versão `23b8e022-6d8c-410f-b2d4-53b92bd1c3ea` e validar 80 acessos às rotas críticas e 10 chamadas controladas ao endpoint comercial sem novo erro 1102.
- [x] Otimizar o formulário de imóvel para consultar somente os identificadores públicos necessários, preservando o fluxo CRM → Telegram.
- [x] Garantir abertura do WhatsApp e e-mail como fallback quando o CRM estiver indisponível.
- [x] Publicar a versão `03cfbb15-6d19-4931-b0a8-6b7fb894c4dd` e validar páginas e endpoint sem cadastrar lead fictício.
- [x] Diagnosticar o 503 do formulário como rejeição do redirect regional da Edge Function pelo transporte do Worker.
- [x] Seguir o redirecionamento de forma restrita ao mesmo projeto Supabase, preservando POST, idempotência e assinatura HMAC.
- [x] Validar o fluxo real site → CRM em produção com resposta HTTP 200 e `status: success`.

## Extensão local — configurações do perfil profissional

- [x] Habilitar a área autenticada de Configurações no painel.
- [x] Permitir editar nome, função, CRECI, WhatsApp, e-mail e região de atendimento.
- [x] Permitir adicionar, trocar e remover a foto de perfil com otimização e remoção de metadados.
- [x] Exibir o perfil configurado acima do formulário dos imóveis, mantendo o marcador HR como fallback.
- [ ] Aplicar a migração 011 no Supabase e publicar a alteração, somente após autorização explícita.
- [x] Corrigir a navegação do novo imóvel para não retornar indevidamente de Valores para Dados básicos.

## Extensão local — organização das informações dos imóveis

- [x] Separar características privativas, coletivas, cômodos e outras informações no cadastro.
- [x] Adaptar campos numéricos e opções ao tipo de imóvel, preservando valores existentes ocultos.
- [x] Reutilizar `developments` para o vínculo e a descrição do condomínio.
- [x] Permitir características adicionais e proximidades com distância opcional.
- [x] Organizar o detalhe público em seções independentes, responsivas e sem conteúdo inventado.
- [x] Ocultar seções vazias, zeros e estados opcionais não informados; limitar listas a oito itens.
- [x] Preparar a migration incremental `202612190012_property_information_sections.sql` com RLS.
- [x] Aprovar 68 testes, TypeScript, ESLint, build e validação visual local em desktop e celular.
- [ ] Aplicar a migration 012 no Supabase somente após autorização explícita.
- [ ] Publicar a alteração somente após aplicação e validação remota autorizadas.
