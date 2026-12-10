-- R161D: associação comercial e proveniência imutável de compra por item.
-- Não altera a raiz da cotação nem reescreve revisões existentes.
CREATE TABLE cotacao_licitacao_vinculos (
 empresa_id TEXT NOT NULL,
 cotacao_id TEXT NOT NULL,
 licitacao_id TEXT NOT NULL,
 item_licitacao_id TEXT NOT NULL,
 revisao_vinculo INTEGER NOT NULL CHECK(revisao_vinculo>=1),
 operacao_id TEXT NOT NULL UNIQUE,
 ator_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
 criado_em TEXT NOT NULL,
 PRIMARY KEY(empresa_id,cotacao_id),
 FOREIGN KEY(cotacao_id,empresa_id) REFERENCES cotacoes_precos(id,empresa_id) ON DELETE RESTRICT,
 FOREIGN KEY(item_licitacao_id,licitacao_id,empresa_id) REFERENCES licitacao_itens(id,licitacao_id,empresa_id) ON DELETE RESTRICT,
 FOREIGN KEY(operacao_id,empresa_id) REFERENCES operacoes(id,empresa_id) ON DELETE RESTRICT
) STRICT;
CREATE INDEX idx_cotacao_licitacao_vinculos_item ON cotacao_licitacao_vinculos(empresa_id,licitacao_id,item_licitacao_id);
CREATE TRIGGER trg_cotacao_licitacao_vinculos_insert BEFORE INSERT ON cotacao_licitacao_vinculos
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM cotacao_licitacao_vinculos v WHERE (v.empresa_id=NEW.empresa_id AND v.cotacao_id=NEW.cotacao_id) OR v.operacao_id=NEW.operacao_id)
 THEN RAISE(ABORT,'cotacao: vinculo existente') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM cotacoes_precos q
 JOIN licitacao_itens i ON i.id=NEW.item_licitacao_id AND i.empresa_id=q.empresa_id AND i.licitacao_id=NEW.licitacao_id
 JOIN licitacoes l ON l.id=i.licitacao_id AND l.empresa_id=i.empresa_id
 JOIN operacoes o ON o.id=NEW.operacao_id AND o.empresa_id=q.empresa_id
 WHERE q.id=NEW.cotacao_id AND q.empresa_id=NEW.empresa_id
 AND q.origem_dado='NATIVO' AND q.conferencia='VALIDADO'
 AND q.licitacao_id IS NULL AND q.item_licitacao_id IS NULL AND q.cotacao_origem_id IS NULL
 AND NOT EXISTS(SELECT 1 FROM cotacoes_precos d WHERE d.empresa_id=q.empresa_id AND d.cotacao_origem_id=q.id)
 AND NOT EXISTS(SELECT 1 FROM documento_vinculos d WHERE d.empresa_id=q.empresa_id AND d.cotacao_id=q.id)
 AND NOT EXISTS(SELECT 1 FROM documento_vinculos_extensao d WHERE d.empresa_id=q.empresa_id AND d.cotacao_id=q.id)
 AND NEW.revisao_vinculo=coalesce((SELECT max(r.revisao) FROM cotacao_revisoes r WHERE r.empresa_id=q.empresa_id AND r.cotacao_id=q.id),1)
 AND coalesce((SELECT r.acao FROM cotacao_revisoes r WHERE r.empresa_id=q.empresa_id AND r.cotacao_id=q.id ORDER BY r.revisao DESC LIMIT 1),'ORIGINAL')<>'EXCLUIR'
 AND l.encerrada_em IS NULL AND coalesce(l.situacao_participacao,'')<>'CANCELADA'
 AND (i.origem_dado='NATIVO' OR i.conferencia='VALIDADO')
 AND o.ator_id=NEW.ator_id AND o.estado='CONCLUIDA'
 AND (o.tipo='F9_COTACAO_VINCULAR' OR (o.tipo='F9_SALVAR_COTACAO' AND q.operacao_id=o.id))
 ) THEN RAISE(ABORT,'cotacao: vinculo invalido') END;
