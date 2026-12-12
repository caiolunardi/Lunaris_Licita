-- M023 · Extensão de laboratório. Sem autorização para aplicação remota.
-- Exige M001–M022 intactas. Aplicar em lote atômico, inclusive o ledger.
-- Recria apenas documento_vinculos, preservando as colunas e os vínculos.
DROP TRIGGER "trg_cotacao_licitacao_vinculos_insert";

DROP TRIGGER "trg_cotacao_revisoes_insert";

DROP TRIGGER "trg_r161d_documento_vinculos_insert";

DROP TRIGGER "trg_r161d_documento_vinculos_update";

DROP TRIGGER "trg_r4_documento_vinculos_escopo_proveniencia";

DROP TRIGGER "trg_r4_documento_vinculos_no_delete";

DROP TRIGGER "trg_r4_documento_vinculos_no_replace_insert";

DROP TRIGGER "trg_r4_documento_vinculos_no_replace_update";

DROP TRIGGER "trg_r8_fin05_comprovante_do_proprio_recebivel";

DROP VIEW "v_documento_vinculos_tipados";

CREATE TABLE r164d3_vinculos_new (
  id TEXT NOT NULL PRIMARY KEY,
  empresa_id TEXT NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
  documento_id TEXT NOT NULL,
  papel TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1)),
  licitacao_id TEXT,
  licitacao_item_id TEXT,
  empenho_id TEXT,
  compra_id TEXT,
  envio_id TEXT,
  nota_fiscal_id TEXT,
  titulo_pagar_id TEXT,
  titulo_baixa_id TEXT,
  conta_receber_id TEXT,
  recebimento_id TEXT,
  cotacao_id TEXT,
  criado_em TEXT,
  atualizado_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1 CHECK (versao >= 1),
  operacao_id TEXT,
  origem_dado TEXT NOT NULL DEFAULT 'NATIVO' CHECK (origem_dado IS NULL OR origem_dado IN ('NATIVO','LEGADO')),
  conferencia TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (conferencia IS NULL OR conferencia IN ('PENDENTE','VALIDADO','INCONSISTENTE')),
  CHECK((licitacao_id IS NOT NULL) + (licitacao_item_id IS NOT NULL) + (empenho_id IS NOT NULL) + (compra_id IS NOT NULL) + (envio_id IS NOT NULL) + (nota_fiscal_id IS NOT NULL) + (titulo_pagar_id IS NOT NULL) + (titulo_baixa_id IS NOT NULL) + (conta_receber_id IS NOT NULL) + (recebimento_id IS NOT NULL) + (cotacao_id IS NOT NULL) = 1),
  CHECK(
       (papel IN ('EDITAL','PROPOSTA','ANEXO_PNCP') AND licitacao_id IS NOT NULL)
    OR (papel='EMPENHO' AND empenho_id IS NOT NULL)
    OR (papel IN ('PEDIDO_COMPRA','NF_FORNECEDOR') AND compra_id IS NOT NULL)
    OR (papel IN ('DESPACHO','ENTREGA') AND envio_id IS NOT NULL)
    OR (papel IN ('NF_VENDA_PDF','NF_VENDA_XML') AND nota_fiscal_id IS NOT NULL)
    OR (papel='BOLETO' AND titulo_pagar_id IS NOT NULL)
    OR (papel='COMPROVANTE_PAGAMENTO' AND (titulo_baixa_id IS NOT NULL OR titulo_pagar_id IS NOT NULL))
    OR (papel='COMPROVANTE_CREDITO' AND (recebimento_id IS NOT NULL OR conta_receber_id IS NOT NULL))
    OR (papel NOT IN ('EDITAL','PROPOSTA','ANEXO_PNCP','EMPENHO','PEDIDO_COMPRA','NF_FORNECEDOR','DESPACHO','ENTREGA','NF_VENDA_PDF','NF_VENDA_XML','BOLETO','COMPROVANTE_PAGAMENTO','COMPROVANTE_CREDITO')
        AND origem_dado='LEGADO' AND conferencia <> 'VALIDADO' AND ativo=0)
  ),
  FOREIGN KEY (documento_id,empresa_id) REFERENCES documentos (id,empresa_id) ON DELETE RESTRICT,
  FOREIGN KEY (licitacao_id,empresa_id) REFERENCES licitacoes (id,empresa_id) ON DELETE RESTRICT,
  FOREIGN KEY (licitacao_item_id,empresa_id) REFERENCES licitacao_itens (id,empresa_id) ON DELETE RESTRICT,
  FOREIGN KEY (empenho_id,empresa_id) REFERENCES empenhos (id,empresa_id) ON DELETE RESTRICT,
  FOREIGN KEY (compra_id,empresa_id) REFERENCES compras (id,empresa_id) ON DELETE RESTRICT,
  FOREIGN KEY (envio_id,empresa_id) REFERENCES envios (id,empresa_id) ON DELETE RESTRICT,
  FOREIGN KEY (nota_fiscal_id,empresa_id) REFERENCES notas_fiscais (id,empresa_id) ON DELETE RESTRICT,
  FOREIGN KEY (titulo_pagar_id,empresa_id) REFERENCES titulos_pagar (id,empresa_id) ON DELETE RESTRICT,
  FOREIGN KEY (titulo_baixa_id,empresa_id) REFERENCES titulo_baixas (id,empresa_id) ON DELETE RESTRICT,
  FOREIGN KEY (conta_receber_id,empresa_id) REFERENCES contas_receber (id,empresa_id) ON DELETE RESTRICT,
  FOREIGN KEY (recebimento_id,empresa_id) REFERENCES recebimentos (id,empresa_id) ON DELETE RESTRICT,
  FOREIGN KEY (cotacao_id,empresa_id) REFERENCES cotacoes_precos (id,empresa_id) ON DELETE RESTRICT,
  UNIQUE(id, empresa_id)
) STRICT;

