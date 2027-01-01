# Registro documental do backup e da restauração do CRM

Data do registro: 11/12/2026

Fonte: resultados confirmados pelo responsável do projeto. Os arquivos, exports e dados pessoais não foram abertos, copiados ou adicionados a este repositório.

## Backup principal

- Local externo ao repositório: `K:\VELLANCE\RAR.CONSTRUCAO DO SITE\BACKUP-CRM-VELLANCE`.
- Arquivo PostgreSQL: `crm_postgresql.dump`.
- Tamanho informado: `3.205.817` bytes.
- SHA-256 informado: `7D0AA244502B56DFFA53A093C23E77D393CE5D60EC80C3D6D4AF49DED1904C4F`.
- A senha PostgreSQL original foi recuperada sem redefinição.

O caminho, nome, tamanho e hash são metadados de inventário. O backup não pertence ao Git e não deve ser movido para dentro do workspace.

## Validações confirmadas

- leitura do catálogo interno do dump;
- leitura integral do arquivo;
- restauração em container Docker isolado;
- código de saída da restauração `0`;
- conferência das quantidades restauradas.

## Ambiente de restauração

- Container: `crm-vellance-restore-test`.
- Banco: `crm_restore`.
- Rede: `none`.
- Imagem: Supabase PostgreSQL `17.12.0.002`.
- Backup montado somente para leitura.
- Restauração executada com `supabase_admin`.
- Papéis locais `NOLOGIN` criados apenas para compatibilidade: `supabase_realtime_admin` e `supabase_functions_admin`.

Esses papéis locais não comprovam equivalência integral de grants, ownership ou comportamento do ambiente original.

## Contagens restauradas informadas

- Leads CRM: 27.
- Histórico CRM: 73.
- Perfis CRM: 2.
- Administradores Vellance: 1.
- Leads Vellance: 0.
- Bairros: 17.
- Imóveis: 13.
- Usuários Auth: 6.
- Metadados Storage: 212.

As contagens são evidências de consistência, não autorização para acessar os registros.

## Backups complementares informados

- 212 objetos do Storage baixados e validados.
- Quatro Edge Functions exportadas.
- Estrutura das tabelas exportada.
- Políticas RLS exportadas.
- Constraints, índices e triggers exportados.

Nenhum desses artefatos foi importado para o repositório Heber Reis Imóveis nesta etapa.

## Alcance comprovado

A restauração lógica do PostgreSQL e a leitura do dump foram comprovadas no ambiente isolado descrito. Isso reduz o risco de um backup estruturalmente ilegível, mas não comprova recuperação operacional completa do CRM.

## Limitações e pendências de recuperação

- Auth, JWT, secrets, SMTP e provedores externos não foram recuperados ponta a ponta.
- Objetos do Storage foram validados como arquivos, mas o serviço e suas autorizações não foram restaurados operacionalmente.
- Edge Functions foram exportadas, mas runtime, secrets, rotas e chamadas externas não foram reconstituídos.
- Telegram, GPTMaker e demais integrações não foram testados.
- Papéis locais não reproduzem necessariamente todos os privilégios originais.
- Não há comprovação documentada de RTO, RPO ou restauração em projeto Supabase completo.
- Credenciais anteriormente expostas ainda precisam de rotação controlada.

## Requisitos para um futuro ensaio operacional

1. Ambiente isolado e autorizado, sem dados pessoais ou com dados devidamente protegidos.
2. Inventário de versões, configurações e secrets apenas por nome.
3. Recriação de Auth, Storage, Functions e políticas com privilégio mínimo.
4. Serviços externos simulados, sem notificações reais.
5. Critérios de RTO/RPO e checklist de integridade.
6. Registro de falhas, diferenças de privilégios e procedimento de reversão.
7. Descarte seguro do ambiente de teste após aprovação.

Este registro não substitui um runbook completo de disaster recovery.
