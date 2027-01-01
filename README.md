# Heber Reis Imóveis

Site imobiliário de Heber Reis, corretor de imóveis em Maringá e região — CRECI-PR 55693.

## Estado

Fases 01 a 06 concluídas e publicadas. A Fase 06 reaproveitou as validações anteriores e fechou somente as lacunas reais de segurança de produção, SEO, compartilhamento social, dados estruturados, desempenho e monitoramento. A versão pública ativa é `49154484-fdbc-4221-bf6f-7905c69cab53`; a reformulação `3458a372-17f8-416c-a550-65d3b90a6f5d` foi revertida após erros intermitentes 1102 do runtime.

## Checkpoint local de estabilização — 17/12/2026

A branch `experimental/redesign-alto` contém a estabilização do cadastro administrativo em seis etapas, identificadores sequenciais, geolocalização, gestão de mídias, homepage com Destaques trapezoidais e os três vídeos institucionais no R2. A migração `202612170009_property_identifiers.sql` foi aplicada exclusivamente no projeto Heber Reis Imóveis após dry-run limpo; o histórico remoto ficou alinhado de 001 a 009.

Na limpeza final autorizada, somente a planta `Capturar.JPG` criada durante o teste foi removida do Supabase Storage e de `property_media`. O imóvel `b8d03435-b90a-491d-9cbf-84de42fe449c` permaneceu publicado, com referência `CA0001`, todos os dados cadastrais e seis fotografias. A conferência final encontrou seis registros e seis objetos de fotografias, nenhuma planta residual e as três posições de vídeos preservadas. O checkpoint foi publicado em 18/12/2026 no Worker existente, sem domínio personalizado.

Validações do checkpoint: 65 testes automatizados, ESLint, TypeScript e build de produção aprovados. A verificação externa confirmou HTTP 200 na página inicial, catálogo, lançamentos, documentos legais, `robots.txt`, sitemap e login administrativo.

## Fase 06 — segurança, SEO e otimização

- URL canônica alinhada ao endereço atual `workers.dev`; nenhum domínio personalizado foi configurado.
- `robots.txt` permite o site público e bloqueia `/admin/` e `/api/`; o sitemap inclui somente páginas gerais e imóveis reais publicados.
- Metadados Open Graph e Twitter usam uma imagem social própria gerada com a identidade visual do projeto.
- JSON-LD identifica Heber Reis como `RealEstateAgent`; imóveis reais usam `Product`/`Offer` em BRL sem endereço completo. Conteúdo fictício continua sem indexação e sem dados estruturados comerciais.
- Headers preparados: CSP compatível com Supabase, Unsplash, YouTube, OpenStreetMap e Matterport; HSTS; `nosniff`; `DENY`; política de referência e permissões restritas. O cabeçalho informativo `X-Powered-By` foi removido.
- ISR de cinco minutos, `next/image`, fontes auto-hospedadas e carregamento tardio foram preservados. O dry-run do Worker ficou em 2,47 MiB gzip, abaixo do limite já adotado para o plano gratuito.
- Observabilidade nativa da Cloudflare permanece habilitada e agora está explícita para logs de invocação persistidos, source maps e query strings removidas, sem serviço pago ou coleta adicional no navegador.

Validações aprovadas: 60 testes automatizados existentes, ESLint sem avisos, TypeScript, build Next.js, build OpenNext e Wrangler. Após o deploy, a verificação externa confirmou os headers defensivos, login administrativo protegido, `/robots.txt`, `/sitemap.xml`, canonicals, Open Graph, Twitter, imagem social PNG, JSON-LD e ausência de respostas 5xx nas rotas verificadas.

A observabilidade usa somente Workers Logs nativo, sem Logpush, traces ou destino externo pago. A configuração remove query strings e mantém source maps. Conforme a documentação vigente da Cloudflare em 15/12/2026, o plano gratuito inclui até 500 MB de ingestão diária por conta; nenhum recurso pago foi ativado.

## Publicação existente

