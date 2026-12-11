-- R163B candidate, LOCAL ONLY; reconcile actual production ledger before numbering.
CREATE TABLE extensao_autorizacoes (
 id TEXT PRIMARY KEY NOT NULL,
 code_hash TEXT NOT NULL UNIQUE CHECK(length(code_hash)=64 AND code_hash NOT GLOB '*[^0-9a-f]*'),
 usuario_id TEXT NOT NULL, empresa_id TEXT NOT NULL,
 membership_version INTEGER NOT NULL,
 papel TEXT NOT NULL CHECK(papel IN ('ADMIN','OPERADOR','CONSULTA')),
 scopes_json TEXT NOT NULL CHECK(json_valid(scopes_json)),
 consent_hash TEXT NOT NULL UNIQUE,
 redirect_uri TEXT NOT NULL, challenge TEXT NOT NULL CHECK(length(challenge)=43),
 session_hash TEXT NOT NULL CHECK(length(session_hash)=64 AND session_hash NOT GLOB '*[^0-9a-f]*'),
 emitido INTEGER NOT NULL, session_expira INTEGER NOT NULL CHECK(session_expira>emitido),
 expira INTEGER NOT NULL CHECK(expira>emitido AND expira<=emitido+90 AND expira<=session_expira),
 consumo_id TEXT UNIQUE, consumido INTEGER,
 CHECK((consumo_id IS NULL AND consumido IS NULL) OR
 (consumo_id IS NOT NULL AND consumido>=emitido AND consumido<expira)),
 FOREIGN KEY(usuario_id,empresa_id) REFERENCES usuarios_empresas(usuario_id,empresa_id) ON DELETE RESTRICT
) STRICT;
CREATE TABLE extensao_credenciais (
 id TEXT PRIMARY KEY NOT NULL,
 token_hash TEXT NOT NULL UNIQUE CHECK(length(token_hash)=64 AND token_hash NOT GLOB '*[^0-9a-f]*'),
 autorizacao_id TEXT NOT NULL UNIQUE REFERENCES extensao_autorizacoes(id) ON DELETE RESTRICT,
 emitido INTEGER NOT NULL, expira INTEGER NOT NULL CHECK(expira>emitido AND expira<=emitido+3600),
 revogado INTEGER CHECK(revogado IS NULL OR revogado>=emitido)
) STRICT;
CREATE INDEX idx_ext_auth_member ON extensao_autorizacoes(usuario_id,empresa_id);
CREATE TRIGGER trg_ext_auth_update BEFORE UPDATE ON extensao_autorizacoes
WHEN OLD.consumo_id IS NOT NULL OR NEW.consumo_id IS NULL OR
 NEW.id IS NOT OLD.id OR NEW.code_hash IS NOT OLD.code_hash OR
 NEW.usuario_id IS NOT OLD.usuario_id OR NEW.empresa_id IS NOT OLD.empresa_id OR
 NEW.membership_version IS NOT OLD.membership_version OR NEW.papel IS NOT OLD.papel OR
 NEW.scopes_json IS NOT OLD.scopes_json OR NEW.consent_hash IS NOT OLD.consent_hash OR
 NEW.redirect_uri IS NOT OLD.redirect_uri OR NEW.challenge IS NOT OLD.challenge OR
 NEW.session_hash IS NOT OLD.session_hash OR NEW.session_expira IS NOT OLD.session_expira OR NEW.emitido IS NOT OLD.emitido OR NEW.expira IS NOT OLD.expira
BEGIN SELECT RAISE(ABORT,'extension_authorization_immutable'); END;
CREATE TRIGGER trg_ext_credential_insert BEFORE INSERT ON extensao_credenciais
WHEN NOT EXISTS(SELECT 1 FROM extensao_autorizacoes a WHERE a.id=NEW.autorizacao_id
 AND a.consumo_id=NEW.id AND a.consumido=NEW.emitido AND NEW.expira<=a.session_expira AND NEW.expira>unixepoch() AND NEW.revogado IS NULL)
BEGIN SELECT RAISE(ABORT,'extension_consumption_required'); END;
CREATE TRIGGER trg_ext_credential_update BEFORE UPDATE ON extensao_credenciais
WHEN OLD.revogado IS NOT NULL OR NEW.revogado IS NULL OR NEW.id IS NOT OLD.id OR
 NEW.token_hash IS NOT OLD.token_hash OR NEW.autorizacao_id IS NOT OLD.autorizacao_id OR
 NEW.emitido IS NOT OLD.emitido OR NEW.expira IS NOT OLD.expira
BEGIN SELECT RAISE(ABORT,'extension_credential_immutable'); END;

-- Local candidate only: durable counters, no IP, raw tokens or request bodies.
CREATE TABLE extensao_limites (
 chave TEXT PRIMARY KEY NOT NULL,
 janela INTEGER NOT NULL,
 total INTEGER NOT NULL CHECK(total>0)
) STRICT;
CREATE TABLE extensao_eventos (
 id INTEGER PRIMARY KEY,
 autorizacao_id TEXT NOT NULL REFERENCES extensao_autorizacoes(id),
 credential_id TEXT REFERENCES extensao_credenciais(id),
 acao TEXT NOT NULL CHECK(acao IN ('AUTORIZADA','EMITIDA','REVOGADA')),
 instante INTEGER NOT NULL
) STRICT;
CREATE TRIGGER trg_ext_audit_authorize AFTER INSERT ON extensao_autorizacoes
BEGIN INSERT INTO extensao_eventos(autorizacao_id,acao,instante) VALUES(NEW.id,'AUTORIZADA',NEW.emitido); END;
CREATE TRIGGER trg_ext_audit_issue AFTER INSERT ON extensao_credenciais
BEGIN INSERT INTO extensao_eventos(autorizacao_id,credential_id,acao,instante) VALUES(NEW.autorizacao_id,NEW.id,'EMITIDA',NEW.emitido); END;
CREATE TRIGGER trg_ext_audit_revoke AFTER UPDATE OF revogado ON extensao_credenciais
BEGIN INSERT INTO extensao_eventos(autorizacao_id,credential_id,acao,instante) VALUES(NEW.autorizacao_id,NEW.id,'REVOGADA',NEW.revogado); END;
CREATE TRIGGER trg_ext_audit_immutable_update BEFORE UPDATE ON extensao_eventos
BEGIN SELECT RAISE(ABORT,'extension_audit_immutable'); END;
CREATE TRIGGER trg_ext_audit_immutable_delete BEFORE DELETE ON extensao_eventos
BEGIN SELECT RAISE(ABORT,'extension_audit_immutable'); END;