INSERT INTO r164d3_vinculos_new("id","empresa_id","documento_id","papel","ativo","licitacao_id","licitacao_item_id","empenho_id","compra_id","envio_id","nota_fiscal_id","titulo_pagar_id","titulo_baixa_id","conta_receber_id","recebimento_id","cotacao_id","criado_em","atualizado_em","versao","operacao_id","origem_dado","conferencia") SELECT "id","empresa_id","documento_id","papel","ativo","licitacao_id","licitacao_item_id","empenho_id","compra_id","envio_id","nota_fiscal_id","titulo_pagar_id","titulo_baixa_id","conta_receber_id","recebimento_id","cotacao_id","criado_em","atualizado_em","versao","operacao_id","origem_dado","conferencia" FROM documento_vinculos;

DROP TABLE documento_vinculos;

ALTER TABLE r164d3_vinculos_new RENAME TO documento_vinculos;

CREATE INDEX idx_doc_vinc_doc ON documento_vinculos(documento_id);

CREATE UNIQUE INDEX uq_doc_compra_id_papel ON documento_vinculos(compra_id,papel) WHERE ativo=1 AND compra_id IS NOT NULL;

CREATE UNIQUE INDEX uq_doc_conta_receber_id_papel ON documento_vinculos(conta_receber_id,papel) WHERE ativo=1 AND conta_receber_id IS NOT NULL;

CREATE UNIQUE INDEX uq_doc_cotacao_id_papel ON documento_vinculos(cotacao_id,papel) WHERE ativo=1 AND cotacao_id IS NOT NULL;

CREATE UNIQUE INDEX uq_doc_empenho_id_papel ON documento_vinculos(empenho_id,papel) WHERE ativo=1 AND empenho_id IS NOT NULL;

CREATE UNIQUE INDEX uq_doc_envio_id_papel ON documento_vinculos(envio_id,papel) WHERE ativo=1 AND envio_id IS NOT NULL;