O site usa o Cloudflare Worker independente `heber-reis-imoveis`, com o adaptador OpenNext. A publicação inicial validou página inicial, catálogo, login, proteção anônima do painel, leitura pública do Supabase, endpoint CRM fechado para GET e otimização do `next/image`. O checkpoint local da Fase 06 gera 2,47 MiB compactados no dry-run, abaixo do limite de 3 MiB adotado para o plano gratuito.

A incompatibilidade do `sharp` nativo foi removida sem serviço pago. Fotografias são recodificadas no navegador em WebP com qualidade 84 e dimensão máxima de 1920 px; plantas são recodificadas em PNG com dimensão máxima de 3000 px para preservar textos e linhas. A recodificação por Canvas elimina EXIF e GPS. O servidor não confia no navegador: exige o formato canônico de cada tipo, valida assinatura, estrutura, dimensões, limite de pixels e ausência de EXIF, XMP, perfil ICC e chunks textuais antes de gravar no Supabase Storage.

O runtime OpenNext respondeu corretamente com HTTP 405 para método não suportado e HTTP 401 para tentativa de upload sem sessão, eliminando o erro 500 anterior. Um bucket temporário no Supabase local isolado validou upload e download e foi removido ao final. Upload múltiplo, ordenação, capa, substituição, exclusão, visibilidade, autenticação e Storage permanecem no fluxo existente.

## Preparação manual da Cloudflare

Crie `.dev.vars` a partir de `.dev.vars.example` e preencha os valores reais somente no arquivo ignorado pelo Git. As variáveis `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` são públicas por definição e precisam existir no momento do build. `GEOAPIFY_API_KEY`, `CRM_INTEGRATION_URL`, `CRM_INTEGRATION_KEY_ID` e `CRM_INTEGRATION_HMAC_SECRET` permanecem apenas no servidor.

```powershell
npm ci
npm test
npm run lint
npm run typecheck
npm run build
npm run build:cloudflare
npx wrangler dev --env-file .dev.vars
npx wrangler deploy --dry-run
```

As variáveis e secrets de produção já estão configurados no Worker. Após nova autorização explícita, o checkpoint pode ser publicado sem recadastrar ou expor esses valores:

```powershell
npx wrangler deploy
```

O comando final não foi executado nesta fase e continua dependendo de autorização. Não use `NEXT_PUBLIC_` para HMAC, Geoapify ou qualquer outra credencial secreta.

## Tecnologias

- Next.js 16 com App Router
- React 19 e TypeScript
- Tailwind CSS 4
- Lucide React
- ESLint
- Supabase JS e Supabase SSR

## Executar localmente

