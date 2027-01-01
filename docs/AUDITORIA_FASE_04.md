# Auditoria integrada da Fase 04 — etapa 4.5

Data: 11/12/2026

Checkpoint de origem: `6ce1f5b`

Escopo: painel administrativo, catálogo público e controles de segurança da Fase 04.

## Resultado

A auditoria integrada foi concluída localmente. A Fase 04 permanece aberta somente para autorização do push e do encerramento definitivo. Não houve migração, alteração remota, mudança de RLS ou avanço para a Fase 05.

O imóvel temporário Casa, referência 01 (`9bbf009f-95cc-4103-a9d6-d52aed4b6fa4`), foi acessado apenas para leitura. O painel confirmou status RASCUNHO, 5 fotografias, 1 planta, capa definida, 3 fotografias autorizadas e 1 planta autorizada. O catálogo público retornou zero imóveis e não exibiu esse registro.

## Falhas encontradas e correções

- A definição de senha validava a sessão, mas não repetia a autorização administrativa ativa. A página e a Server Action agora exigem vínculo ativo em `admin_users`.
- Alterações de mídia e arquivamento não invalidavam todas as páginas públicas afetadas. Upload, substituição, capa, visibilidade, ordem, links externos e exclusões agora invalidam o catálogo e as páginas de detalhe; o arquivamento também invalida o detalhe dinâmico.
- O nome de arquivo percent-encoded inválido podia causar erro não tratado. A rota agora responde com erro controlado.
- A ampliação administrativa de fotografias não fechava por ESC nem bloqueava a rolagem da página. Ambos os comportamentos foram adicionados.
- A substituição de imagem não era acionável por teclado, respostas de upload não JSON podiam interromper a interface e falhas ao excluir links externos não eram informadas. Os três fluxos foram endurecidos.
- Os testes de provedores externos foram ampliados para YouTube móvel, subdomínio Matterport permitido e domínio semelhante malicioso rejeitado.

## Auditoria funcional e visual

- Autenticação: `/admin` sem cookies redireciona para o login; a API administrativa sem sessão responde `401`.
- Autorização: layout protegido, Server Actions, rotas de geocodificação e mídia revalidam a autorização no servidor; RLS permanece como segunda barreira.
- Imóveis: cadastro em seis etapas, edição, revisão, rascunho, publicação, despublicação e arquivamento lógico foram revisados. A publicação/despublicação manual já havia sido aprovada na etapa 4.3.5.
- Geolocalização: CEP, Geoapify server-only, rate limiting persistente, Leaflet sob ação explícita e projeção pública condicionada foram revisados sem chamadas adicionais ao provedor.
- Mídias: limites, validação real, compressão/recodificação, buckets privados, capa, ordem, substituição, exclusão, autorização individual e URLs assinadas foram revisados.
- Visualizadores: galeria, “Ver todas as fotos” e planta em tela cheia foram inspecionados no navegador. A planta passou de 100% para 150% e fechou por ESC.
- Responsividade: catálogo e revisão administrativa foram inspecionados em desktop, largura intermediária e viewport de 400 px. Controles e ações permaneceram legíveis e empilhados, sem o rodapé público interferir no formulário.
- Catálogo e filtros: com zero imóveis publicados, cidade e bairro permaneceram apenas em “Todos”, confirmando opções derivadas do conjunto publicado, sem valores fixos.
- Segurança: nenhum segredo foi encontrado em arquivos rastreados; somente `.env.example` está versionado. Buckets continuam privados e políticas públicas exigem imóvel publicado, não demonstrativo e mídia autorizada.

## Verificações aprovadas

- `npm test`: 17/17 testes aprovados.
- `npm run typecheck`: aprovado.
- `npm run lint`: aprovado sem avisos.
- `npm run build`: compilação, TypeScript e geração das páginas aprovadas.
- `npm audit --omit=dev`: 0 vulnerabilidades.
- `npm audit`: 0 vulnerabilidades.
- `npm ls --depth=0`: árvore de dependências consistente.
- `git diff --check`: aprovado.
- Varredura de credenciais e arquivos de ambiente rastreados: aprovada.

Após concluir o build com código de saída zero, o Node/libuv no Windows emitiu uma asserção de encerramento `UV_HANDLE_CLOSING`. O artefato foi produzido e todas as etapas do Next.js foram concluídas; o evento fica registrado como particularidade ambiental a observar, sem evidência de falha da aplicação.

## Pendências e limites

- Validar com links reais, em imóvel autorizado para teste, a incorporação pública do YouTube e a abertura do Matterport. A normalização e a lista de hosts estão cobertas por testes automatizados, mas não havia mídia externa cadastrada.
- Reavaliar plano, capacidade e privacidade de Supabase, Geoapify e OpenStreetMap antes da produção.
- A proteção HaveIBeenPwned permanece indisponível no plano Supabase atual.
- O push e o encerramento definitivo da Fase 04 dependem de autorização explícita.
- DWV e os módulos de construtoras, empreendimentos, tipologias e unidades permanecem adiados.
