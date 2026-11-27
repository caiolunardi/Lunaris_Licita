-- R160 / M019 — cache compartilhado de respostas PÚBLICAS do PNCP (núcleo de busca).
-- Somente dado público oficial: sem empresa, usuário, preferência, estratégia comercial,
-- preço ofertado, credencial ou histórico privado de pesquisa. Sem chave estrangeira.
-- Chave determinística = SHA-256(URL oficial canônica + versão do normalizador).
-- Limites: valor <= 1 000 000 bytes por linha (respostas maiores não são guardadas);
-- expiração obrigatória; limpeza oportunista limitada pelo próprio serviço.
-- Previsão do plano R160–R166 (M019); NÃO aplicada em produção sem preflight e autorização.
CREATE TABLE pncp_cache (
  chave TEXT NOT NULL PRIMARY KEY CHECK (length(chave)=64 AND chave NOT GLOB '*[^0-9a-f]*'),
  endpoint TEXT NOT NULL CHECK (length(endpoint) BETWEEN 1 AND 80),
  url TEXT NOT NULL CHECK (url GLOB 'https://pncp.gov.br/*' AND length(url)<=2048),
  versao_normalizador TEXT NOT NULL CHECK (length(versao_normalizador) BETWEEN 1 AND 60),
  conteudo_json TEXT NOT NULL CHECK (length(CAST(conteudo_json AS BLOB))<=1000000),
  bytes INTEGER NOT NULL CHECK (bytes BETWEEN 0 AND 1000000),
  criado_em TEXT NOT NULL,
  expira_em TEXT NOT NULL,
  CHECK (expira_em > criado_em)
) STRICT;
CREATE INDEX idx_pncp_cache_expira ON pncp_cache(expira_em);
