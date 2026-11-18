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
  "AND l.hash_verificado=v.sha256 AND l.tamanho_verificado=v.tamanho_bytes))")
  .bind(company,lotId).first();
 const n=Number(r?.n);
 if(!Number.isSafeInteger(n)||n<0)
  throw Error("f11_release_attachment_count_unavailable");
 return n;
}