CREATE UNIQUE INDEX uq_doc_licitacao_id_papel ON documento_vinculos(licitacao_id,papel) WHERE ativo=1 AND licitacao_id IS NOT NULL AND papel<>'ANEXO_PNCP';

CREATE UNIQUE INDEX uq_doc_licitacao_item_id_papel ON documento_vinculos(licitacao_item_id,papel) WHERE ativo=1 AND licitacao_item_id IS NOT NULL;

CREATE UNIQUE INDEX uq_doc_nota_fiscal_id_papel ON documento_vinculos(nota_fiscal_id,papel) WHERE ativo=1 AND nota_fiscal_id IS NOT NULL;

CREATE UNIQUE INDEX uq_doc_recebimento_id_papel ON documento_vinculos(recebimento_id,papel) WHERE ativo=1 AND recebimento_id IS NOT NULL;

CREATE UNIQUE INDEX uq_doc_titulo_baixa_id_papel ON documento_vinculos(titulo_baixa_id,papel) WHERE ativo=1 AND titulo_baixa_id IS NOT NULL;

CREATE UNIQUE INDEX uq_doc_titulo_pagar_id_papel ON documento_vinculos(titulo_pagar_id,papel) WHERE ativo=1 AND titulo_pagar_id IS NOT NULL;

CREATE UNIQUE INDEX uq_doc_pncp_owner ON documento_vinculos(licitacao_id,documento_id,papel) WHERE ativo=1 AND licitacao_id IS NOT NULL AND papel='ANEXO_PNCP';

CREATE VIEW v_documento_vinculos_tipados AS
SELECT v.id,v.empresa_id,v.documento_id,v.papel,v.ativo,'NUCLEO' AS camada,
 CASE
  WHEN v.licitacao_id IS NOT NULL THEN 'LICITACAO'
  WHEN v.licitacao_item_id IS NOT NULL THEN 'LICITACAO_ITEM'
  WHEN v.empenho_id IS NOT NULL THEN 'EMPENHO'
  WHEN v.compra_id IS NOT NULL THEN 'COMPRA'
  WHEN v.envio_id IS NOT NULL THEN 'ENVIO'
  WHEN v.nota_fiscal_id IS NOT NULL THEN 'NOTA_FISCAL'
  WHEN v.titulo_pagar_id IS NOT NULL THEN 'TITULO_PAGAR'
  WHEN v.titulo_baixa_id IS NOT NULL THEN 'TITULO_BAIXA'
  WHEN v.conta_receber_id IS NOT NULL THEN 'CONTA_RECEBER'
  WHEN v.recebimento_id IS NOT NULL THEN 'RECEBIMENTO'
  WHEN v.cotacao_id IS NOT NULL THEN 'COTACAO'
 END AS tipo_dono,
 coalesce(v.licitacao_id,v.licitacao_item_id,v.empenho_id,v.compra_id,
   v.envio_id,v.nota_fiscal_id,v.titulo_pagar_id,v.titulo_baixa_id,
   v.conta_receber_id,v.recebimento_id,v.cotacao_id) AS dono_id,
 v.origem_dado,v.conferencia
FROM documento_vinculos v
UNION ALL
SELECT v.id,v.empresa_id,v.documento_id,v.papel,v.ativo,'EXTENSAO' AS camada,
 CASE
  WHEN v.licitacao_item_id IS NOT NULL THEN 'LICITACAO_ITEM'
  WHEN v.cotacao_id IS NOT NULL THEN 'COTACAO'
  ELSE 'RECORRENCIA'
 END AS tipo_dono,
 coalesce(v.licitacao_item_id,v.cotacao_id,v.recorrencia_id) AS dono_id,
 v.origem_dado,v.conferencia
FROM documento_vinculos_extensao v;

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

CREATE TRIGGER trg_r4_documento_vinculos_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON documento_vinculos
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

