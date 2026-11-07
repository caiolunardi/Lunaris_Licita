-- R7 E4: ledger duravel para tentativa externa/retomada SUPERVISIONADA.
-- D1 LOCAL somente; nenhum DROP, expurgo, conexao remota nem ALTER legado.
CREATE TABLE r7_e4_tentativas_copia (
 id TEXT NOT NULL PRIMARY KEY,
 empresa_id TEXT NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
 documento_id TEXT NOT NULL,
 versao_id TEXT NOT NULL,
 ator_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
 estado TEXT NOT NULL CHECK(estado IN ('RESERVADA','INCERTA','VERIFICADA')),
 motivo TEXT,
 destino_id TEXT,
 criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 confirmado_em TEXT,
 UNIQUE(empresa_id,versao_id),
 FOREIGN KEY(documento_id,empresa_id) REFERENCES documentos(id,empresa_id) ON DELETE RESTRICT,
 FOREIGN KEY(versao_id,documento_id,empresa_id) REFERENCES documento_versoes(id,documento_id,empresa_id) ON DELETE RESTRICT,
 CHECK(estado<>'VERIFICADA' OR (destino_id IS NOT NULL AND confirmado_em IS NOT NULL))
) STRICT;
CREATE INDEX idx_r7_e4_por_estado ON r7_e4_tentativas_copia(empresa_id,estado,criado_em);
CREATE TRIGGER trg_r7_e4_sem_delete BEFORE DELETE ON r7_e4_tentativas_copia
BEGIN SELECT RAISE(ABORT,'e4_attempt_immutable'); END;
CREATE TRIGGER trg_r7_e4_sem_alterar_verificado BEFORE UPDATE ON r7_e4_tentativas_copia
WHEN OLD.estado='VERIFICADA' OR
  OLD.empresa_id<>NEW.empresa_id OR OLD.documento_id<>NEW.documento_id OR
  OLD.versao_id<>NEW.versao_id OR OLD.ator_id<>NEW.ator_id
BEGIN SELECT RAISE(ABORT,'e4_verified_or_owner_immutable'); END;