```bash
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

## Verificações

```bash
npm run lint
npm run typecheck
npm run build
```

## Estrutura principal

- `src/app`: layout, metadados e página inicial.
- `src/components`: seções reutilizáveis da interface.
- `src/data`: conteúdo demonstrativo tipado.
- `src/lib`: camada de acesso aos dados, substituível futuramente pelo Supabase.
- `src/lib/supabase`: clientes públicos para browser e servidor, sem chave administrativa.
- `src/lib/integrations`: contratos genéricos para futuras fontes imobiliárias, sem conexão externa ativa.
- `src/app/admin`: login, callback, dashboard e rotas administrativas protegidas.
- `src/components/admin`: shell responsivo e navegação lateral do painel.
- `src/lib/admin-properties.ts`: camada administrativa server-only para consulta e mutação de imóveis.
- `supabase/migrations`: esquema, índices, RLS e Storage versionados.
- `docs/VIDEOS_PAGINA_INICIAL_R2.md`: arquitetura, segurança e ativação pendente dos três vídeos institucionais no Cloudflare R2.
- `docs/ARQUITETURA_MULTIFONTE.md`: decisões, proteções e limites da arquitetura de integração.
- `docs/GEOLOCALIZACAO_ADMINISTRATIVA.md`: fluxo, segurança, serviços externos, atribuições e limitações da geolocalização.
- `docs/GESTAO_MIDIAS.md`: processamento, segurança, limites, armazenamento e pendências da gestão de mídias.
- `docs/AUDITORIA_FASE_04.md`: falhas, correções, validações, testes e pendências da etapa 4.5.
- `docs/PLANEJAMENTO_CRM_FASE_5_1_C.md`: auditoria recebida, contrato proposto, segurança, idempotência, backup, reversão, rotação e testes simulados da integração de leads.
- `docs/ESPECIFICACAO_CRM_FASE_5_1_D.md`: contrato v1, HMAC, replay, idempotência, recorrência, falhas, LGPD, testes e critérios de aprovação.
- `docs/REGISTRO_BACKUP_CRM_FASE_5_1_D.md`: evidências fornecidas sobre backup, restauração isolada, contagens e limitações operacionais.
- `docs/CHECKLIST_SEGURANCA_CRM_FASE_5_1_D.md`: controles e gates de segurança para implementação e deploy futuros.
- `docs/RELATORIO_FASE_5_2_A.md`: implementação local, testes, decisões, limitações e gates restantes da integração CRM.
- `docs/MAPEAMENTO_ESTRUTURAL_CRM_FASE_5_2_B.md`: colunas, constraints, índices, RLS, trigger sanitizado e compatibilidade do contrato.
- `docs/CHECKLIST_PRODUCAO_CRM_FASE_5_2_B.md`: pendências administrativas, técnicas e operacionais antes de produção.
- `docs/RELATORIO_FASE_5_2_B.md`: fontes consultadas, resultados, decisões conservadoras e limitações.
- `docs/RELATORIO_FASE_5_2_C.md`: implementação transacional, falha de RLS encontrada, validações e limitações.
- `docs/CHECKLIST_IMPLANTACAO_CRM_FASE_5_2_C.md`: gates de segurança, compatibilidade, implantação e rollback.
- `docs/RELATORIO_FASE_5_3.md`: inventário, endpoint comercial, formulários, rastreamento, testes e limitações.
- `docs/RELATORIO_FASE_5_4.md`: compatibilidade do trigger, simulação de entrega, retries, reconciliação e limitações.
- `docs/PLANO_ROTACAO_CREDENCIAIS_CRM_FASE_5_4.md`: sequência coordenada para substituir credenciais expostas.
- `docs/CHECKLIST_VALIDACAO_TELEGRAM_FASE_5_4.md`: gates para um futuro teste real autorizado.
- `docs/PROPOSTA_EVOLUCAO_NOTIFICACOES_CRM_FASE_5_4.md`: proposta não aplicada para rastreabilidade no mecanismo existente.
- `docs/RELATORIO_CONSOLIDADO_FASES_5_5_5_6.md`: matriz final de validação, resultados, correção e limitações.
- `docs/ROTEIRO_OPERACIONAL_IMPLANTACAO_CRM.md`: sequência única de implantação, responsabilidades, riscos, verificações e recuperação.
- `docs/CHECKLIST_APROVACAO_ADMINISTRATIVA_FASES_5_5_5_6.md`: gates de negócio, segurança e operação.
- `docs/PLANO_CONSOLIDADO_ROLLBACK_CRM.md`: critérios de interrupção e rollback por camada.
- `docs/PROPOSTA_SUBSTITUICAO_CREDENCIAL_TRIGGER.md`: sequência HMAC, comandos, rollback e revogação controlada da credencial privilegiada do trigger.
- `docs/PENDENCIAS_BLOQUEANTES_PRODUCAO_CRM.md`: bloqueios que impedem ativação imediata.
- `src/app/api/commercial-leads`: endpoint público server-side da integração, protegido por feature flag.
- `src/components/commercial-lead-form.tsx`: formulário reutilizável de contato, interesse e agendamento.
- `src/lib/crm-integration`: núcleo tipado e adaptadores locais da integração, sem dependência do esquema real.
- `supabase/functions/heber_reis_receive_lead`: Edge Function implantada para recepção autenticada dos leads do site.
- `supabase/proposals`: propostas SQL locais deliberadamente fora do fluxo de migrations.
- `public/brand`: destino da futura logo oficial.
- `public/images`: destino de fotografias próprias/licenciadas.

Consulte `ROADMAP.md` e `ESTADO_PROJETO.json` antes de iniciar uma nova fase.

## Fonte de dados

Defina `PROPERTY_DATA_SOURCE=local` para demonstração local ou `PROPERTY_DATA_SOURCE=supabase` após aplicar e validar as migrações. Não existe fallback silencioso entre as fontes. Consulte [supabase/README.md](supabase/README.md) para aplicação manual.

## Publicação Cloudflare

O site está publicado no Worker independente `heber-reis-imoveis`:

- URL: https://heber-reis-imoveis.heberreis2.workers.dev
- Hospedagem: Cloudflare Workers no endereço gratuito `workers.dev`.
- Domínio personalizado e URLs de preview: desabilitados.
- Runtime: OpenNext para Cloudflare, com Supabase, CRM e Geoapify configurados por variáveis e secrets.
- Cache: conteúdo incremental persistido no prefixo isolado `incremental-cache` do bucket R2 existente, com fila e invalidação por tags em Durable Objects.
- Validação pós-publicação: 80 respostas HTTP 200 consecutivas em início, catálogo, detalhe de imóvel e login; 10 respostas JSON controladas do endpoint comercial, sem erro 1102.

Nenhum lead fictício foi enviado durante a validação pós-publicação.

### Correção do upload publicada

O WebP criado pelo Chrome via Canvas pode conter um chunk `ICCP` gerado pelo próprio navegador. O cliente agora reconstrói o RIFF antes do upload, remove `ICCP`, EXIF e XMP e limpa as flags correspondentes do `VP8X`, mantendo o bitstream e as dimensões. O servidor continua rejeitando metadados, animação, RIFF inconsistente e dimensões excessivas.

A correção foi validada no Workerd com login administrativo real e Storage Supabase local isolado. O endereço público e as integrações existentes foram preservados na publicação da Fase 06.

### Estabilização do Worker

As consultas de mídias públicas passaram a assinar URLs em lote, e o detalhe do imóvel deixou de repetir a mesma consulta durante a geração de metadados e da página. O cache persistente do OpenNext foi habilitado no R2 já existente, sem novo bucket ou plano pago. A versão ativa é `23b8e022-6d8c-410f-b2d4-53b92bd1c3ea`.

O envio de interesse em um imóvel consulta somente ID, referência e slug publicados antes de encaminhar o contato ao CRM e ao fluxo existente do Telegram. WhatsApp e e-mail permanecem acessíveis como fallback caso o CRM esteja temporariamente indisponível. A versão ativa é `03cfbb15-6d19-4931-b0a8-6b7fb894c4dd`.

O transporte para o CRM trata de forma manual e restrita o redirecionamento regional da Edge Function: somente HTTPS, o mesmo caminho e hosts oficiais do mesmo projeto Supabase recebem novamente o POST assinado. O fluxo completo foi confirmado em produção com HTTP 200 e `status: success`.

### Configurações do perfil profissional

O painel em `/admin/configuracoes` permite editar os dados profissionais usados no formulário dos imóveis e adicionar, trocar ou remover a foto de perfil. A imagem é recodificada em WebP no navegador, sem EXIF, GPS, ICC ou XMP, e validada novamente no servidor. Na ausência de foto, o site mantém o marcador textual `HR`.

A ativação exige a migração versionada `202612190011_professional_profile_settings.sql`, que cria o bucket `site-assets` e mantém a escrita restrita ao administrador autenticado. A migração e a publicação remotas permanecem pendentes de autorização explícita.

O cadastro administrativo valida os campos obrigatórios em cada etapa antes de avançar. Ao sair de Valores, uma eventual falha no salvamento automático permanece na etapa atual e apresenta as pendências, sem devolver silenciosamente o usuário para Dados básicos.

### Organização das informações dos imóveis

O cadastro local separa características privativas, características do condomínio, cômodos, áreas, documentação, outras informações, proximidades e condições comerciais. Os campos se adaptam ao tipo do imóvel, e opções adicionais podem ser informadas sem criar colunas booleanas específicas. O vínculo com condomínio reutiliza `developments`.

A página de detalhe preserva cabeçalho, rodapé, galeria, preço e formulário lateral. As informações são distribuídas em até quatro colunas, listas mostram inicialmente oito itens e seções sem conteúdo são omitidas integralmente. A migration `202612190012_property_information_sections.sql` está preparada localmente e ainda não foi aplicada ao Supabase remoto.
