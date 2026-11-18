// F11 — plano puro e reprodutível para importação D1 do legado completo.
// Não toca banco, não envia emails e não copia anexos.
// O Worker só pode enviar as declarações ao D1.batch após aprovação explícita.
import {LEGACY_FIELD_KEYS} from "./legacy-field-keys.mjs";
import {IMPORT_ORDER,LEGACY_PRIMARY_KEY,transformLegacyRow,textValue,
 identifierOrNull} from "./legacy-import-transform.mjs";

const ID=/^[A-Za-z0-9_-]{1,128}$/;
const HEX=/^[a-f0-9]{64}$/;
const LINK=/^(?:https:\/\/|drive:\/\/)[^\s]{1,1900}$/i;
const EMAIL=/^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[a-z]{2,}$/;
const SOURCE_ATTACHMENT_FIELDS=new Set([
 "Arquivo","ArquivoURL","ArquivoPedidoURL","ArquivoNFFornecedorURL",
 "ArquivoEditalURL","ArquivoPropostaURL","ArquivoDespachoURL",
 "ArquivoEntregaURL","ArquivoPDFURL","ArquivoXMLURL",
 "ComprovantePagamentoURL","ComprovanteURL"
]);
// Campos NOT NULL sem DEFAULT no DDL V1: se faltarem, bloquear no preview.
const REQUIRED_PROJECTION_FIELDS=Object.freeze({
 orgaos:["nome"],fornecedores:["nome"],licitacoes:["orgao_id","numero"],
 licitacao_itens:["licitacao_id","numero_item"],
 empenhos:["licitacao_id","orgao_id_escopo","numero"],
 empenho_itens:["empenho_id","licitacao_item_id","licitacao_id_escopo"],
 compras:["empenho_id","fornecedor_id"],
 compra_itens:["compra_id","empenho_item_id","empenho_id_escopo"],
 envios:["empenho_id"],envio_itens:["envio_id","compra_item_id","empenho_id_escopo",
  "quantidade_aceita_mil","quantidade_recusada_mil"],
 notas_fiscais:["empenho_id","orgao_id_escopo"],
 nota_fiscal_itens:["nota_fiscal_id","empenho_item_id","empenho_id_escopo"],
 recorrencias:["beneficiario","categoria_despesa","dia_vencimento","primeiro_vencimento"],
 titulos_pagar:["tipo"],titulo_baixas:["titulo_id","tipo"],
 contas_receber:["nota_fiscal_id","parcela"],
 recebimentos:["conta_receber_id","tipo_movimento","data_credito",
  "valor_recebido_cent","retencao_confirmada_cent"],
 operacoes:["tipo","hash_pedido","estado"],
 eventos_auditoria:["tipo_entidade","entidade_id_texto","acao"],
 notificacoes_envios:["preferencia_id","data_referencia","horario",
  "destinatario_hash","estado"]
});
const hasRequiredValue=v=>v!==null&&v!==undefined&&
 (typeof v!=="string"||v.trim().length>0);

// Chaves primarias D1 sao globais, embora as FKs sejam compostas por empresa.
// Cada ID legado recebe uma identidade deterministica por empresa e aba.
// Referencias originais continuam imutaveis em legado_linhas/migracao_referencias.
const PROJECTION_FKS=Object.freeze({
 licitacoes:{orgao_id:"Orgaos"},
 licitacao_itens:{licitacao_id:"Licitacoes"},
 empenhos:{licitacao_id:"Licitacoes",orgao_id_escopo:"Orgaos"},
 empenho_itens:{empenho_id:"Empenhos",licitacao_item_id:"ItensLicitacao",
  licitacao_id_escopo:"Licitacoes"},
 compras:{empenho_id:"Empenhos",fornecedor_id:"Fornecedores"},
 compra_itens:{compra_id:"Compras",empenho_item_id:"ItensEmpenho",
  empenho_id_escopo:"Empenhos"},
 envios:{empenho_id:"Empenhos"},
 envio_itens:{envio_id:"Envios",compra_item_id:"ItensCompra",
  empenho_id_escopo:"Empenhos"},
 notas_fiscais:{empenho_id:"Empenhos",orgao_id_escopo:"Orgaos"},
 nota_fiscal_itens:{nota_fiscal_id:"NotasFiscais",empenho_item_id:"ItensEmpenho",
  empenho_id_escopo:"Empenhos"},
 titulos_pagar:{compra_id:"Compras",fornecedor_id:"Fornecedores",
  recorrencia_id:"ContasRecorrentes"},
 contas_receber:{nota_fiscal_id:"NotasFiscais"},
 recebimentos:{conta_receber_id:"ContasReceber",estorno_de_id:"Recebimentos"},
 cotacoes_precos:{licitacao_id:"Licitacoes",item_licitacao_id:"ItensLicitacao",
  cotacao_origem_id:"CotacoesPrecos"},
 eventos_auditoria:{licitacao_id:"Licitacoes"}
});
const CRYPTO=async value=>{
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(
  typeof value==="string"?value:JSON.stringify(value)));
 return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,"0")).join("");
};
const clean=x=>typeof x==="string"?x.trim():String(x??"");
const empty=x=>x===null||x===undefined||x==="";
const scalar=x=>empty(x)||typeof x==="string"||typeof x==="boolean"||
 typeof x==="number"&&Number.isFinite(x);
