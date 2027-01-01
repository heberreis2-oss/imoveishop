# Gestão de mídias — etapa 4.4

## Arquitetura

- Fotografias: bucket privado `property-photos`.
- Plantas: bucket privado `property-floor-plans`, separadas das fotografias por `kind=floor_plan`.
- Vídeos e tours: somente links HTTPS em `property_videos`; arquivos de vídeo não são armazenados.
- Caminhos usam `{property_id}/{uuid}.{ext}` e nunca o nome fornecido pelo usuário.
- O navegador usa apenas a chave publicável. A rota valida sessão e vínculo administrativo; RLS e políticas do Storage validam novamente.
- A página pública consulta apenas imóveis publicados e mídias marcadas como públicas, entregues por URL assinada temporária de cinco minutos. Após despublicar, novas URLs deixam de ser emitidas imediatamente; uma URL já emitida pode permanecer válida somente até completar esses cinco minutos. O cache do objeto usa o mesmo limite.
- O `next/image` aceita exclusivamente o host exato do projeto Supabase e o caminho `/storage/v1/object/sign/**`; isso permite renderizar as miniaturas assinadas sem ampliar a lista de origens remotas.

## Processamento

O servidor verifica tamanho, MIME declarado, assinatura/formato real e limite de pixels com Sharp. A imagem é autorrotacionada, redimensionada sem corte nem ampliação e recodificada. A recodificação remove EXIF, GPS e outros metadados. Fotografias usam WebP (até 1920 px, qualidade 84). Para novas plantas, o servidor gera PNG otimizado e WebP sem perdas, compara os tamanhos e armazena somente o menor. O WebP sem perdas preserva pixel a pixel medidas, textos, traços e proporções. Arquivos existentes não são modificados automaticamente.

O alvo de 500 KB é preferencial, não absoluto: fotografias com muitos detalhes podem ficar maiores para evitar perda visual excessiva. O limite de entrada é 12 MB e 50 megapixels.

## Limites e consumo estimado

- 30 fotografias por imóvel.
- 10 plantas por imóvel.
- Cenário preferencial: 30 × 500 KB + 10 × 1 MB = aproximadamente 25 MB por imóvel.
- Dez imóveis nesse perfil consumiriam aproximadamente 250 MB, sem contar banco e versões órfãs.
- O plano Free oferece atualmente 1 GB de arquivos, limite global máximo de 50 MB por upload e 10 GB de egress mensal (5 GB em cache + 5 GB sem cache). No cenário preferencial, 1 GB comportaria cerca de 40 imóveis antes de folgas e outros arquivos; recomenda-se operar abaixo desse teto.
- O aplicativo restringe a entrada a 12 MB, abaixo do máximo do plano. Nenhuma transformação paga do Supabase é utilizada; a otimização ocorre no servidor Next.js.

## Consistência e órfãos

Falha ao registrar um upload remove imediatamente o arquivo recém-enviado. Exclusão remove primeiro o objeto e preserva o registro se o Storage falhar. Substituição envia o novo objeto, atualiza o registro e só então remove o anterior. Uma falha na última remoção é informada ao administrador para limpeza posterior.

## Migração remota

`202612100007_property_media_management.sql` acrescenta capa, metadados técnicos e tipo de conteúdo externo. Foi aplicada em 10/12/2026 exclusivamente ao projeto `heber-reis-imoveis` (`ahcvqxrlpiudpnjbvryp`), após dry-run e autorização explícita. O histórico remoto ficou alinhado de `001` a `007`.

O lint remoto não encontrou erro novo; permanece somente o aviso preexistente de conversão `text` para `uuid` em `admin_save_manual_property`. A inspeção confirmou RLS em `property_media`, `property_videos` e `storage.objects`, buckets privados, políticas administrativas fechadas e leitura pública condicionada simultaneamente a imóvel publicado e mídia autorizada.

Em 10/12/2026, o teste funcional revelou que o upload persistia corretamente, mas a miniatura causava erro de renderização porque o host assinado do Supabase ainda não estava autorizado em `next.config.ts`. O padrão remoto foi restringido ao host e caminho assinados do projeto. O formulário aninhado de links externos também foi removido para evitar problemas de hidratação e submissão do cadastro principal. A auditoria posterior encontrou sete caminhos de mídia, todos pareados entre banco e Storage, sem órfãos ou duplicações inesperadas.

## Provedores externos

Vídeos aceitam apenas YouTube e incorporam `youtube-nocookie.com`. Tours aceitam inicialmente `my.matterport.com`. Outros hosts exigem inclusão explícita em `VIRTUAL_TOUR_ALLOWED_HOSTS` e revisão de privacidade e segurança.

## Validação do proprietário

Em 10/12/2026 foram aprovados manualmente: upload múltiplo, compressão, capa, ordenação, persistência após atualização, ampliação, exclusão, substituição e upload separado de plantas. O ciclo manual de publicação e despublicação confirmou que as mídias do imóvel Casa, referência 01, foram preservadas e deixaram de ser expostas pelo catálogo após o retorno a rascunho. As validações públicas específicas de vídeo YouTube e tour Matterport permanecem pendentes.
