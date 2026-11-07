-- Segunda migration LOCAL, sequencial a 0001; nao aplicar a nenhum D1 remoto.
-- R4: N07-N11, A04/A10 parcialmente; propriedade, proveniencia e retencao.
-- Isolamento e origem nao substituem autenticacao JWT/Worker.
-- R4/N07: prefixo por empresa em TODA origem; chave opaca criada no Worker.
-- Drive: id original vazio do LEGADO pode ser guardado somente em quarentena.
-- Um ponteiro sem id nunca pode adquirir status VERIFICADO.
CREATE TRIGGER trg_r4_localizador_inserir BEFORE INSERT ON documento_localizacoes
WHEN (NEW.provedor='R2' AND (
  NEW.chave_r2 IS NULL
  OR length(NEW.chave_r2)<=length(NEW.empresa_id)+1
  OR substr(NEW.chave_r2,1,length(NEW.empresa_id)+1)<>NEW.empresa_id||'/'
  OR instr(NEW.chave_r2,'//')>0 OR instr(NEW.chave_r2,'/../')>0
  OR instr(NEW.chave_r2,'/./')>0
  OR substr(NEW.chave_r2,-3)='/..' OR substr(NEW.chave_r2,-2)='/.'
  OR instr(NEW.chave_r2,char(92))>0))
 OR (NEW.provedor='DRIVE' AND length(trim(coalesce(NEW.drive_file_id,'')))=0
     AND NOT (NEW.origem_dado='LEGADO' AND NEW.status IN ('PENDENTE','INCONSISTENTE','AUSENTE')))
BEGIN SELECT RAISE(ABORT,'R4: localizador invalido ou fora do namespace'); END;
CREATE TRIGGER trg_r4_localizador_atualizar
BEFORE UPDATE OF chave_r2,drive_file_id,provedor,status,origem_dado,empresa_id ON documento_localizacoes
WHEN (NEW.provedor='R2' AND (
  NEW.chave_r2 IS NULL
  OR length(NEW.chave_r2)<=length(NEW.empresa_id)+1
  OR substr(NEW.chave_r2,1,length(NEW.empresa_id)+1)<>NEW.empresa_id||'/'
  OR instr(NEW.chave_r2,'//')>0 OR instr(NEW.chave_r2,'/../')>0
  OR instr(NEW.chave_r2,'/./')>0
  OR substr(NEW.chave_r2,-3)='/..' OR substr(NEW.chave_r2,-2)='/.'
  OR instr(NEW.chave_r2,char(92))>0))
 OR (NEW.provedor='DRIVE' AND length(trim(coalesce(NEW.drive_file_id,'')))=0
     AND NOT (NEW.origem_dado='LEGADO' AND NEW.status IN ('PENDENTE','INCONSISTENTE','AUSENTE')))
BEGIN SELECT RAISE(ABORT,'R4: localizador invalido ou fora do namespace'); END;

-- R4/N09/A04: preserva fatos economicos inclusive depois de DESFAZIMENTO.
CREATE TRIGGER trg_r4_titulo_pago_base_congelada
BEFORE UPDATE OF tipo,compra_id,fornecedor_id,fornecedor_nome_original,beneficiario,categoria_despesa,descricao_boleto,recorrencia_id,competencia,valor_nominal_cent,vencimento ON titulos_pagar
WHEN (OLD.pago_legado_status='SIM' OR EXISTS (
  SELECT 1 FROM titulo_baixas b WHERE b.titulo_id=OLD.id
    AND b.empresa_id=OLD.empresa_id AND b.tipo='QUITACAO'))
AND (NEW.tipo IS NOT OLD.tipo
  OR NEW.compra_id IS NOT OLD.compra_id
  OR NEW.fornecedor_id IS NOT OLD.fornecedor_id
  OR NEW.fornecedor_nome_original IS NOT OLD.fornecedor_nome_original
  OR NEW.beneficiario IS NOT OLD.beneficiario
  OR NEW.categoria_despesa IS NOT OLD.categoria_despesa
  OR NEW.descricao_boleto IS NOT OLD.descricao_boleto
  OR NEW.recorrencia_id IS NOT OLD.recorrencia_id
  OR NEW.competencia IS NOT OLD.competencia
  OR NEW.valor_nominal_cent IS NOT OLD.valor_nominal_cent
  OR NEW.vencimento IS NOT OLD.vencimento)
BEGIN SELECT RAISE(ABORT,'R4: titulo pago preserva sua base economica'); END;
CREATE TRIGGER trg_r4_titulo_pagamento_legado_fixo
BEFORE UPDATE OF pago_legado_status,data_pagamento_legado,valor_pago_legado_cent,legado_migrado_em ON titulos_pagar
WHEN NEW.pago_legado_status IS NOT OLD.pago_legado_status
 OR NEW.data_pagamento_legado IS NOT OLD.data_pagamento_legado
 OR NEW.valor_pago_legado_cent IS NOT OLD.valor_pago_legado_cent
 OR NEW.legado_migrado_em IS NOT OLD.legado_migrado_em
