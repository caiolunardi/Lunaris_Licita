-- Candidate only: apply AFTER M001–M022 and the R163 fixture to disposable databases.
CREATE TABLE pncp_document_folders (
 empresa_id TEXT NOT NULL,
 licitacao_id TEXT NOT NULL,
 root_id TEXT NOT NULL,
 account_id TEXT NOT NULL,
 connection_version INTEGER NOT NULL,
 folder_id TEXT NOT NULL UNIQUE CHECK(length(folder_id) BETWEEN 5 AND 200 AND folder_id NOT GLOB '*[^A-Za-z0-9_-]*'),
 estado TEXT NOT NULL CHECK(estado IN ('RESERVADA','VERIFICADA')),
 PRIMARY KEY(empresa_id,licitacao_id,root_id,account_id),
 FOREIGN KEY(licitacao_id,empresa_id) REFERENCES licitacoes(id,empresa_id)
) STRICT;
CREATE TRIGGER trg_pncp_folder_no_delete BEFORE DELETE ON pncp_document_folders
BEGIN SELECT RAISE(ABORT,'PNCP destination immutable'); END;
CREATE TRIGGER trg_pncp_folder_update BEFORE UPDATE ON pncp_document_folders
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.licitacao_id IS NOT OLD.licitacao_id OR NEW.root_id IS NOT OLD.root_id OR NEW.account_id IS NOT OLD.account_id OR NEW.folder_id IS NOT OLD.folder_id OR NEW.connection_version<OLD.connection_version OR NEW.estado<>'VERIFICADA'
BEGIN SELECT RAISE(ABORT,'PNCP destination immutable'); END;
CREATE TABLE pncp_document_identities (
 empresa_id TEXT NOT NULL,
 identidade TEXT NOT NULL,
 sequencial INTEGER NOT NULL CHECK(sequencial>0),
 licitacao_id TEXT NOT NULL,
 documento_id TEXT NOT NULL UNIQUE,
 PRIMARY KEY(empresa_id,identidade,sequencial),
 FOREIGN KEY(licitacao_id,empresa_id) REFERENCES licitacoes(id,empresa_id),
 FOREIGN KEY(documento_id,empresa_id) REFERENCES documentos(id,empresa_id)
) STRICT;
CREATE TABLE pncp_document_jobs (
 id TEXT PRIMARY KEY,
 empresa_id TEXT NOT NULL,
 identidade TEXT NOT NULL,
 sequencial INTEGER NOT NULL CHECK(sequencial>0),
 licitacao_id TEXT NOT NULL,
 sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
 documento_id TEXT NOT NULL,
 versao_id TEXT NOT NULL UNIQUE,
 ator_id TEXT NOT NULL REFERENCES usuarios(id),
 credencial_id TEXT NOT NULL REFERENCES extensao_credenciais(id),
 recovery_credential_id TEXT REFERENCES extensao_credenciais(id),
 root_id TEXT NOT NULL,
 account_id TEXT NOT NULL,
 connection_version INTEGER NOT NULL,
 expected_doc_version INTEGER,
 previous_version_id TEXT,
 drive_file_id TEXT NOT NULL UNIQUE CHECK(length(drive_file_id) BETWEEN 5 AND 200 AND drive_file_id NOT GLOB '*[^A-Za-z0-9_-]*'),
 source_size INTEGER NOT NULL CHECK(source_size BETWEEN 5 AND 8388608),
 source_name TEXT NOT NULL CHECK(length(source_name) BETWEEN 1 AND 255),
 referencia_raw TEXT NOT NULL,
 referencia_canonica TEXT NOT NULL,
 estado TEXT NOT NULL CHECK(estado IN ('PREPARACAO','INCERTA','VERIFICADA','CANCELADA_SEM_ENVIO','ABANDONADA_ADMIN')),
 CHECK((expected_doc_version IS NULL)=(previous_version_id IS NULL)),
 FOREIGN KEY(licitacao_id,empresa_id) REFERENCES licitacoes(id,empresa_id)
) STRICT;
CREATE UNIQUE INDEX uq_pncp_job_uncertain ON pncp_document_jobs(empresa_id,identidade,sequencial) WHERE estado IN ('PREPARACAO','INCERTA');
CREATE INDEX idx_pncp_job_hash_history ON pncp_document_jobs(empresa_id,identidade,sequencial,sha256);
CREATE TRIGGER trg_pncp_identity_no_update BEFORE UPDATE ON pncp_document_identities
BEGIN SELECT RAISE(ABORT,'PNCP identity immutable'); END;
CREATE TRIGGER trg_pncp_identity_no_delete BEFORE DELETE ON pncp_document_identities
BEGIN SELECT RAISE(ABORT,'PNCP identity immutable'); END;
CREATE TRIGGER trg_pncp_job_no_delete BEFORE DELETE ON pncp_document_jobs
BEGIN SELECT RAISE(ABORT,'PNCP journal immutable'); END;
CREATE TRIGGER trg_pncp_job_insert BEFORE INSERT ON pncp_document_jobs
WHEN NEW.estado<>'PREPARACAO' OR NEW.recovery_credential_id IS NOT NULL
BEGIN SELECT RAISE(ABORT,'PNCP job must be prepared'); END;
CREATE TRIGGER trg_pncp_job_finalize BEFORE UPDATE ON pncp_document_jobs
WHEN NOT (NEW.id IS OLD.id AND NEW.empresa_id IS OLD.empresa_id AND NEW.identidade IS OLD.identidade
 AND NEW.sequencial IS OLD.sequencial AND NEW.licitacao_id IS OLD.licitacao_id
 AND NEW.drive_file_id IS OLD.drive_file_id AND NEW.source_size IS OLD.source_size AND NEW.source_name IS OLD.source_name AND NEW.sha256 IS OLD.sha256 AND NEW.documento_id IS OLD.documento_id
 AND NEW.versao_id IS OLD.versao_id AND NEW.ator_id IS OLD.ator_id AND NEW.credencial_id IS OLD.credencial_id
 AND OLD.recovery_credential_id IS NULL
 AND NEW.root_id IS OLD.root_id AND NEW.account_id IS OLD.account_id AND NEW.connection_version IS OLD.connection_version
 AND NEW.expected_doc_version IS OLD.expected_doc_version AND NEW.previous_version_id IS OLD.previous_version_id
 AND NEW.referencia_raw IS OLD.referencia_raw AND NEW.referencia_canonica IS OLD.referencia_canonica
 AND ((OLD.estado='PREPARACAO' AND NEW.estado IN ('INCERTA','CANCELADA_SEM_ENVIO') AND NEW.recovery_credential_id IS NULL)
 OR (OLD.estado IN ('PREPARACAO','INCERTA') AND NEW.estado='ABANDONADA_ADMIN' AND NEW.recovery_credential_id IS NOT NULL)
 OR (OLD.estado='INCERTA' AND NEW.estado='VERIFICADA'
 AND (SELECT COUNT(DISTINCT r.licitacao_id) FROM licitacao_referencias_externas r WHERE r.empresa_id=OLD.empresa_id AND r.provedor='PNCP' AND r.referencia_externa IN (OLD.identidade,OLD.referencia_raw,OLD.referencia_canonica) AND r.licitacao_id IS NOT NULL)=1
 AND EXISTS (SELECT 1 FROM licitacao_referencias_externas r WHERE r.empresa_id=OLD.empresa_id AND r.provedor='PNCP' AND r.referencia_externa IN (OLD.identidade,OLD.referencia_raw,OLD.referencia_canonica) AND r.licitacao_id=OLD.licitacao_id)
 AND EXISTS (SELECT 1 FROM pncp_document_folders f JOIN f8_drive_conexoes c ON c.empresa_id=f.empresa_id WHERE f.empresa_id=OLD.empresa_id AND f.licitacao_id=OLD.licitacao_id AND f.estado='VERIFICADA' AND f.root_id=OLD.root_id AND f.account_id=OLD.account_id AND (f.connection_version=OLD.connection_version OR (NEW.recovery_credential_id IS NOT NULL AND f.connection_version>=OLD.connection_version)) AND (c.pasta_id=OLD.root_id OR NEW.recovery_credential_id IS NOT NULL) AND c.drive_user_permission_id=OLD.account_id AND c.versao=f.connection_version)
 AND EXISTS (SELECT 1 FROM extensao_credenciais c JOIN extensao_autorizacoes a ON a.id=c.autorizacao_id
 JOIN usuarios u ON u.id=a.usuario_id AND u.ativo=1
 JOIN empresas e ON e.id=a.empresa_id AND e.ativo=1
 JOIN usuarios_empresas m ON m.usuario_id=u.id AND m.empresa_id=e.id AND m.ativo=1 AND m.versao=a.membership_version AND m.papel=a.papel
 WHERE c.id=coalesce(NEW.recovery_credential_id,OLD.credencial_id) AND (a.usuario_id=OLD.ator_id OR (NEW.recovery_credential_id IS NOT NULL AND a.papel='ADMIN')) AND a.empresa_id=OLD.empresa_id
 AND c.revogado IS NULL AND c.emitido<=unixepoch() AND c.expira>unixepoch() AND a.session_expira>unixepoch() AND a.papel IN ('ADMIN','OPERADOR')
 AND EXISTS (SELECT 1 FROM json_each(a.scopes_json) WHERE value='pncp:import')
 AND NOT EXISTS (SELECT 1 FROM r7_sessoes_revogadas s WHERE s.token_sha256=a.session_hash))
 AND NOT EXISTS (SELECT 1 FROM r7_acl_bloqueios b WHERE b.empresa_id=OLD.empresa_id AND b.usuario_id=(SELECT a.usuario_id FROM extensao_credenciais c JOIN extensao_autorizacoes a ON a.id=c.autorizacao_id WHERE c.id=coalesce(NEW.recovery_credential_id,OLD.credencial_id))
 AND b.acao IN ('READ','WRITE','ALL') AND ((b.tipo_entidade='LICITACAO' AND b.entidade_id=OLD.licitacao_id)
 OR (b.tipo_entidade='DOCUMENTO' AND b.entidade_id=OLD.documento_id)
 OR (b.tipo_entidade='DOCUMENTO_VERSAO' AND b.entidade_id IN (OLD.versao_id,OLD.previous_version_id))))
 AND EXISTS (SELECT 1 FROM pncp_document_identities i JOIN documentos d ON d.id=i.documento_id AND d.empresa_id=i.empresa_id
 JOIN documento_versoes v ON v.id=OLD.versao_id AND v.documento_id=d.id AND v.empresa_id=d.empresa_id
 JOIN documento_vinculos k ON k.documento_id=d.id AND k.empresa_id=d.empresa_id AND k.ativo=1 AND k.papel='ANEXO_PNCP' AND k.licitacao_id=OLD.licitacao_id
 JOIN documento_localizacoes l ON l.versao_id=v.id AND l.empresa_id=v.empresa_id
 WHERE i.empresa_id=OLD.empresa_id AND i.identidade=OLD.identidade AND i.sequencial=OLD.sequencial AND i.licitacao_id=OLD.licitacao_id
 AND d.id=OLD.documento_id AND d.versao_corrente_id=v.id AND v.estado_integridade='VERIFICADO' AND v.sha256=OLD.sha256 AND v.tamanho_bytes=OLD.source_size AND v.nome_original=OLD.source_name
 AND l.provedor='DRIVE' AND l.drive_file_id=OLD.drive_file_id AND l.status='VERIFICADO' AND l.hash_verificado=v.sha256 AND l.tamanho_verificado=v.tamanho_bytes))))
