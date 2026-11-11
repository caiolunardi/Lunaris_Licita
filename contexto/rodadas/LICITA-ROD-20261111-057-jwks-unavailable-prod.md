# LICITA-ROD-20261111-057 — Access configurado, falha ao obter chaves públicas JWKS

- Data: 2026-11-11
- Estado: EM_EXECUCAO — diagnóstico de obtenção das chaves, sem alteração de código/Cloudflare/D1 pelo agente.

## Evidência
Captura do responsável em URL exata, sem query: `https://licita.lunaris.dev.br/api/v1/setup/identity`, com resposta `{"error":"access_keys_unavailable"}`.

A rodada 056 já havia comprovado `/health` com `databaseSchema:"installed"`, `accessConfiguration:"present"`, `firstAdministrator:"missing"`, `ready:false`. Portanto Team Domain e AUD passam na validação local, e houve avanço em relação ao erro anterior `access_not_configured`.

## Causa delimitada pelo código
Em `web/src/r7/security.mjs`, `authenticateAccess` primeiro chama `validConfiguration(env)`, depois verifica presença do header `Cf-Access-Jwt-Assertion` (sem header retornaria `access_token_required` / 401), e em seguida `getRemoteKeys` faz `fetch(issuer + "/cdn-cgi/access/certs")`. Em erro de rede/egress ou resposta HTTP não OK, chama `fallbackHmlKeys`; como o pin é proibido em PROD, retorna `access_keys_unavailable` / 503.

**Conclusão sustentada:** existe token de Access na requisição, mas não foi possível obter o JWKS público na busca remota (erro no fetch ou HTTP não 2xx). **Ainda não é prova de assinatura/issuer/audience inválidos**, pois a verificação criptográfica não foi alcançada. Não ativar pin temporário HML em PROD, não desabilitar JWT, não copiar secrets ou tokens.

A documentação oficial Cloudflare (validating-json, atualizada 2026-11-02) estabelece endpoint público das chaves `https://<team>.cloudflareaccess.com/cdn-cgi/access/certs`, chave rotacionada aproximadamente a cada seis semanas; não fixar chaves duradouras em código.

## Próximo teste que discrimina causa, sem deploy
O usuário deve abrir no navegador a URL pública exata do endpoint de certs do Team Domain configurado: `https://morning-sound-8dad.cloudflareaccess.com/cdn-cgi/access/certs`, e informar **somente** se aparece JSON com `"keys"` ou uma página/status de erro; não colar JSON, JWT, IDs de usuário ou segredos. Não inferir do navegador que egress do Worker está liberado: se browser funcionar e Worker falhar, investigação será do `fetch` externo do runtime, possivelmente com logs de falha classificados de forma segura. Se browser também falhar, verificar configuração/saúde do endpoint Access e Team Domain antes de mexer no código.

Não repetir migrations (13/13, 49 tabelas D1 PROD), não criar primeiro ADMIN/empresa antes de assinatura JWT verificada, não alterar DNS nem HML e não implementar workaround que dispense validação RS256.

[Rodada 056](LICITA-ROD-20261111-056-health-access-presente.md) · [runbook](../../docs/operations/ATIVACAO_D1_PRODUCAO_V1.md).
