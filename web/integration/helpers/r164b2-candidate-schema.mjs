// Build a candidate schema only on fresh synthetic D1; NOT a migration of populated databases.
// Preserve all existing role uniqueness / REPLACE guards except the new ANEXO_PNCP role.
export function candidateMigration(name,sql){
 if(name.startsWith("0001_")){
  const old="(papel IN ('EDITAL','PROPOSTA') AND licitacao_id IS NOT NULL)";
  if(!sql.includes(old))throw Error("M001 role contract changed");
  sql=sql.replace(old,"(papel IN ('EDITAL','PROPOSTA','ANEXO_PNCP') AND licitacao_id IS NOT NULL)");
  const unknown="papel NOT IN ('EDITAL','PROPOSTA','EMPENHO'";
  if(!sql.includes(unknown))throw Error("M001 legacy guard changed");
  sql=sql.replace(unknown,"papel NOT IN ('EDITAL','PROPOSTA','ANEXO_PNCP','EMPENHO'");
  const index="ON documento_vinculos(licitacao_id,papel) WHERE ativo=1 AND licitacao_id IS NOT NULL;";
  if(!sql.includes(index))throw Error("M001 index contract changed");
  sql=sql.replace(index,"ON documento_vinculos(licitacao_id,papel) WHERE ativo=1 AND licitacao_id IS NOT NULL AND papel<>'ANEXO_PNCP';\nCREATE UNIQUE INDEX uq_doc_pncp_owner ON documento_vinculos(licitacao_id,documento_id,papel) WHERE ativo=1 AND licitacao_id IS NOT NULL AND papel='ANEXO_PNCP';");
 }
 if(name.startsWith("0002_")){
  const old="p.licitacao_id=NEW.licitacao_id AND p.papel=NEW.papel AND";
  const count=sql.split(old).length-1;if(count!==2)throw Error("M002 REPLACE guard changed");
  sql=sql.replaceAll(old,old+" (NEW.papel<>'ANEXO_PNCP' OR p.documento_id=NEW.documento_id) AND");
 }
 return sql;
}
