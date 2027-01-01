# Gerenciamento de imóveis — Fase 04.3.2

## Escopo preparado

O painel possui listagem real com pesquisa, filtros, ordenação e paginação, além de cadastro e edição em seis etapas, pré-visualização administrativa e arquivamento lógico. O formulário mantém novos registros em rascunho por padrão e exige escolha explícita para publicação.

O salvamento usa `admin_save_manual_property(jsonb)`, função atômica `SECURITY INVOKER` que revalida `private.is_admin()`. Ela aceita somente imóveis cuja origem principal seja `manual`, não altera identificadores externos e registra novos imóveis em `property_source_records` com a fonte manual.

Endereços estruturados ficam em `property_addresses`, sem acesso público. `locations.address_public` recebe o endereço somente quando o administrador autoriza sua exibição. O site público continua protegido pelas políticas de publicação existentes.

## Migração aplicada

`202612080004_property_management.sql` foi aplicada isoladamente ao projeto `ahcvqxrlpiudpnjbvryp`. Ela adiciona finalidade, modalidade, condições comerciais, endereço privado, projeção administrativa e a função de salvamento. Também inclui taxonomias operacionais, sem imóveis ou dados fictícios.

`property_management_checks.sql` validou criação, edição, listagem filtrada, arquivamento, autorização e privacidade. Os testes administrativos e as regressões anteriores também foram aprovados; todas as fixtures foram revertidas.

## Limites

- Upload e gerenciamento de arquivos permanecem reservados à subetapa 4.4.
- Não há conexão com DWV ou outro fornecedor.
- Empreendimentos, construtoras, plantas e unidades permanecem para blocos posteriores.
