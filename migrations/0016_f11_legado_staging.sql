-- M016/F11: registro completo e auditável dos 350 campos/21 abas da planilha.
-- ADITIVA, somente depois de migrações anteriores. NÃO executa importação no deploy.
-- Dados financeiros e pessoais: acesso restrito por empresa no Worker; nunca exportar no Git.
CREATE TABLE legado_linhas (
 id TEXT NOT NULL PRIMARY KEY,
 empresa_id TEXT NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
 lote_id TEXT NOT NULL,
 aba TEXT NOT NULL,
 id_origem TEXT NOT NULL,
 linha_planilha INTEGER NOT NULL CHECK(linha_planilha >= 2),
 sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
 dados_json TEXT NOT NULL CHECK(json_valid(dados_json)),
 estado TEXT NOT NULL CHECK(estado IN ('IMPORTADO','ARQUIVADO','PENDENTE')),
 id_destino TEXT,
 criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 FOREIGN KEY(lote_id,empresa_id) REFERENCES lotes_migracao(id,empresa_id) ON DELETE RESTRICT,
 UNIQUE(lote_id,aba,id_origem)
) STRICT;
CREATE INDEX idx_legado_linhas_empresa_aba ON legado_linhas(empresa_id,aba,estado);

CREATE TABLE legado_anexos_pendentes (
 id TEXT NOT NULL PRIMARY KEY,
 empresa_id TEXT NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
 lote_id TEXT NOT NULL,
 aba TEXT NOT NULL,
 id_origem TEXT NOT NULL,
 campo TEXT NOT NULL,
 localizador_original TEXT NOT NULL,
 estado TEXT NOT NULL DEFAULT 'PENDENTE' CHECK(estado IN ('PENDENTE','VERIFICADO','INACESSIVEL')),
 documento_versao_id TEXT,
 criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 FOREIGN KEY(lote_id,empresa_id) REFERENCES lotes_migracao(id,empresa_id) ON DELETE RESTRICT,
 FOREIGN KEY(documento_versao_id,empresa_id) REFERENCES documento_versoes(id,empresa_id) ON DELETE RESTRICT,
 UNIQUE(lote_id,aba,id_origem,campo)
) STRICT;
CREATE INDEX idx_legado_anexos_empresa_estado ON legado_anexos_pendentes(empresa_id,estado);

-- M016 preserva M015 financeira, ja aplicada. Nao executar importacao automaticamente.
