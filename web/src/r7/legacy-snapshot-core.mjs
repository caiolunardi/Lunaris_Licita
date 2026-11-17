// F11: snapshot do legado com os 350 campos; PREVIEW APENAS, nunca grava D1.
// Aceita matriz de celulas vindas de um export autenticado das 21 abas.
// Não usa a primeira coluna para detectar presença de linha (Boletos/Fornecedores).
import {LEGACY_FIELD_KEYS} from "./legacy-field-keys.mjs";
const IDS=Object.freeze({
 Boletos:"BoletoID",Compras:"CompraID",Configuracoes:"Chave",
 ContasReceber:"ContaReceberID",ContasRecorrentes:"RecorrenciaID",
 CotacoesPrecos:"CotacaoPrecoID",Empenhos:"EmpenhoID",
 Envios:"EnvioID",Fornecedores:"FornecedorID",
 Historico:"EventoID",ItensCompra:"ItemCompraID",
 ItensEmpenho:"ItemEmpenhoID",ItensEnvio:"ItemEnvioID",
 ItensLicitacao:"ItemLicitacaoID",ItensNotaFiscal:"ItemNotaFiscalID",
 Licitacoes:"LicitacaoID",NotasFiscais:"NotaFiscalID",
 NotificacoesEnvios:"EnvioID",Operacoes:"OperacaoID",
 Orgaos:"OrgaoID",Recebimentos:"RecebimentoID"
});
const KEYS=new Map();
for(const full of LEGACY_FIELD_KEYS){
 const point=full.indexOf(".");
 const tab=full.slice(0,point),key=full.slice(point+1);
 if(!KEYS.has(tab))KEYS.set(tab,new Set());
 KEYS.get(tab).add(key);
}
export const LEGACY_TABS=Object.freeze([...KEYS.keys()].sort());
export const LEGACY_HEADERS=Object.freeze(Object.fromEntries(
 [...KEYS].map(([tab,fields])=>[tab,Object.freeze([...fields].sort())])));
const scalar=v=>v===null||v===undefined||typeof v==="string"||
 typeof v==="number"&&Number.isFinite(v)||typeof v==="boolean";
const empty=v=>v===null||v===undefined||v==="";
const normalize=v=>v===undefined?null:v;
const sha=async(v)=>Array.from(new Uint8Array(await crypto.subtle.digest(
 "SHA-256",new TextEncoder().encode(JSON.stringify(v)))),x=>x.toString(16).padStart(2,"0")).join("");
export async function inspectLegacyWorkbook(book){
 if(!book||typeof book!=="object"||Array.isArray(book)||
  Object.keys(book).sort().join("|")!==LEGACY_TABS.join("|"))
  throw Error("legacy_tabs_mismatch");
 const stats={},rejects=[],rows=[],attachments=[];
 for(const tab of LEGACY_TABS){
  const source=book[tab],expected=KEYS.get(tab);
  if(!source||!Array.isArray(source.headers)||!Array.isArray(source.rows)||
    source.rows.length>200000||source.headers.length!==expected.size||
    new Set(source.headers).size!==source.headers.length||
    source.headers.some(key=>typeof key!=="string"||!expected.has(key)))
   throw Error("legacy_headers_mismatch:"+tab);
  const idIndex=source.headers.indexOf(IDS[tab]);
  if(idIndex<0)throw Error("legacy_identity_field_missing:"+tab);
  let valid=0,linked=0;
  const seen=new Set();
  for(let n=0;n<source.rows.length;n++){
   const cells=source.rows[n];
   if(!Array.isArray(cells)||cells.length>source.headers.length||
     cells.some(v=>!scalar(v)))throw Error("legacy_row_type_invalid:"+tab);
   const normalized=source.headers.map((_,j)=>normalize(cells[j]));
   if(normalized.every(empty))continue;
   const id=normalized[idIndex];
   const key=typeof id==="string"?id.trim():String(id??"");
   if(!key||key.length>256||seen.has(key)){
    rejects.push({tab,line:n+2,reason:seen.has(key)?"duplicate_stable_id":"missing_stable_id"});
   }else{
    seen.add(key);valid++;
    const digest=await sha([tab,source.headers,normalized]);
    rows.push({tab,stableId:key,rowSha256:digest,line:n+2});
   }
   for(let j=0;j<normalized.length;j++){
    const column=source.headers[j],v=normalized[j];
    if((/(URL|Arquivo)$/i.test(column)||column==="Arquivo"||
      column==="ComprovantePagamentoURL")&&typeof v==="string"&&v.trim()){
      linked++;attachments.push({tab,line:n+2,field:column});
    }
   }
  }
  stats[tab]={observed:valid+rejects.filter(r=>r.tab===tab).length,
   valid,quarantined:rejects.filter(r=>r.tab===tab).length,
   attachmentReferences:linked};
 }
 const snapshotDigest=await sha(rows.map(r=>[r.tab,r.stableId,r.rowSha256]).sort(
  (a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));
 return {schemaFields:LEGACY_FIELD_KEYS.length,tabs:LEGACY_TABS.length,
  rows:rows.length,quarantined:rejects.length,attachmentReferences:attachments.length,
  stats,exceptions:rejects,snapshotDigest,sourceMutationCheckRequired:true,
  migrationExecuted:false,notificationHistoryWillNeverBeDispatched:true};
}
