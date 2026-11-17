-- F8: conexão privada Google Drive POR EMPRESA. Não executar implicitamente em deploy.
-- Os tokens nunca são gravados em texto puro. A chave AES-GCM existe só em secret Worker.
CREATE TABLE f8_drive_conexoes (
  empresa_id TEXT NOT NULL PRIMARY KEY REFERENCES empresas(id) ON DELETE RESTRICT,
  refresh_ciphertext TEXT NOT NULL,
  refresh_iv TEXT NOT NULL,
  drive_user_permission_id TEXT NOT NULL CHECK(length(drive_user_permission_id) BETWEEN 5 AND 128),
  pasta_id TEXT,
  pasta_nome TEXT,
  versao INTEGER NOT NULL DEFAULT 1 CHECK(versao>=1),
  configurado_por TEXT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  atualizado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK((pasta_id IS NULL AND pasta_nome IS NULL) OR
        (pasta_id IS NOT NULL AND pasta_nome IS NOT NULL)),
  CHECK(length(refresh_ciphertext)>24 AND length(refresh_iv)>8)
) STRICT;
CREATE TABLE f8_drive_oauth_pending (
  state_sha256 TEXT NOT NULL PRIMARY KEY CHECK(length(state_sha256)=64),
  empresa_id TEXT NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
  ator_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  pkce_ciphertext TEXT NOT NULL,
  pkce_iv TEXT NOT NULL,
  expira_em INTEGER NOT NULL,
  consumido_em TEXT,
  criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;
CREATE INDEX idx_f8_drive_pending_empresa ON f8_drive_oauth_pending(empresa_id,ator_id,expira_em);
CREATE TRIGGER trg_f8_drive_conexao_sem_delete BEFORE DELETE ON f8_drive_conexoes
BEGIN SELECT RAISE(ABORT,'drive_connection_delete_requires_governance'); END;
CREATE TRIGGER trg_f8_drive_conexao_empresa_imutavel BEFORE UPDATE ON f8_drive_conexoes
WHEN NEW.empresa_id<>OLD.empresa_id OR NEW.versao<>OLD.versao+1
BEGIN SELECT RAISE(ABORT,'drive_company_or_version_invalid'); END;
-- Estados OAuth não são registros financeiros: expurgar somente após expiração + 24 h.
-- Sem essa regra, tentativas OAuth abandonadas cresceriam indefinidamente no D1.
CREATE TRIGGER trg_f8_drive_oauth_sem_delete BEFORE DELETE ON f8_drive_oauth_pending
WHEN OLD.expira_em >= CAST(strftime('%s','now') AS INTEGER)-86400
BEGIN SELECT RAISE(ABORT,'drive_oauth_state_not_yet_expired'); END;
CREATE TRIGGER trg_f8_drive_oauth_consumo_unico BEFORE UPDATE ON f8_drive_oauth_pending
WHEN OLD.consumido_em IS NOT NULL OR NEW.empresa_id<>OLD.empresa_id OR
 NEW.ator_id<>OLD.ator_id OR NEW.state_sha256<>OLD.state_sha256 OR
 NEW.pkce_ciphertext<>OLD.pkce_ciphertext OR NEW.pkce_iv<>OLD.pkce_iv OR
 NEW.expira_em<>OLD.expira_em OR NEW.consumido_em IS NULL
BEGIN SELECT RAISE(ABORT,'drive_oauth_replay_or_mutation'); END;
