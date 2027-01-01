# Revisão e publicação — etapa 4.3.5

- A etapa atual do formulário é guardada no `sessionStorage` com chave isolada pelo UUID do imóvel. Somente o número da etapa é armazenado; nenhum dado do cadastro ou credencial é persistido no navegador.
- O aviso nativo de saída continua protegendo alterações não salvas. Após F5, a etapa é restaurada e os dados já salvos vêm novamente do servidor.
- A revisão resume identificação, categoria, tipo, finalidade, modalidade, descrição, diferenciais, localização, metragens, características, valores, disponibilidade e contagens de mídias, com atalhos para correção.
- Salvar rascunho, visualizar, publicar, despublicar e arquivar são ações distintas. Nenhum imóvel é publicado automaticamente.
- Todas as mutações passam novamente por autenticação administrativa, validação de entrada e RLS. Publicação e despublicação invalidam catálogo e páginas individuais.
- A pré-visualização usa a rota administrativa autenticada e pode exibir rascunhos sem criar acesso público.
- Ações de compartilhamento público ficam ocultas na pré-visualização enquanto o imóvel não estiver publicado. A rota pública continua consultando exclusivamente imóveis publicados.
- O repositório público consulta exclusivamente `publication_status=published`. Mídias dependem também de `is_public=true`; coordenadas e endereço dependem da projeção pública já protegida no banco.
- Estados de disponibilidade são traduzidos de forma centralizada. Características com valor zero são omitidas, e as áreas privativa e total são exibidas separadamente quando informadas.
- A revisão informa contagens totais e quantas fotografias e plantas estão autorizadas para publicação, com concordância singular/plural.
- Fotografias mantêm a galeria existente e agora oferecem o atalho “Ver todas as fotos”. Plantas usam um visualizador reutilizável em tela cheia, com zoom progressivo, movimentação, gestos, controles e fechamento por `ESC`.
- O mapa é renderizado somente quando a projeção pública foi expressamente autorizada e as duas coordenadas são finitas e estão dentro dos limites geográficos válidos.
- O rodapé público usa exclusivamente a classe `.site-footer`; não há mais seletor visual global para o elemento HTML `footer`. Assim, o `<footer class="admin-form-actions">` do formulário mantém fundo claro, espaçamento compacto e controles isolados dos estilos públicos.
- O rodapé administrativo usa botões de 44 px, alinhamento explícito e breakpoints próprios. A hierarquia preserva publicação em verde-escuro, pré-visualização legível e arquivamento separado.
- URLs assinadas de mídia têm validade e cache máximos de cinco minutos. Após despublicar, nenhuma nova URL é emitida, mas uma URL anteriormente emitida pode funcionar até expirar. Revogação instantânea exigiria outra estratégia de entrega, não autorizada nesta etapa.

## Validação visual

O rodapé administrativo foi validado no navegador real em desktop e em viewports equivalentes a tablet e celular, incluindo contraste, alinhamento, quebras responsivas e separação do arquivamento.

## Encerramento manual — 10/12/2026

O proprietário validou manualmente a publicação e a despublicação do imóvel temporário Casa, referência 01. Durante o ciclo foram confirmados o indicador de processamento, a confirmação de sucesso, a mudança imediata de status, a entrada no catálogo após publicar, a opção de despublicar e a retirada do catálogo após despublicar.

Após o teste, uma inspeção administrativa somente de leitura confirmou:

- status final `RASCUNHO` e mensagem de salvamento como rascunho;
- preservação da referência 01, identificação, descrição, localização, características, metragens, valor e disponibilidade;
- preservação de 5 fotografias, 1 planta e fotografia de capa;
- preservação das autorizações individuais: 3 fotografias e 1 planta autorizadas para publicação;
- ausência do imóvel no catálogo público, que retornou zero imóveis publicados;
- imóvel temporário mantido, sem exclusão ou arquivamento.

A etapa 4.3.5 está encerrada. Continuam fora deste encerramento e pendentes na etapa 4.4 as validações públicas específicas de vídeo YouTube e tour Matterport. A etapa 4.5 não foi iniciada.