CREATE TRIGGER trg_r4_documento_vinculos_no_delete BEFORE DELETE ON documento_vinculos
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_documento_vinculos_no_replace_insert
BEFORE INSERT ON documento_vinculos
WHEN EXISTS(SELECT 1 FROM documento_vinculos AS p WHERE p.id=NEW.id OR (p.licitacao_id=NEW.licitacao_id AND p.papel=NEW.papel AND (NEW.papel<>'ANEXO_PNCP' OR p.documento_id=NEW.documento_id) AND (p.ativo=1 AND p.licitacao_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.licitacao_id IS NOT NULL)) OR (p.licitacao_item_id=NEW.licitacao_item_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.licitacao_item_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.licitacao_item_id IS NOT NULL)) OR (p.empenho_id=NEW.empenho_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.empenho_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.empenho_id IS NOT NULL)) OR (p.compra_id=NEW.compra_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.compra_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.compra_id IS NOT NULL)) OR (p.envio_id=NEW.envio_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.envio_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.envio_id IS NOT NULL)) OR (p.nota_fiscal_id=NEW.nota_fiscal_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.nota_fiscal_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.nota_fiscal_id IS NOT NULL)) OR (p.titulo_pagar_id=NEW.titulo_pagar_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.titulo_pagar_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.titulo_pagar_id IS NOT NULL)) OR (p.titulo_baixa_id=NEW.titulo_baixa_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.titulo_baixa_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.titulo_baixa_id IS NOT NULL)) OR (p.conta_receber_id=NEW.conta_receber_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.conta_receber_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.conta_receber_id IS NOT NULL)) OR (p.recebimento_id=NEW.recebimento_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.recebimento_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.recebimento_id IS NOT NULL)) OR (p.cotacao_id=NEW.cotacao_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.cotacao_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.cotacao_id IS NOT NULL)))
BEGIN SELECT RAISE(ABORT,'R4: REPLACE nao pode substituir historico'); END;

CREATE TRIGGER trg_r4_documento_vinculos_no_replace_update
BEFORE UPDATE ON documento_vinculos
WHEN NEW.id IS NOT OLD.id OR EXISTS(SELECT 1 FROM documento_vinculos AS p WHERE p.id<>OLD.id AND ((p.licitacao_id=NEW.licitacao_id AND p.papel=NEW.papel AND (NEW.papel<>'ANEXO_PNCP' OR p.documento_id=NEW.documento_id) AND (p.ativo=1 AND p.licitacao_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.licitacao_id IS NOT NULL)) OR (p.licitacao_item_id=NEW.licitacao_item_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.licitacao_item_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.licitacao_item_id IS NOT NULL)) OR (p.empenho_id=NEW.empenho_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.empenho_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.empenho_id IS NOT NULL)) OR (p.compra_id=NEW.compra_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.compra_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.compra_id IS NOT NULL)) OR (p.envio_id=NEW.envio_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.envio_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.envio_id IS NOT NULL)) OR (p.nota_fiscal_id=NEW.nota_fiscal_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.nota_fiscal_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.nota_fiscal_id IS NOT NULL)) OR (p.titulo_pagar_id=NEW.titulo_pagar_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.titulo_pagar_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.titulo_pagar_id IS NOT NULL)) OR (p.titulo_baixa_id=NEW.titulo_baixa_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.titulo_baixa_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.titulo_baixa_id IS NOT NULL)) OR (p.conta_receber_id=NEW.conta_receber_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.conta_receber_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.conta_receber_id IS NOT NULL)) OR (p.recebimento_id=NEW.recebimento_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.recebimento_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.recebimento_id IS NOT NULL)) OR (p.cotacao_id=NEW.cotacao_id AND p.papel=NEW.papel AND (p.ativo=1 AND p.cotacao_id IS NOT NULL) AND (NEW.ativo=1 AND NEW.cotacao_id IS NOT NULL))))
BEGIN SELECT RAISE(ABORT,'R4: UPDATE OR REPLACE nao pode substituir historico'); END;

