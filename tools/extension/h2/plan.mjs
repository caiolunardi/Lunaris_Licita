import {check,hash,root} from "../h0/plan.mjs";
import {config,singleVersion} from "../h1/plan.mjs";
import {pinnedVersion} from "../h1/access-resume.mjs";
import {HML_API} from "../../../web/hml/shared.mjs";
import {join} from "node:path";

export const digest=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
export function settings(kind,id,uuid,p){
 check(["auth","api","check","h2"].includes(kind),"ALVO_INVALIDO");
 const cfg=config(kind==="auth"?"auth":"api",id,uuid,p);
 if(kind==="check"||kind==="h2")cfg.main=join(root,"web","hml",kind==="check"?"h1-check.mjs":"h2-api.mjs");
 return cfg;
}
// Hash of the deployed H2 API version as verified by the operator on 13/12.
// An expansion appends exactly one release to that specific H2 history.
export const previousH2="f3cf4164852047a13a8bcd60d168f1bc0d1f71cc1067e7c0ae45194172af1a06";
export function history(kind,items,receipts){
 check(["api","auth"].includes(kind)&&receipts.length>=1&&receipts.length<=(kind==="api"?(receipts[2]===previousH2?4:3):1)&&
  receipts.every(digest)&&Array.isArray(items)&&items.length===1+receipts.length,"HISTORICO_DIVERGENTE");
 const sorted=[...items].sort((a,b)=>Date.parse(a.created_on)-Date.parse(b.created_on));
 const ids=sorted.map(d=>singleVersion([d]));
 pinnedVersion(kind==="api"?"edge":"auth",ids[0]);
 check(new Set(ids).size===ids.length&&receipts.every((pin,i)=>hash(ids[i+1])===pin&&
    Date.parse(sorted[i].created_on)<Date.parse(sorted[i+1].created_on)),"RECIBO_DIVERGENTE");
 return ids.at(-1);
}
export function bindings(kind,data,uuid){
 const b=data?.resources?.bindings;
 check(Array.isArray(b)&&b.some(x=>x.name==="HML_DB"&&x.type==="d1"&&(x.database_id??x.id)===uuid&&
  (x.id===undefined||x.id===uuid)),"VINCULO_D1");
 const names=kind==="auth"?["ACCESS_AUD","ACCESS_TEAM_DOMAIN","EXTENSION_CONSENT_SECRET","HML_DB","HML_STAGE"]:
  ["EXCHANGE_LIMIT","HML_DB","HML_STAGE"];
 check(b.map(x=>x.name).sort().join()===names.join(),"VINCULOS_DIVERGENTES");
 if(kind==="auth")check(b.some(x=>x.name==="EXTENSION_CONSENT_SECRET"&&x.type==="secret_text"),"VINCULO_AUTH");
 else check(b.some(x=>x.name==="EXCHANGE_LIMIT"&&x.type==="ratelimit"&&String(x.namespace_id)==="16403"&&
   x.simple?.limit===20&&x.simple?.period===60),"LIMITE_DIVERGENTE");
}
export function closed(result,initial){
 check(result.estado==="EMISSAO_E_REVOGACAO_CONFIRMADAS"&&result.emitidas===(initial?2:result.autorizacoes)&&
  result.autorizacoes===result.revogadas&&result.emitidas===result.revogadas&&result.emPrazo===0&&
  result.eventos===3*result.emitidas&&result.emitidas>=2,"CICLOS_DIVERGENTES");
}
const base=HML_API+"/api/v1/extension/";
const options={credentials:"omit",redirect:"manual"};
export async function proof(send,key){
 check(digest(key),"CHAVE_INVALIDA");
 const r=await send(base+"me",{...options,headers:{"x-licita-check":key}});
 check(r.status===401&&(await r.json()).error==="bearer_required","H1_RESPOSTA_INESPERADA");
 const answer=r.headers.get("x-licita-proof");
 check(answer!=="failed","AUTOTESTE_RECUSADO");
 check(answer===hash("h1-ok:"+key),"PROVA_AUSENTE");
}
export async function smokeH2(send){
 for(const [path,method,status,error] of [
  ["me","GET",401,"bearer_required"],["me","POST",405,"method_not_allowed"],
  ...["compras/resolve","pncp/status","pncp/preview"].map(p=>[p,"POST",401,"bearer_required"]),
  ...["import","documents-import","documents-reconcile","documents-status","documents-pending","documents-abandon"]
   .map(p=>["pncp/"+p,"POST",404,"unknown_route"])]){
  const r=await send(base+path,{...options,method});
  check(r.status===status&&(await r.json()).error===error,"H2_RESPOSTA_INESPERADA");
 }
}

// These three counters prove authenticated attempts only, never portal success.
export function attempts(query){
 const flags=[["compras","compras:resolve"],["status","pncp:status"],["anexos","pncp:preview"]];
 const fields=flags.map(([name,op])=>{
  const k=hash(JSON.stringify([op,["h1-leitor","h0-a"]]));
  return "EXISTS(SELECT 1 FROM extensao_limites WHERE chave='"+k+"' AND total>0) AS "+name;
 });
 const result=query("SELECT "+fields.join(","));
 check(result.length===1&&flags.every(([name])=>[0,1].includes(result[0][name])),"CONTADORES_INVALIDOS");
 return Object.fromEntries(flags.map(([name])=>[name,result[0][name]===1]));
}

// The old H2 counters can already be positive. Require a new preview attempt
// in the current or a later rate window, without persisting any tender ID.
export function previewCount(query){
 const key=hash(JSON.stringify(["pncp:preview",["h1-leitor","h0-a"]]));
 const rows=query("SELECT janela,total FROM extensao_limites WHERE chave='"+key+"'");
 check(Array.isArray(rows)&&rows.length<=1,"CONTADORES_INVALIDOS");
 if(!rows.length)return {janela:0,total:0};
 const {janela,total}=rows[0];
 check(Number.isSafeInteger(janela)&&janela>0&&Number.isSafeInteger(total)&&total>0,"CONTADORES_INVALIDOS");
 return {janela,total};
}
export function validatePreview(prior){
 check(Number.isSafeInteger(prior?.janela)&&prior.janela>=0&&Number.isSafeInteger(prior.total)&&prior.total>=0,"RECIBO_PNCP");
}
export function freshPreview(current,prior){
 validatePreview(prior);
 return current.janela>prior.janela||current.janela===prior.janela&&current.total>prior.total;
}
