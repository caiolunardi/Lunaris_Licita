// F11B: só considera anexos reconciliados quando o registro legado
// aponta para uma versão tipada com bytes/hash e localização verificada.
// Um simples UPDATE estado='VERIFICADO' na referência não libera a empresa.
export async function countUnverifiedLegacyAttachments(db,company,lotId){
 if(!db?.prepare||typeof company!=="string"||typeof lotId!=="string")
  throw Error("f11_release_invalid_reference");
 const r=await db.prepare(
  "SELECT COUNT(*) AS n FROM legado_anexos_pendentes a "+
  "LEFT JOIN documento_versoes v ON v.id=a.documento_versao_id "+
  "AND v.empresa_id=a.empresa_id "+
  "WHERE a.empresa_id=? AND a.lote_id=? AND ("+
  "a.estado<>'VERIFICADO' OR a.documento_versao_id IS NULL "+
  "OR v.id IS NULL OR v.estado_integridade<>'VERIFICADO' "+
  "OR v.sha256 IS NULL OR v.tamanho_bytes IS NULL "+
  "OR NOT EXISTS (SELECT 1 FROM documento_localizacoes l "+
  "WHERE l.versao_id=v.id AND l.empresa_id=v.empresa_id "+
  "AND l.provedor IN ('R2','DRIVE') AND l.status='VERIFICADO' "+
  "AND l.hash_verificado=v.sha256 AND l.tamanho_verificado=v.tamanho_bytes) "+
  "OR NOT EXISTS (SELECT 1 FROM documentos d "+
  "JOIN documento_vinculos dv ON dv.documento_id=d.id AND dv.empresa_id=d.empresa_id "+
  "JOIN migracao_referencias m ON m.empresa_id=a.empresa_id "+
  "AND m.lote_id=a.lote_id AND m.tipo_origem=a.aba "+
  "AND m.id_origem_estavel=a.id_origem "+
  "WHERE d.id=v.documento_id AND d.empresa_id=a.empresa_id AND dv.ativo=1 "+
  "AND ((a.aba='Boletos' AND a.campo='Arquivo' "+
  "AND dv.papel='BOLETO' AND dv.titulo_pagar_id=m.id_destino) "+
  "OR (a.aba='Boletos' AND a.campo='ComprovantePagamentoURL' "+
  "AND dv.papel='COMPROVANTE_PAGAMENTO' AND dv.titulo_pagar_id=m.id_destino) "+
  "OR (a.aba='Licitacoes' AND a.campo='ArquivoPropostaURL' "+
  "AND dv.papel='PROPOSTA' AND dv.licitacao_id=m.id_destino))))")
  .bind(company,lotId).first();
 const n=Number(r?.n);
 if(!Number.isSafeInteger(n)||n<0)
  throw Error("f11_release_attachment_count_unavailable");
 return n;
}
