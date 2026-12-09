-- R161C / M021: snapshots imutáveis de revisão/exclusão de cotações avulsas.
-- A cotação original e seus vínculos conservam identidade e conteúdo.
CREATE TABLE cotacao_revisoes (
 empresa_id TEXT NOT NULL,
 cotacao_id TEXT NOT NULL,
 revisao INTEGER NOT NULL CHECK(revisao>=2),
 acao TEXT NOT NULL CHECK(acao IN ('REVISAR','EXCLUIR','RESTAURAR')),
 snapshot_json TEXT NOT NULL CHECK(json_valid(snapshot_json) AND json_type(snapshot_json)='object' AND length(CAST(snapshot_json AS BLOB))<=32768),
 operacao_id TEXT NOT NULL UNIQUE,
 ator_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
 criado_em TEXT NOT NULL,
 PRIMARY KEY(empresa_id,cotacao_id,revisao),
 FOREIGN KEY(cotacao_id,empresa_id) REFERENCES cotacoes_precos(id,empresa_id) ON DELETE RESTRICT,
 FOREIGN KEY(operacao_id,empresa_id) REFERENCES operacoes(id,empresa_id) ON DELETE RESTRICT
) STRICT;
CREATE TRIGGER trg_cotacao_revisoes_insert BEFORE INSERT ON cotacao_revisoes
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM cotacao_revisoes WHERE operacao_id=NEW.operacao_id)
 THEN RAISE(ABORT,'cotacao_revisoes: operacao ja registrada') END;
 SELECT CASE WHEN NOT EXISTS (
  SELECT 1 FROM cotacoes_precos q WHERE q.id=NEW.cotacao_id AND q.empresa_id=NEW.empresa_id
  AND q.origem_dado='NATIVO' AND q.conferencia='VALIDADO'
  AND q.licitacao_id IS NULL AND q.item_licitacao_id IS NULL AND q.cotacao_origem_id IS NULL
  AND NOT EXISTS(SELECT 1 FROM cotacoes_precos d WHERE d.empresa_id=q.empresa_id AND d.cotacao_origem_id=q.id)
  AND NOT EXISTS(SELECT 1 FROM documento_vinculos d WHERE d.empresa_id=q.empresa_id AND d.cotacao_id=q.id)
  AND NOT EXISTS(SELECT 1 FROM documento_vinculos_extensao d WHERE d.empresa_id=q.empresa_id AND d.cotacao_id=q.id)
 ) THEN RAISE(ABORT,'cotacao_revisoes: cotacao protegida') END;
 SELECT CASE WHEN NEW.revisao != COALESCE((SELECT max(revisao) FROM cotacao_revisoes
  WHERE empresa_id=NEW.empresa_id AND cotacao_id=NEW.cotacao_id),1)+1
 THEN RAISE(ABORT,'cotacao_revisoes: conflito de versao') END;
 SELECT CASE WHEN (NEW.acao='RESTAURAR') != COALESCE((SELECT acao='EXCLUIR' FROM cotacao_revisoes
  WHERE empresa_id=NEW.empresa_id AND cotacao_id=NEW.cotacao_id ORDER BY revisao DESC LIMIT 1),0)
 THEN RAISE(ABORT,'cotacao_revisoes: transicao invalida') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM operacoes o WHERE o.id=NEW.operacao_id
  AND o.empresa_id=NEW.empresa_id AND o.ator_id=NEW.ator_id AND o.estado='CONCLUIDA'
  AND o.tipo='F9_COTACAO_'||NEW.acao)
 THEN RAISE(ABORT,'cotacao_revisoes: operacao invalida') END;
END;
CREATE TRIGGER trg_cotacao_revisoes_no_update BEFORE UPDATE ON cotacao_revisoes
BEGIN SELECT RAISE(ABORT,'cotacao_revisoes: append-only'); END;
CREATE TRIGGER trg_cotacao_revisoes_no_delete BEFORE DELETE ON cotacao_revisoes
BEGIN SELECT RAISE(ABORT,'cotacao_revisoes: append-only'); END;
