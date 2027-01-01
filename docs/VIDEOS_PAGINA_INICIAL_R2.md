# Vídeos da página inicial — Cloudflare R2

Implementação local preparada para três vídeos MP4 verticais, sem criação ou alteração de recursos remotos.

## Recursos remotos configurados em 16/12/2026

1. Bucket privado `heber-reis-imoveis-videos`, classe Standard e região ENAM confirmado.
2. Credenciais R2 limitadas ao bucket configuradas somente no ambiente local.
3. Migração `202612150008_home_videos.sql` aplicada exclusivamente no projeto `ahcvqxrlpiudpnjbvryp`.
4. CORS restrito a `http://localhost:3000` e ao Worker do projeto, com PUT/GET/HEAD, `Content-Type` e `Range`.
5. Upload SigV4, leitura HTTP Range e exclusão validados com objeto temporário; bucket confirmado vazio após o teste.

## Fluxo

- O painel reutiliza a sessão Supabase e confirma a autorização em `admin_users`.
- O servidor gera uma URL PUT R2 SigV4 com validade de 15 minutos, chave aleatória e tipo `video/mp4` assinado.
- O navegador envia diretamente ao R2 e mede progresso real via `XMLHttpRequest.upload.onprogress`.
- O servidor confirma tamanho no R2 antes de persistir a referência no Supabase.
- Na substituição, o arquivo anterior só é removido depois da persistência bem-sucedida do novo.
- A reprodução passa por uma rota que encaminha `Range` ao R2 e devolve `206 Partial Content` e os respectivos headers.

O limite aceito é 20 MiB. Nenhum vídeo é armazenado no Supabase Storage e nenhuma credencial R2 é exposta ao frontend.
