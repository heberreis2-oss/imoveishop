# Geolocalização administrativa

## Fluxo e segurança

- O administrador informa apenas CEP e número e aciona **Localizar** uma vez. O ViaCEP completa o endereço e a rota protegida `/api/admin/geocode` consulta o Geoapify sem janela de confirmação.
- A chave do Geoapify permanece exclusivamente no servidor em `GEOAPIFY_API_KEY`; respostas usam `private, no-store` e nunca retornam a chave.
- A rota exige sessão e vínculo administrativo ativo, valida corpo e tamanho, limita consultas persistentemente a 10 por minuto e 100 por dia e diferencia resultados exatos de aproximados.
- Resultados aproximados são avisados e podem ser corrigidos pelo marcador. Coordenadas são armazenadas no endereço privado e somente projetadas publicamente quando a exibição do endereço for autorizada.

## Serviços externos e atribuição

- A consulta envia CEP, número e endereço ao Geoapify. O formulário informa isso antes do uso e exibe `Powered by Geoapify` com link.
- Ao abrir o mapa, o navegador solicita os blocos da área visível a `tile.openstreetmap.org`. A interface informa esse envio e o Leaflet mantém a atribuição visível `© OpenStreetMap`.
- A atribuição do OpenStreetMap também aparece junto ao resultado de geocodificação, inclusive quando o mapa ainda está fechado.

## Limitações documentais

- O serviço público de tiles do OpenStreetMap é best-effort, sem SLA, e pode bloquear uso incompatível com sua política. Antes de tráfego relevante em produção, deve-se reavaliar volume, cache, identificação e eventual provedor de tiles.
- A atribuição do Geoapify é obrigatória no plano gratuito, e APIs ou planos futuros podem impor requisitos adicionais. Mudanças de plano ou contratação dependem de autorização do proprietário.
- As políticas e avisos de privacidade dos fornecedores podem mudar. A revisão jurídica/LGPD definitiva e a política pública de privacidade permanecem necessárias antes da coleta de dados de visitantes ou da publicação em produção.

Referências: [Geoapify Terms and Conditions](https://www.geoapify.com/terms-and-conditions/) e [OpenStreetMap Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/).