CREATE TRIGGER trg_r8_fin05_comprovante_do_proprio_recebivel
BEFORE INSERT ON retencao_atestados
WHEN NOT EXISTS(
 SELECT 1 FROM documento_versoes v
 JOIN documento_vinculos link ON link.documento_id=v.documento_id
   AND link.empresa_id=v.empresa_id
 WHERE v.id=NEW.documento_versao_id AND v.empresa_id=NEW.empresa_id
 AND link.conta_receber_id=NEW.conta_receber_id
 AND link.papel='COMPROVANTE_CREDITO' AND link.ativo=1
)
BEGIN SELECT RAISE(ABORT,'R7 FIN05: comprovante deve pertencer a conta receber'); END;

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

-- Autorizações e credenciais da extensão.
CREATE TRIGGER trg_ext_credential_insert BEFORE INSERT ON extensao_credenciais
WHEN NOT EXISTS(SELECT 1 FROM extensao_autorizacoes a WHERE a.id=NEW.autorizacao_id
 AND a.consumo_id=NEW.id AND a.consumido=NEW.emitido AND NEW.expira<=a.session_expira AND NEW.expira>unixepoch() AND NEW.revogado IS NULL)
BEGIN SELECT RAISE(ABORT,'extension_consumption_required'); END;

CREATE TRIGGER trg_ext_credential_update BEFORE UPDATE ON extensao_credenciais
WHEN OLD.revogado IS NOT NULL OR NEW.revogado IS NULL OR NEW.id IS NOT OLD.id OR
 NEW.token_hash IS NOT OLD.token_hash OR NEW.autorizacao_id IS NOT OLD.autorizacao_id OR
 NEW.emitido IS NOT OLD.emitido OR NEW.expira IS NOT OLD.expira
BEGIN SELECT RAISE(ABORT,'extension_credential_immutable'); END;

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

-- Arquivos, versões, reservas e encerramento administrativo.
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

CREATE TABLE pncp_document_slots (
 usuario_id TEXT PRIMARY KEY NOT NULL REFERENCES usuarios(id),
 ticket TEXT NOT NULL CHECK(length(ticket)=36),
 expira INTEGER NOT NULL CHECK(expira>0)
) STRICT;

-- Vincula cada tentativa ao trabalho exato. Inclui reuso de uma versão
-- já verificada e recuperação de um trabalho existente, sem duplicar estados.
CREATE TABLE pncp_document_attempts (
 empresa_id TEXT NOT NULL REFERENCES empresas(id),
 usuario_id TEXT NOT NULL REFERENCES usuarios(id),
 tentativa_id TEXT NOT NULL CHECK(length(tentativa_id)=36 AND tentativa_id NOT GLOB '*[^0-9a-f-]*'),
 job_id TEXT NOT NULL REFERENCES pncp_document_jobs(id),
 PRIMARY KEY(empresa_id,usuario_id,tentativa_id)
) STRICT;
CREATE TRIGGER trg_pncp_attempt_insert BEFORE INSERT ON pncp_document_attempts
WHEN NOT EXISTS(SELECT 1 FROM pncp_document_jobs WHERE id=NEW.job_id AND empresa_id=NEW.empresa_id)
 OR EXISTS(SELECT 1 FROM pncp_document_attempts WHERE empresa_id=NEW.empresa_id AND usuario_id=NEW.usuario_id AND tentativa_id=NEW.tentativa_id)
BEGIN SELECT RAISE(ABORT,'PNCP invalid or repeated attempt'); END;
CREATE TRIGGER trg_pncp_attempt_update BEFORE UPDATE ON pncp_document_attempts
BEGIN SELECT RAISE(ABORT,'PNCP attempt immutable'); END;
CREATE TRIGGER trg_pncp_attempt_delete BEFORE DELETE ON pncp_document_attempts
BEGIN SELECT RAISE(ABORT,'PNCP attempt immutable'); END;
