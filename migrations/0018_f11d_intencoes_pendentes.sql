-- M018/F11D: uma unica reserva de upload Drive sem confirmacao por empresa.
-- Sem esse indice, duas requisições simultâneas com intentIds diferentes podem
-- reservar e gravar duas copias antes do mesmo lote ser conciliado.
-- Aditiva. Executar em HML local após M017; NUNCA autoaplicar/deploy em PROD.
CREATE UNIQUE INDEX IF NOT EXISTS idx_f11d_operacao_pendente_empresa
 ON operacoes(empresa_id)
 WHERE tipo='F11_RECONCILIAR_DOCUMENTO' AND estado='PENDENTE';
