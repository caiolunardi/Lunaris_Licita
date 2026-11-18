-- M017/F11B: importacao retomavel, 16 INSERTs por passo, tenant bloqueado ate liberacao.
-- Somente aditiva: NUNCA aplica ou habilita a importacao no deploy.
-- PR em laboratorio. Aplicar apos M016 e backup/restauracao em homologacao.
CREATE TABLE f11_migracao_jobs (
 id TEXT NOT NULL PRIMARY KEY,
 empresa_id TEXT NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT UNIQUE,
 fingerprint TEXT NOT NULL CHECK(length(fingerprint)=64 AND fingerprint NOT GLOB '*[^0-9a-f]*'),
 estado TEXT NOT NULL DEFAULT 'EM_ANDAMENTO' CHECK(estado IN ('EM_ANDAMENTO','CONFERENCIA','LIBERADO')),
 cursor INTEGER NOT NULL DEFAULT 0 CHECK(cursor >= 0),
 total_statements INTEGER NOT NULL CHECK(total_statements > 0 AND total_statements <= 4000),
 total_registros INTEGER NOT NULL CHECK(total_registros > 0 AND total_registros <= 750),
 resumo_json TEXT NOT NULL CHECK(json_valid(resumo_json)),
 versao_plano TEXT NOT NULL CHECK(versao_plano='f11-legacy-v2-tenant-ids'),
 iniciado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 atualizado_em TEXT,
 CHECK(cursor <= total_statements),
 UNIQUE(id,empresa_id)
) STRICT;
CREATE UNIQUE INDEX idx_f11_jobs_tenant ON f11_migracao_jobs(empresa_id);

CREATE TABLE f11_migracao_passos (
 id TEXT NOT NULL PRIMARY KEY,
 empresa_id TEXT NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
 job_id TEXT NOT NULL,
 numero INTEGER NOT NULL CHECK(numero >= 0),
 inicio INTEGER NOT NULL CHECK(inicio >= 0),
 fim INTEGER NOT NULL CHECK(fim > inicio),
 criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 FOREIGN KEY(job_id,empresa_id) REFERENCES f11_migracao_jobs(id,empresa_id) ON DELETE RESTRICT,
 UNIQUE(job_id,numero),
 UNIQUE(job_id,inicio)
) STRICT;

-- Empresa bloqueada continua bloqueada se a flag for retirada ou Worker revertido.
-- A liberacao so pode acontecer DEPOIS de marcar o job como LIBERADO.
CREATE TRIGGER f11_empresa_reativacao_guard
BEFORE UPDATE OF ativo ON empresas
WHEN OLD.ativo=0 AND NEW.ativo=1 AND EXISTS (
 SELECT 1 FROM f11_migracao_jobs
 WHERE empresa_id=NEW.id AND estado<>'LIBERADO'
)
BEGIN
 SELECT RAISE(ABORT,'f11_company_not_reconciled');
END;

-- Sem o checkpoint esperado, o D1 aborta o batch inteiro, nao executa INSERTs de dominio.
CREATE TRIGGER f11_passo_cursor_guard
BEFORE INSERT ON f11_migracao_passos
WHEN NOT EXISTS (
 SELECT 1 FROM f11_migracao_jobs
 WHERE id=NEW.job_id AND empresa_id=NEW.empresa_id AND estado='EM_ANDAMENTO'
 AND cursor=NEW.inicio AND total_statements >= NEW.fim
)
BEGIN
 SELECT RAISE(ABORT,'f11_checkpoint_conflict');
END;
CREATE INDEX idx_f11_passos_tenant ON f11_migracao_passos(empresa_id,job_id,numero);
