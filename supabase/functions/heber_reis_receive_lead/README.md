# heber_reis_receive_lead

Edge Function preparada para implantação controlada no CRM.

- Usa HMAC, timestamp, nonce persistente e idempotência já validados localmente.
- Conecta pelo pooler transacional usando exclusivamente `heber_reis_edge_writer`.
- A role de login executa somente `claim_nonce` e `receive_lead`, sem acesso direto às tabelas.
- Requer `CRM_WRITER_DATABASE_URL`, `CRM_INTEGRATION_KEY_ID`,
  `CRM_INTEGRATION_HMAC_SECRET` e `CRM_FINGERPRINT_PEPPER`.
- Deve ser implantada com `verify_jwt=false`; a autenticação é HMAC.

Não publicar esta pasta sem autorização expressa e revisão dos gates de segurança.
