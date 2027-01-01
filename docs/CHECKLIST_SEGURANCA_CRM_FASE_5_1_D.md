# Checklist de segurança — integração CRM 5.1-D

Estado: especificação. Itens de implementação permanecem desmarcados e exigem autorização própria.

## Antes de implementar

- [x] Project ref e endpoint do CRM registrados sem credenciais.
- [x] Backup PostgreSQL e restauração isolada registrados por evidências fornecidas pelo responsável.
- [x] Limitações da restauração operacional documentadas.
- [x] Contrato v1 e códigos de resposta especificados.
- [x] HMAC, string canônica, replay e idempotência especificados.
- [x] Normalização, recorrência, spam, retry e LGPD especificados.
- [ ] Revisar apenas exports estruturais sanitizados e concluir o mapeamento físico.
- [ ] Aprovar modelo de ameaça e privilégio mínimo.
- [ ] Definir base legal, retenção, texto de consentimento e canal de direitos LGPD.
- [ ] Definir RTO, RPO e runbook de recuperação operacional.

## Segredos e credenciais

- [ ] Rotacionar coordenadamente o token do Telegram exposto.
- [ ] Rotacionar coordenadamente a credencial privilegiada exposta.
- [ ] Remover valores incorporados de código, trigger, histórico e logs acessíveis.
- [ ] Criar chave dedicada de no mínimo 256 bits para HMAC.
- [ ] Armazenar segredos somente em secret managers autorizados.
- [ ] Confirmar que nenhuma chave administrativa chega ao frontend.
- [ ] Ensaiar rotação com duas chaves por janela curta e revogação verificável.

## Endpoint e protocolo

- [ ] Aceitar somente `POST`, HTTPS e JSON UTF-8 até 16 KiB.
- [ ] Validar versão, `key_id`, timestamp, nonce, idempotency key e assinatura.
- [ ] Comparar HMAC em tempo constante.
- [ ] Rejeitar timestamp fora de ±300 segundos.
- [ ] Persistir e rejeitar nonce reutilizado.
- [ ] Rejeitar campos desconhecidos e conteúdo proibido.
- [ ] Não seguir redirecionamentos.
- [ ] Sanitizar todas as respostas de erro.

## Dados e integridade

- [ ] Normalizar telefone brasileiro sem correção heurística.
- [ ] Preservar a parte local do e-mail.
- [ ] Usar fingerprint com HMAC/pepper, nunca hash simples de PII.
- [ ] Validar origem e imóvel exclusivamente no servidor.
- [ ] Diferenciar replay, recorrência e conflito de identidade.
- [ ] Garantir atomicidade entre idempotência, lead e histórico.
- [ ] Garantir constraint única para idempotência.
- [ ] Não mesclar automaticamente identidades conflitantes.
- [ ] Garantir no máximo uma notificação por operação lógica.

## Abuso e disponibilidade

- [ ] Aplicar CSRF, honeypot e tempo mínimo de preenchimento no site.
- [ ] Aplicar rate limit por rede, contato, chave e global.
- [ ] Retornar `429` com `Retry-After`.
- [ ] Implementar timeout, backoff exponencial e jitter.
- [ ] Implementar circuit breaker.
- [ ] Confirmar que falha do Telegram não perde nem duplica lead.
- [ ] Tratar qualquer resposta não `2xx` do Telegram como falha.

## LGPD e observabilidade

- [ ] Coletar somente dados necessários à finalidade declarada.
- [ ] Registrar versão do consentimento.
- [ ] Não registrar payload, telefone, e-mail, assinatura ou segredo.
- [ ] Mascarar PII quando visualização operacional for indispensável.
- [ ] Definir retenção e descarte inclusive para backups.
- [ ] Documentar processo de correção, acesso e exclusão do titular.
- [ ] Registrar métricas somente com identificadores opacos.

## Testes isolados

- [ ] Usar somente fixtures fictícias e `example.invalid`.
- [ ] Impedir resolução/chamada de endpoints de produção durante testes.
- [ ] Cobrir HMAC válido/inválido, replay, expiração e corpo alterado.
- [ ] Cobrir concorrência e idempotência.
- [ ] Cobrir lead novo, recorrente e identidade conflitante.
- [ ] Simular Telegram `2xx`, `4xx`, `429`, `5xx`, timeout e corpo inválido.
- [ ] Verificar ausência de PII e segredos em logs, bundle e Git.
- [ ] Ensaiar feature flag, rollback e reconciliação.
- [ ] Executar regressão dos fluxos existentes somente em ambiente autorizado.

## Gate para deploy futuro

- [ ] Todas as pendências bloqueantes da especificação resolvidas.
- [ ] Credenciais expostas rotacionadas e antigas invalidadas.
- [ ] Backup e restauração operacional aprovados.
- [ ] Testes automatizados isolados aprovados.
- [ ] Revisão de segurança e LGPD aprovada.
- [ ] Plano de implantação e rollback ensaiado.
- [ ] Autorização expressa para migrations, secrets, função e deploy.

Nenhum item desmarcado deve ser considerado implicitamente aprovado.
