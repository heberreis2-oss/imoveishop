# Propostas SQL não aplicáveis automaticamente

Este diretório contém desenhos incrementais para revisão. Ele não faz parte de `supabase/migrations` e não deve ser usado por `db push`.

Regras:

- não aplicar em qualquer ambiente sem autorização expressa;
- revisar nomes, ownership, privilégios e compatibilidade com o CRM;
- substituir placeholders somente por canais seguros;
- nunca adicionar credenciais;
- executar primeiro em ambiente isolado e descartável, com dados fictícios.

Os scripts em `tests/` montam somente uma estrutura equivalente sintética e validam a proposta. Eles não devem ser apontados para o CRM, para o banco do site ou para backups restaurados.