END;
CREATE TRIGGER trg_cotacao_licitacao_vinculos_no_update BEFORE UPDATE ON cotacao_licitacao_vinculos
BEGIN SELECT RAISE(ABORT,'cotacao: vinculo imutavel'); END;
CREATE TRIGGER trg_cotacao_licitacao_vinculos_no_delete BEFORE DELETE ON cotacao_licitacao_vinculos
BEGIN SELECT RAISE(ABORT,'cotacao: vinculo imutavel'); END;
CREATE TABLE compra_cotacao_origens (
 empresa_id TEXT NOT NULL,
 compra_item_id TEXT NOT NULL,
 cotacao_id TEXT NOT NULL,
 revisao INTEGER NOT NULL CHECK(revisao>=1),
 operacao_id TEXT NOT NULL,
 ator_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
 entrada_cotacao_json TEXT NOT NULL CHECK(json_valid(entrada_cotacao_json) AND json_type(entrada_cotacao_json)='object' AND length(CAST(entrada_cotacao_json AS BLOB))<=32768),
 calculo_compra_json TEXT NOT NULL CHECK(json_valid(calculo_compra_json) AND json_type(calculo_compra_json)='object' AND length(CAST(calculo_compra_json AS BLOB))<=32768),
 prejuizo_confirmado INTEGER NOT NULL CHECK(prejuizo_confirmado IN (0,1)),
 criado_em TEXT NOT NULL,
 PRIMARY KEY(empresa_id,compra_item_id),
 FOREIGN KEY(compra_item_id,empresa_id) REFERENCES compra_itens(id,empresa_id) ON DELETE RESTRICT,
 FOREIGN KEY(cotacao_id,empresa_id) REFERENCES cotacoes_precos(id,empresa_id) ON DELETE RESTRICT,
 FOREIGN KEY(operacao_id,empresa_id) REFERENCES operacoes(id,empresa_id) ON DELETE RESTRICT
) STRICT;
CREATE INDEX idx_compra_cotacao_origens_quote ON compra_cotacao_origens(empresa_id,cotacao_id,revisao);
CREATE TRIGGER trg_compra_cotacao_origens_insert BEFORE INSERT ON compra_cotacao_origens
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM compra_cotacao_origens x WHERE x.empresa_id=NEW.empresa_id AND x.compra_item_id=NEW.compra_item_id)
 THEN RAISE(ABORT,'compra: origem existente') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM compra_itens ci
 JOIN compras c ON c.id=ci.compra_id AND c.empresa_id=ci.empresa_id
 JOIN empenho_itens ei ON ei.id=ci.empenho_item_id AND ei.empresa_id=ci.empresa_id
 JOIN empenhos e ON e.id=ei.empenho_id AND e.empresa_id=ei.empresa_id
 JOIN cotacoes_precos q ON q.id=NEW.cotacao_id AND q.empresa_id=ci.empresa_id
 LEFT JOIN cotacao_licitacao_vinculos v ON v.empresa_id=q.empresa_id AND v.cotacao_id=q.id
 LEFT JOIN cotacao_revisoes r ON r.empresa_id=q.empresa_id AND r.cotacao_id=q.id
 AND r.revisao=(SELECT max(rr.revisao) FROM cotacao_revisoes rr WHERE rr.empresa_id=q.empresa_id AND rr.cotacao_id=q.id)
 JOIN operacoes o ON o.id=NEW.operacao_id AND o.empresa_id=ci.empresa_id
 WHERE ci.id=NEW.compra_item_id AND ci.empresa_id=NEW.empresa_id
 AND c.empenho_id=e.id AND c.situacao='CONFIRMADA' AND e.situacao='CONFIRMADO'
 AND q.origem_dado='NATIVO' AND q.conferencia='VALIDADO'
 AND coalesce(v.licitacao_id,q.licitacao_id)=e.licitacao_id
 AND coalesce(v.item_licitacao_id,q.item_licitacao_id)=ei.licitacao_item_id
 AND coalesce(r.revisao,1)=NEW.revisao AND coalesce(r.acao,'ORIGINAL')<>'EXCLUIR'
 AND coalesce(json_extract(r.snapshot_json,'$.versao_calculo'),q.versao_calculo)=3
 AND coalesce(json_extract(r.snapshot_json,'$.entrada_json'),q.entrada_json)=NEW.entrada_cotacao_json
 AND ci.operacao_id=o.id AND c.operacao_id=o.id AND o.tipo='CRIAR_PURCHASE'
 AND o.estado='CONCLUIDA' AND o.ator_id=NEW.ator_id
 AND json_extract(NEW.calculo_compra_json,'$.formulaVersion')=3
 AND json_extract(NEW.calculo_compra_json,'$.quantityMil')=ci.quantidade_mil
 AND json_extract(NEW.calculo_compra_json,'$.costUnitCent')=ci.valor_unit_cent
 AND json_extract(NEW.calculo_compra_json,'$.saleUnitCent')=ei.valor_unit_cent
 AND json_extract(NEW.calculo_compra_json,'$.extraCostCent')+json_extract(NEW.calculo_compra_json,'$.purchaseTaxCent')=c.outros_custos_cent
 AND (json_extract(NEW.calculo_compra_json,'$.profitCent')>=0 OR NEW.prejuizo_confirmado=1)
 ) THEN RAISE(ABORT,'compra: origem cotacao invalida') END;