BEGIN SELECT RAISE(ABORT,'R4: metadados historicos de pagamento imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_usuarios_empresas_escopo_proveniencia
BEFORE UPDATE OF empresa_id ON usuarios_empresas
WHEN NEW.empresa_id IS NOT OLD.empresa_id
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_orgaos_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON orgaos
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_fornecedores_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON fornecedores
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_licitacoes_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON licitacoes
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_licitacao_itens_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON licitacao_itens
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_empenhos_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON empenhos
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_empenho_itens_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON empenho_itens
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_compras_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON compras
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_compra_itens_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON compra_itens
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_envios_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON envios
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_envio_itens_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON envio_itens
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_notas_fiscais_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON notas_fiscais
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_nota_fiscal_itens_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON nota_fiscal_itens
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_recorrencias_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON recorrencias
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_titulos_pagar_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON titulos_pagar
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_titulo_baixas_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON titulo_baixas
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_recorrencia_revisoes_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON recorrencia_revisoes
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_contas_receber_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON contas_receber
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_recebimentos_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON recebimentos
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_recebimento_conferencias_escopo_proveniencia
BEFORE UPDATE OF empresa_id ON recebimento_conferencias
WHEN NEW.empresa_id IS NOT OLD.empresa_id
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_cotacoes_precos_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON cotacoes_precos
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_documentos_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON documentos
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_documento_versoes_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON documento_versoes
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_documento_vinculos_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON documento_vinculos
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_documento_localizacoes_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON documento_localizacoes
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_documento_transferencias_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON documento_transferencias
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_documento_bloqueios_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON documento_bloqueios
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_licitacao_encerramentos_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON licitacao_encerramentos
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_operacoes_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON operacoes
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_eventos_auditoria_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON eventos_auditoria
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_tarefas_assincronas_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON tarefas_assincronas
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_configuracoes_escopo_proveniencia
BEFORE UPDATE OF empresa_id ON configuracoes
WHEN NEW.empresa_id IS NOT OLD.empresa_id
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_notificacoes_preferencias_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON notificacoes_preferencias
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_notificacoes_destinatarios_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON notificacoes_destinatarios
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_notificacoes_envios_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON notificacoes_envios
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_lotes_migracao_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON lotes_migracao
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_migracao_referencias_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON migracao_referencias
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

-- R4/N08,N10: o isolamento nao depende de FK filha preenchida.
CREATE TRIGGER trg_r4_migracao_itens_escopo_proveniencia
BEFORE UPDATE OF empresa_id,origem_dado ON migracao_itens
WHEN NEW.empresa_id IS NOT OLD.empresa_id OR NEW.origem_dado IS NOT OLD.origem_dado
BEGIN SELECT RAISE(ABORT,'R4: empresa e origem imutaveis'); END;

CREATE TRIGGER trg_r4_orgaos_no_delete BEFORE DELETE ON orgaos
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_fornecedores_no_delete BEFORE DELETE ON fornecedores
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_licitacoes_no_delete BEFORE DELETE ON licitacoes
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_licitacao_itens_no_delete BEFORE DELETE ON licitacao_itens
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_empenhos_no_delete BEFORE DELETE ON empenhos
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_empenho_itens_no_delete BEFORE DELETE ON empenho_itens
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_compras_no_delete BEFORE DELETE ON compras
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_compra_itens_no_delete BEFORE DELETE ON compra_itens
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_envios_no_delete BEFORE DELETE ON envios
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_envio_itens_no_delete BEFORE DELETE ON envio_itens
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_notas_fiscais_no_delete BEFORE DELETE ON notas_fiscais
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_nota_fiscal_itens_no_delete BEFORE DELETE ON nota_fiscal_itens
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_recorrencias_no_delete BEFORE DELETE ON recorrencias
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_titulos_pagar_no_delete BEFORE DELETE ON titulos_pagar
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_contas_receber_no_delete BEFORE DELETE ON contas_receber
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_documentos_no_delete BEFORE DELETE ON documentos
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_documento_vinculos_no_delete BEFORE DELETE ON documento_vinculos
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_operacoes_no_delete BEFORE DELETE ON operacoes
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_lotes_migracao_no_delete BEFORE DELETE ON lotes_migracao
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_migracao_referencias_no_delete BEFORE DELETE ON migracao_referencias
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;

CREATE TRIGGER trg_r4_migracao_itens_no_delete BEFORE DELETE ON migracao_itens
BEGIN SELECT RAISE(ABORT,'R4: nao apagar fisicamente registros historicos'); END;
