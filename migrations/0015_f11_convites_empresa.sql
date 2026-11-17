-- F11: convite por empresa. Um email no convite NAO cria usuario sem JWT Cloudflare
-- Access valido com claim de email identica. Tokens armazenados somente por hash.
-- Migration aditiva: aplicar apenas com backup, sem migration implicita no deploy.
CREATE TABLE convites_empresa (
 token_sha256 TEXT NOT NULL PRIMARY KEY CHECK(length(token_sha256)=64 AND token_sha256 NOT GLOB '*[^0-9a-f]*'),
 empresa_id TEXT NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
 email_normalizado TEXT NOT NULL CHECK(length(email_normalizado) BETWEEN 6 AND 254),
 papel TEXT NOT NULL CHECK(papel IN ('ADMIN','OPERADOR','CONSULTA')),
 criado_por TEXT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
 expira_epoch INTEGER NOT NULL CHECK(expira_epoch>0),
 usado_em TEXT,
 aceito_por TEXT REFERENCES usuarios(id) ON DELETE RESTRICT,
 criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 CHECK((usado_em IS NULL AND aceito_por IS NULL) OR
       (usado_em IS NOT NULL AND aceito_por IS NOT NULL))
) STRICT;
CREATE INDEX idx_convites_empresa_pendentes
 ON convites_empresa(empresa_id,email_normalizado,expira_epoch);
CREATE TRIGGER trg_convite_sem_delete BEFORE DELETE ON convites_empresa
BEGIN SELECT RAISE(ABORT,'invite_delete_forbidden'); END;
CREATE TRIGGER trg_convite_somente_consumo BEFORE UPDATE ON convites_empresa
WHEN OLD.usado_em IS NOT NULL
 OR NEW.token_sha256<>OLD.token_sha256
 OR NEW.empresa_id<>OLD.empresa_id
 OR NEW.email_normalizado<>OLD.email_normalizado
 OR NEW.papel<>OLD.papel
 OR NEW.criado_por<>OLD.criado_por
 OR NEW.expira_epoch<>OLD.expira_epoch
 OR NEW.criado_em<>OLD.criado_em
 OR NEW.usado_em IS NULL OR NEW.aceito_por IS NULL
BEGIN SELECT RAISE(ABORT,'invite_immutable_or_replayed'); END;