const sql=(table,data)=>{
 // table e colunas vêm SOMENTE de mapeamentos estáticos definidos no código.
 if(!/^[a-z][a-z0-9_]*$/.test(table)||Object.keys(data).some(k=>!/^[a-z][a-z0-9_]*$/.test(k)))
  throw Error("legacy_invalid_static_mapping");
 const columns=Object.keys(data);
 return {sql:"INSERT INTO "+table+" ("+columns.join(",")+") VALUES ("+
  columns.map(()=>"?").join(",")+")",args:columns.map(c=>data[c]??null),table};
};
const sourceRefs=Object.freeze([
 ["Licitacoes","OrgaoID","Orgaos"],
 ["ItensLicitacao","LicitacaoID","Licitacoes"],
 ["Empenhos","LicitacaoID","Licitacoes"],
 ["ItensEmpenho","EmpenhoID","Empenhos"],["ItensEmpenho","ItemLicitacaoID","ItensLicitacao"],
 ["Compras","EmpenhoID","Empenhos"],["Compras","FornecedorID","Fornecedores"],
 ["ItensCompra","CompraID","Compras"],["ItensCompra","ItemEmpenhoID","ItensEmpenho"],
 ["Envios","EmpenhoID","Empenhos"],["ItensEnvio","EnvioID","Envios"],
 ["ItensEnvio","ItemCompraID","ItensCompra"],
 ["NotasFiscais","EmpenhoID","Empenhos"],["ItensNotaFiscal","NotaFiscalID","NotasFiscais"],
 ["ItensNotaFiscal","ItemEmpenhoID","ItensEmpenho"],["Boletos","CompraID","Compras"],
 ["Boletos","FornecedorID","Fornecedores"],["Boletos","RecorrenciaID","ContasRecorrentes"],
 ["ContasReceber","NotaFiscalID","NotasFiscais"],["Recebimentos","ContaReceberID","ContasReceber"],
 ["CotacoesPrecos","LicitacaoID","Licitacoes"],["CotacoesPrecos","ItemLicitacaoID","ItensLicitacao"],
 ["Historico","LicitacaoID","Licitacoes"],
 ["CotacoesPrecos","CotacaoOrigemID","CotacoesPrecos"],
 ["Recebimentos","EstornoDeID","Recebimentos"]
]);
function reject(code,tab,line){return {tab,line,code};}
function columnNames(book){
 const expected=new Map();
 for(const key of LEGACY_FIELD_KEYS){
  const ix=key.indexOf("."),tab=key.slice(0,ix),field=key.slice(ix+1);
  if(!expected.has(tab))expected.set(tab,new Set());
  expected.get(tab).add(field);
 }
 if(!book||typeof book!=="object"||Array.isArray(book)||
  Object.keys(book).sort().join("|")!==[...expected.keys()].sort().join("|"))
  throw Error("legacy_tabs_mismatch");
 if(expected.size!==21||LEGACY_FIELD_KEYS.length!==350)
  throw Error("legacy_field_contract_changed");
 for(const [tab,set] of expected){
  const obj=book[tab];
  if(!obj||!Array.isArray(obj.headers)||!Array.isArray(obj.rows)||
   obj.rows.length>2000||obj.headers.length!==set.size||
   new Set(obj.headers).size!==obj.headers.length||
   obj.headers.some(k=>!set.has(k))||
   !obj.headers.includes(LEGACY_PRIMARY_KEY[tab]))
   throw Error("legacy_headers_mismatch:"+tab);
 }
 return expected;
}
export async function buildLegacyImportPlan(book,{companyId,
 notificationPreferenceId=null}={}){
 if(typeof companyId!=="string"||!ID.test(companyId))
  throw Error("legacy_company_id_required");
 columnNames(book);
 const issues=[],warnings=[],all=[],ids=new Map(),attachmentRefs=[];
 // Um lote grande requer importador paginado e nova homologação.
 const MAX_ROWS=750;
 for(const tab of IMPORT_ORDER){
  const obj=book[tab],set=new Set(),list=[],idColumn=obj.headers.indexOf(LEGACY_PRIMARY_KEY[tab]);
  for(let at=0;at<obj.rows.length;at++){
   const source=obj.rows[at],line=source?.line??at+2;
   const values=Array.isArray(source)?source:source?.values;
   if(!Array.isArray(values)||values.length>obj.headers.length||
      values.some(v=>!scalar(v))||!Number.isSafeInteger(line)||line<2){
    issues.push(reject("row_shape_invalid",tab,line));continue;
   }
   const full=obj.headers.map((_,i)=>values[i]??null);
   if(full.every(empty))continue;
   const id=clean(full[idColumn]);
   if(!id||id.length>256){issues.push(reject("missing_stable_id",tab,line));continue;}
   if(set.has(id)){issues.push(reject("duplicate_stable_id",tab,line));continue;}
   set.add(id);
   if(all.length>=MAX_ROWS){
    issues.push(reject("snapshot_exceeds_atomic_import_limit",tab,line));
    continue;
   }
   const row=Object.fromEntries(obj.headers.map((c,i)=>[c,full[i]]));
   const hash=await CRYPTO([tab,obj.headers,full]);
   const record={tab,id,line,row,hash,headers:obj.headers,values:full,
    originalSha256:source?.rowSha256||null};
   list.push(record);all.push(record);
   for(const [field,value] of Object.entries(row)){
    if(!SOURCE_ATTACHMENT_FIELDS.has(field)||empty(value))continue;
    if(typeof value!=="string"||!LINK.test(value.trim())){
     issues.push(reject("attachment_locator_invalid",tab,line));continue;
    }
    attachmentRefs.push({tab,id,line,field,url:value.trim()});
   }
  }
  ids.set(tab,set);
 }
 for(const [tab,col,target] of sourceRefs){
  for(const record of all.filter(x=>x.tab===tab)){
   const value=record.row[col];if(empty(value))continue;
   if(!ids.get(target)?.has(clean(value)))
    issues.push(reject("unresolved_fk_"+col,tab,record.line));
  }
 }
 const sourceIndex=new Map(IMPORT_ORDER.map(t=>[t,new Map(
  all.filter(r=>r.tab===t).map(r=>[r.id,r.row]))]));
 // Checagem cruzada dos escopos das FK compostas: não aceitar IDs
 // individualmente válidos que pertençam a empenhos/licitações diferentes.
 for(const [tab,parentType,parentCol,childType,childCol,scopeCol] of [
  ["ItensEmpenho","Empenhos","EmpenhoID","ItensLicitacao","ItemLicitacaoID","LicitacaoID"],
  ["ItensCompra","Compras","CompraID","ItensEmpenho","ItemEmpenhoID","EmpenhoID"],
  ["ItensNotaFiscal","NotasFiscais","NotaFiscalID","ItensEmpenho","ItemEmpenhoID","EmpenhoID"]
 ]){
  for(const rec of all.filter(r=>r.tab===tab)){
   const parent=sourceIndex.get(parentType)?.get(clean(rec.row[parentCol]));
   const child=sourceIndex.get(childType)?.get(clean(rec.row[childCol]));
   if(parent&&child&&clean(parent[scopeCol])!==clean(child[scopeCol]))
    issues.push(reject("cross_scope_mismatch",tab,rec.line));
  }
 }
 // A mesma fonte pode existir em empresas diferentes: nunca usar o ID bruto
 // como PK global do D1. A chave independe do snapshot e evita colisao entre abas.
 const destinationIds=new Map(IMPORT_ORDER.map(tab=>[tab,new Map()]));
 for(const rec of all){
  if(rec.tab==="Configuracoes")continue; // configuracoes so sao arquivadas
  const id="f11_"+(await CRYPTO(["f11-d1-tenant-id-v2",companyId,rec.tab,rec.id])).slice(0,60);
  destinationIds.get(rec.tab).set(rec.id,id);
 }
 const destinationId=(tab,sourceId)=>{
  if(empty(sourceId))return null;
  const target=destinationIds.get(tab)?.get(clean(sourceId));
  if(!target)throw Error("legacy_target_id_unresolved:"+tab);
  return target;
 };
 const fingerprint=await CRYPTO(all.map(r=>[r.tab,r.id,r.hash]).sort(
  (a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));
 const lotId="l"+(await CRYPTO("f11|"+companyId+"|"+fingerprint)).slice(0,62);
 const snapshotId="planilha-"+fingerprint.slice(0,40);
 // Contar apenas as linhas com conteudo.
 const totals=Object.fromEntries(IMPORT_ORDER.map(t=>[
  t,all.filter(record=>record.tab===t).length
 ]));
 const domain={},statements=[],financial={titles:0,paymentsRecognized:0,
  paymentsReview:0,totalNominalCent:0,totalRecognizedPaidCent:0};
 let nominalSum=0n,paidSum=0n;
 const put=(table,data)=>{statements.push(sql(table,data));domain[table]=(domain[table]||0)+1;};
 // O mesmo lote não pode ser aplicado duas vezes nem substituir dados nativos.
 put("lotes_migracao",{id:lotId,empresa_id:companyId,origem_snapshot:snapshotId,
  hash_origem:fingerprint,versao_mapeamento:"f11-legacy-v2-tenant-ids",estado:"CONFERENCIA",
  origem_dado:"NATIVO",conferencia:"PENDENTE"});
 const notificationCount=totals.NotificacoesEnvios;
 const defaultPref="legacy-pref-"+(await CRYPTO("pref:"+companyId)).slice(0,40);
 const prefId=notificationPreferenceId??defaultPref;
 if(notificationCount&&(!ID.test(prefId)||prefId.length>128))
  issues.push(reject("invalid_notification_preference","NotificacoesEnvios",0));
 if(notificationCount&&!notificationPreferenceId)
  put("notificacoes_preferencias",{id:prefId,empresa_id:companyId,ativo:0,
   dias_semana_json:"[]",horarios_json:"[]",quantidade_proximos:5,
   origem_dado:"LEGADO",conferencia:"PENDENTE"});
 // Preservação dos 350 campos em cada linha, inclusive campos sem equivalente no D1.
 for(const record of all){
  const id="legacy_"+(await CRYPTO([lotId,record.tab,record.id])).slice(0,56);
  record.ledgerId=id;
  put("legado_linhas",{id,empresa_id:companyId,lote_id:lotId,aba:record.tab,
   id_origem:record.id,linha_planilha:record.line,sha256:record.hash,
   dados_json:JSON.stringify({headers:record.headers,values:record.values,
    sourceRowSha256:HEX.test(record.originalSha256||"")?record.originalSha256:null}),
   estado:record.tab==="Configuracoes"?"ARQUIVADO":"IMPORTADO",
   id_destino:record.tab==="Configuracoes"?null:destinationId(record.tab,record.id)});
 }
 const notificationSlots=new Set();
 for(const tab of IMPORT_ORDER){
  // Auto-FKs: processar primeiro recibos originais / cotações de origem.
  const records=all.filter(x=>x.tab===tab);
  const depend=tab==="Recebimentos"?"EstornoDeID":
   tab==="CotacoesPrecos"?"CotacaoOrigemID":null;
  const ordered=[],waiting=[...records],applied=new Set();
  if(depend){
   while(waiting.length){
    const ix=waiting.findIndex(r=>!r.row[depend]||
     !sourceIndex.get(tab)?.has(clean(r.row[depend]))||
     applied.has(clean(r.row[depend])));
    if(ix<0){issues.push(reject("cyclic_self_reference",tab,0));break;}
    const record=waiting.splice(ix,1)[0];ordered.push(record);applied.add(record.id);
   }
  }else ordered.push(...waiting);
  for(const rec of ordered){
   let projection;
   try{projection=transformLegacyRow(tab,rec.row,companyId,rec.hash,sourceIndex);}
   catch(e){issues.push(reject(String(e.message||"conversion_failed").slice(0,120),
    tab,rec.line));continue;}
   if(projection.table){
    if(projection.historical){
     const email=textValue(rec.row.Destinatario)?.toLowerCase();
     if(!EMAIL.test(email||"")){
      issues.push(reject("historical_recipient_invalid",tab,rec.line));continue;
     }
     projection.data.destinatario_hash=await CRYPTO("f11-historico:"+companyId+":"+email);
     projection.data.preferencia_id=prefId;
     // UNIQUE(preferencia_id,data_referencia,horario,destinatario_hash) D1.
     const slot=JSON.stringify([prefId,projection.data.data_referencia,
      projection.data.horario,projection.data.destinatario_hash]);
     if(notificationSlots.has(slot)){
      issues.push(reject("duplicate_historical_notification_slot",tab,rec.line));
      continue;
     }
     notificationSlots.add(slot);
    }
    // Remapear TODAS as FK tipadas, inclusive escopos compostos e auto-FKs,
    // antes da validacao e de qualquer INSERT.
    try{
     const fks=PROJECTION_FKS[projection.table]||{};
     for(const [field,targetTab] of Object.entries(fks))
      projection.data[field]=destinationId(targetTab,projection.data[field]);
     projection.data.id=destinationId(rec.tab,rec.id);
    }catch(e){
     issues.push(reject(String(e.message||"legacy_target_id_unresolved"),
      tab,rec.line));continue;
    }
    const required=REQUIRED_PROJECTION_FIELDS[projection.table]||[];
    const absent=required.find(field=>!hasRequiredValue(projection.data[field]));
    if(absent){
     issues.push(reject("schema_required_null_"+absent,tab,rec.line));
     continue;
    }
    put(projection.table,projection.data);
   }
   if(projection.paid){
    financial.titles++;
    if(!Number.isSafeInteger(projection.data.valor_nominal_cent)||
     projection.data.valor_nominal_cent<=0)
     issues.push(reject("unreconcilable_nominal_value",tab,rec.line));
    else nominalSum+=BigInt(projection.data.valor_nominal_cent);
    if(projection.paid.flag){
     if(!projection.paid.valid) {
      financial.paymentsReview++;
      warnings.push(reject("paid_without_complete_date_and_amount",tab,rec.line));
     }else{
      financial.paymentsRecognized++;
      paidSum+=BigInt(projection.paid.cent);
      put("titulo_baixas",{id:"baixa_"+(await CRYPTO([companyId,rec.id,"QUITACAO"])).slice(0,56),
       empresa_id:companyId,titulo_id:destinationId("Boletos",rec.id),tipo:"QUITACAO",
       data_pagamento:projection.paid.date,valor_pago_cent:projection.paid.cent,
       origem_dado:"LEGADO",conferencia:"PENDENTE"});
     }
    }
   }
   put("migracao_referencias",{id:"ref_"+(await CRYPTO([lotId,rec.tab,rec.id])).slice(0,60),
    empresa_id:companyId,lote_id:lotId,tipo_origem:tab,
    id_origem_estavel:rec.id,
    id_destino:projection.archived?rec.id:destinationId(rec.tab,rec.id),
    hash_linha:rec.hash,
    estado:projection.archived?"PENDENTE":"MIGRADO",
    origem_dado:"NATIVO",conferencia:"PENDENTE"});
  }
 }
 for(const total of [nominalSum,paidSum]){
  if(total>BigInt(Number.MAX_SAFE_INTEGER)||total<0n)
   issues.push(reject("financial_total_out_of_safe_range","Boletos",0));
 }
 financial.totalNominalCent=nominalSum<=BigInt(Number.MAX_SAFE_INTEGER)?
  Number(nominalSum):null;
 financial.totalRecognizedPaidCent=paidSum<=BigInt(Number.MAX_SAFE_INTEGER)?
  Number(paidSum):null;
 for(const a of attachmentRefs){
  const hash=await CRYPTO([lotId,a.tab,a.id,a.field]);
  put("legado_anexos_pendentes",{id:"a"+hash.slice(0,60),empresa_id:companyId,
   lote_id:lotId,aba:a.tab,id_origem:a.id,campo:a.field,
   localizador_original:a.url,estado:"PENDENTE"});
  put("migracao_itens",{id:"i"+hash.slice(0,60),empresa_id:companyId,
   lote_id:lotId,entidade_tipo:"DOCUMENTO_LEGADO",
   hash_origem:await CRYPTO(a.url),estado:"PENDENTE",
   origem_dado:"NATIVO",conferencia:"PENDENTE"});
 }
 return {companyId,lotId,snapshotId,fingerprint,
  summary:{tabs:IMPORT_ORDER.length,fields:LEGACY_FIELD_KEYS.length,records:all.length,
   attachmentsPending:attachmentRefs.length,domain,sourceCounts:totals,
   financial,issues,warnings,blocked:issues.length>0,
   sendEmail:false,migrationExecuted:false},
  statements};
}