END;
CREATE TRIGGER trg_compra_cotacao_origens_no_update BEFORE UPDATE ON compra_cotacao_origens
BEGIN SELECT RAISE(ABORT,'compra: origem imutavel'); END;
CREATE TRIGGER trg_compra_cotacao_origens_no_delete BEFORE DELETE ON compra_cotacao_origens
BEGIN SELECT RAISE(ABORT,'compra: origem imutavel'); END;
CREATE TRIGGER trg_cotacao_revisoes_proteger_compra BEFORE INSERT ON cotacao_revisoes
WHEN NEW.acao='EXCLUIR' AND EXISTS(SELECT 1 FROM compra_cotacao_origens x WHERE x.empresa_id=NEW.empresa_id AND x.cotacao_id=NEW.cotacao_id)
BEGIN SELECT RAISE(ABORT,'cotacao: origem de compra protegida'); END;

-- Amplia somente cotações F4 nativas reconhecidas, preservando as demais proteções M021.
DROP TRIGGER trg_cotacao_revisoes_insert;
CREATE TRIGGER trg_cotacao_revisoes_insert BEFORE INSERT ON cotacao_revisoes
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM cotacao_revisoes WHERE operacao_id=NEW.operacao_id)
 THEN RAISE(ABORT,'cotacao_revisoes: operacao ja registrada') END;
 SELECT CASE WHEN NOT EXISTS (
  SELECT 1 FROM cotacoes_precos q WHERE q.id=NEW.cotacao_id AND q.empresa_id=NEW.empresa_id
  AND q.origem_dado='NATIVO' AND q.conferencia='VALIDADO'
  AND ((q.licitacao_id IS NULL AND q.item_licitacao_id IS NULL) OR (q.objetivo='PRECIFICACAO_ITEM_F4' AND q.licitacao_id IS NOT NULL AND q.item_licitacao_id IS NOT NULL)) AND q.cotacao_origem_id IS NULL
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
CREATE TRIGGER trg_r161d_documento_vinculos_insert BEFORE INSERT ON documento_vinculos
WHEN NEW.cotacao_id IS NOT NULL AND EXISTS(SELECT 1 FROM cotacao_licitacao_vinculos v WHERE v.empresa_id=NEW.empresa_id AND v.cotacao_id=NEW.cotacao_id)
BEGIN SELECT RAISE(ABORT,'cotacao: documento exige contrato de heranca comercial'); END;
CREATE TRIGGER trg_r161d_documento_vinculos_update BEFORE UPDATE OF cotacao_id,empresa_id ON documento_vinculos
WHEN NEW.cotacao_id IS NOT NULL AND EXISTS(SELECT 1 FROM cotacao_licitacao_vinculos v WHERE v.empresa_id=NEW.empresa_id AND v.cotacao_id=NEW.cotacao_id)
BEGIN SELECT RAISE(ABORT,'cotacao: documento exige contrato de heranca comercial'); END;
CREATE TRIGGER trg_r161d_documento_vinculos_extensao_insert BEFORE INSERT ON documento_vinculos_extensao
WHEN NEW.cotacao_id IS NOT NULL AND EXISTS(SELECT 1 FROM cotacao_licitacao_vinculos v WHERE v.empresa_id=NEW.empresa_id AND v.cotacao_id=NEW.cotacao_id)
BEGIN SELECT RAISE(ABORT,'cotacao: documento exige contrato de heranca comercial'); END;
CREATE TRIGGER trg_r161d_documento_vinculos_extensao_update BEFORE UPDATE OF cotacao_id,empresa_id ON documento_vinculos_extensao
WHEN NEW.cotacao_id IS NOT NULL AND EXISTS(SELECT 1 FROM cotacao_licitacao_vinculos v WHERE v.empresa_id=NEW.empresa_id AND v.cotacao_id=NEW.cotacao_id)
BEGIN SELECT RAISE(ABORT,'cotacao: documento exige contrato de heranca comercial'); END;
CREATE TRIGGER trg_r161d_cotacao_derivada BEFORE INSERT ON cotacoes_precos
WHEN NEW.cotacao_origem_id IS NOT NULL AND EXISTS(SELECT 1 FROM cotacao_licitacao_vinculos v WHERE v.empresa_id=NEW.empresa_id AND v.cotacao_id=NEW.cotacao_origem_id)
BEGIN SELECT RAISE(ABORT,'cotacao: derivacao exige contrato de revisao'); END;