BEGIN SELECT RAISE(ABORT,'PNCP commit guard'); END;

-- Explicit administrative disposition never asserts absence of an external
-- object. Immutable reserved IDs and original actor remain in the journal.
CREATE TRIGGER trg_pncp_job_admin_disposition BEFORE UPDATE ON pncp_document_jobs
WHEN NEW.estado='ABANDONADA_ADMIN' AND NOT (
 (SELECT COUNT(DISTINCT r.licitacao_id) FROM licitacao_referencias_externas r WHERE r.empresa_id=OLD.empresa_id AND r.provedor='PNCP' AND r.referencia_externa IN (OLD.identidade,OLD.referencia_raw,OLD.referencia_canonica) AND r.licitacao_id IS NOT NULL)=1
 AND EXISTS(SELECT 1 FROM licitacao_referencias_externas r WHERE r.empresa_id=OLD.empresa_id AND r.provedor='PNCP' AND r.referencia_externa IN (OLD.identidade,OLD.referencia_raw,OLD.referencia_canonica) AND r.licitacao_id=OLD.licitacao_id)
 AND EXISTS(SELECT 1 FROM extensao_credenciais c JOIN extensao_autorizacoes a ON a.id=c.autorizacao_id
 JOIN usuarios u ON u.id=a.usuario_id AND u.ativo=1
 JOIN empresas e ON e.id=a.empresa_id AND e.ativo=1
 JOIN usuarios_empresas m ON m.usuario_id=u.id AND m.empresa_id=e.id AND m.ativo=1 AND m.versao=a.membership_version AND m.papel='ADMIN'
 WHERE c.id=NEW.recovery_credential_id AND a.empresa_id=OLD.empresa_id AND a.papel='ADMIN'
 AND c.revogado IS NULL AND c.emitido<=unixepoch() AND c.expira>unixepoch() AND a.session_expira>unixepoch()
 AND EXISTS(SELECT 1 FROM json_each(a.scopes_json) WHERE value='pncp:import')
 AND NOT EXISTS(SELECT 1 FROM r7_sessoes_revogadas s WHERE s.token_sha256=a.session_hash)
 AND NOT EXISTS(SELECT 1 FROM r7_acl_bloqueios b WHERE b.empresa_id=OLD.empresa_id AND b.usuario_id=a.usuario_id AND b.acao IN ('READ','WRITE','ALL') AND ((b.tipo_entidade='LICITACAO' AND b.entidade_id=OLD.licitacao_id) OR (b.tipo_entidade='DOCUMENTO' AND b.entidade_id=OLD.documento_id) OR (b.tipo_entidade='DOCUMENTO_VERSAO' AND b.entidade_id IN (OLD.versao_id,OLD.previous_version_id))))))
BEGIN SELECT RAISE(ABORT,'PNCP admin disposition denied'); END;
CREATE TRIGGER trg_pncp_folder_id_collision BEFORE INSERT ON pncp_document_folders
WHEN EXISTS(SELECT 1 FROM pncp_document_jobs WHERE drive_file_id=NEW.folder_id)
BEGIN SELECT RAISE(ABORT,'PNCP Drive id already reserved'); END;
CREATE TRIGGER trg_pncp_job_id_collision BEFORE INSERT ON pncp_document_jobs
WHEN EXISTS(SELECT 1 FROM pncp_document_folders WHERE folder_id=NEW.drive_file_id)
BEGIN SELECT RAISE(ABORT,'PNCP Drive id already reserved'); END;

-- F08. Admission only. A stale ticket cannot delete its successor.
CREATE TABLE pncp_document_slots (
 usuario_id TEXT PRIMARY KEY NOT NULL REFERENCES usuarios(id),
 ticket TEXT NOT NULL CHECK(length(ticket)=36),
 expira INTEGER NOT NULL CHECK(expira>0)
) STRICT;
