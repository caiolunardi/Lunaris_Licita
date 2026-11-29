-- R161 / M020 — sessões estáveis do radar de licitações (por usuário e empresa).
-- Guarda os parâmetros, os resultados já apresentados (até 50) e a continuidade mínima da
-- descoberta (sem payload bruto da fonte), para que paginação e "buscar mais" não
-- reorganizem nem repitam resultados. Somente consulta: nenhuma licitação é cadastrada.
-- Expira em 2 horas; limites em bytes por coluna; concorrência por versão (CAS).
-- Não aplicada em produção sem preflight, backup e autorização.
CREATE TABLE busca_sessoes (
  id TEXT NOT NULL PRIMARY KEY CHECK (length(id) BETWEEN 16 AND 64),
  empresa_id TEXT NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
  usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  parametros_hash TEXT NOT NULL CHECK (length(parametros_hash)=64),
  parametros_json TEXT NOT NULL CHECK (length(CAST(parametros_json AS BLOB))<=8000),
  resultados_json TEXT NOT NULL CHECK (length(CAST(resultados_json AS BLOB))<=400000),
  estado_json TEXT NOT NULL CHECK (length(CAST(estado_json AS BLOB))<=300000),
  cobertura_json TEXT NOT NULL CHECK (length(CAST(cobertura_json AS BLOB))<=20000),
  total_resultados INTEGER NOT NULL CHECK (total_resultados BETWEEN 0 AND 50),
  expansoes INTEGER NOT NULL DEFAULT 0 CHECK (expansoes BETWEEN 0 AND 3),
  versao INTEGER NOT NULL DEFAULT 1 CHECK (versao >= 1),
  criado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL,
  expira_em TEXT NOT NULL,
  CHECK (expira_em > criado_em)
) STRICT;
CREATE INDEX idx_busca_sessoes_dono ON busca_sessoes(empresa_id, usuario_id, expira_em);
CREATE INDEX idx_busca_sessoes_expira ON busca_sessoes(expira_em);
