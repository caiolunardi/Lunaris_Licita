import {check,verify} from "../h0/plan.mjs";
import {callbacks} from "../../../web/hml/shared.mjs";
import {membership} from "./plan.mjs";

const expectedScopes='["extension:identify","pncp:status","pncp:preview"]';
// No subject, JWT, opaque identifier, hash, callback URL or time is returned by this query.
const summary=`SELECT
 (SELECT count(*) FROM extensao_autorizacoes) AS autorizacoes,
 (SELECT count(*) FROM extensao_credenciais) AS emitidas,
 (SELECT count(*) FROM extensao_credenciais WHERE revogado IS NOT NULL) AS revogadas,
 (SELECT count(*) FROM extensao_credenciais WHERE revogado IS NULL AND expira>unixepoch()) AS emPrazo,
 (SELECT count(*) FROM extensao_autorizacoes a WHERE
    a.usuario_id!='h1-leitor' OR a.empresa_id!='h0-a' OR a.papel!='CONSULTA' OR
    a.redirect_uri!='${callbacks[0]}' OR a.scopes_json!='${expectedScopes}' OR
    a.expira>min(a.emitido+90,a.session_expira) OR
    NOT EXISTS (SELECT 1 FROM usuarios_empresas m WHERE m.usuario_id=a.usuario_id AND
        m.empresa_id=a.empresa_id AND m.ativo=1 AND m.versao=a.membership_version AND m.papel=a.papel) OR
    (SELECT count(*) FROM extensao_eventos e WHERE e.autorizacao_id=a.id AND e.acao='AUTORIZADA' AND e.instante=a.emitido)!=1 OR
    (SELECT count(*) FROM extensao_credenciais c WHERE c.autorizacao_id=a.id)!=(a.consumo_id IS NOT NULL)
 ) AS autorizacoesDivergentes,
 (SELECT count(*) FROM extensao_credenciais c JOIN extensao_autorizacoes a ON c.autorizacao_id=a.id WHERE
    a.consumo_id IS NOT c.id OR a.consumido IS NOT c.emitido OR c.expira>min(a.session_expira,c.emitido+3600) OR
    (SELECT count(*) FROM extensao_eventos e WHERE e.autorizacao_id=a.id AND e.credential_id=c.id AND e.acao='EMITIDA' AND e.instante=c.emitido)!=1 OR
    (SELECT count(*) FROM extensao_eventos e WHERE e.autorizacao_id=a.id AND e.credential_id=c.id AND e.acao='REVOGADA' AND e.instante=c.revogado)!=(c.revogado IS NOT NULL)
 ) AS credenciaisDivergentes,
 (SELECT count(*) FROM extensao_eventos) AS eventos`;

export function linkedInventory(ready,p,afterLogin=false){
 const checks=structuredClone(ready);
 const counts=checks.find(t=>t[2]==="CONTAGENS")[1][0];
 check(counts.usuarios===2&&counts.usuarios_empresas===2,"BASE_INESPERADA");
 counts.usuarios++;counts.usuarios_empresas++;
 if(afterLogin){
  // These four tables legitimately change during the sign-in flow. Keep checking
  // the H0 counts of every other table, including all commercial tables.
  const allowed=new Set(["extensao_autorizacoes","extensao_credenciais","extensao_eventos","extensao_limites"]);
  for(const name of allowed){
   check(counts[name]===0,"BASE_INESPERADA");
   delete counts[name];
  }
  const names=Object.keys(counts);
  check(names.every(n=>/^[a-z0-9_]+$/i.test(n)),"TABELA_INVALIDA");
  checks.find(t=>t[2]==="CONTAGENS")[0]="SELECT "+names.map(n=>'(SELECT count(*) FROM "'+n+'") AS "'+n+'"').join(",");
 }
 checks.push([membership(p).confirm,[{total:1}],"VINCULO"]);
 return checks;
}
export function evidence(query,ready,p){
 verify(query,linkedInventory(ready,p,true));
 const rows=query(summary);
 const keys=["autorizacoes","emitidas","revogadas","emPrazo","eventos","autorizacoesDivergentes","credenciaisDivergentes"];
 check(rows.length===1&&keys.every(k=>Number.isSafeInteger(rows[0]?.[k])&&rows[0][k]>=0),"RESUMO_INVALIDO");
 const {autorizacoes,emitidas,revogadas,emPrazo,eventos,autorizacoesDivergentes,credenciaisDivergentes}=rows[0];
 check(!autorizacoesDivergentes&&!credenciaisDivergentes&&eventos===autorizacoes+emitidas+revogadas&&
  revogadas+emPrazo<=emitidas&&emitidas<=autorizacoes,"EVIDENCIA_DIVERGENTE");
 const estado=!autorizacoes?"SEM_CONSENTIMENTO":autorizacoes!==emitidas?"TROCA_PENDENTE":
  emPrazo?"DESCONECTAR":emitidas!==revogadas?"EXPIRADA_SEM_REVOGACAO":"EMISSAO_E_REVOGACAO_CONFIRMADAS";
 return {estado,autorizacoes,emitidas,revogadas,emPrazo,eventos};
}
