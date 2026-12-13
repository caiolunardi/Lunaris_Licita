// First-party PNCP import. Company and ACL are always derived from the authenticated actor.
import {parsePncpId,previewPncp} from "../../src/extension/pncp.mjs";
import {identityKey,urlContractDetail} from "../../src/pncp/endpoints.mjs";
import {requireEntityPermission} from "../../src/r7/iam.mjs";
import {sha256} from "../../src/extension/crypto.mjs";
import {bad,body} from "../../src/extension/http.mjs";
import {prepareSelectedDocuments} from "../../src/extension/document-preflight.mjs";
import {urlContractFiles,urlContractItemCount,urlContractItems} from "../../src/pncp/endpoints.mjs";
const normalize=s=>s.normalize("NFKD").replace(/\p{M}/gu,"").replace(/\s+/g," ").toLocaleLowerCase("pt-BR").trim();
const uuid=()=>crypto.randomUUID();
const must=(ok,code="invalid_pncp_request")=>{if(!ok)throw bad(code,400);};
export function canonical(raw){
 const id=parsePncpId(raw);
 const pncpId=id.cnpj+"-1-"+String(id.sequencial).padStart(6,"0")+"/"+id.ano;
 return {id,pncpId,key:identityKey(id)};
}
export async function existing(db,actor,p){
 const company=actor.companyId;
 const {results}=await db.prepare("SELECT licitacao_id id FROM licitacao_referencias_externas WHERE empresa_id=? AND provedor='PNCP' AND referencia_externa IN (?,?,?) LIMIT 2")
  .bind(company,p.key,p.pncpId,p.id.numeroControlePncp).all();
 if(!results.length)return null;
 if(results.length!==1||!results[0].id)throw bad("reference_unconfirmed",409);
 for(const action of ["READ","WRITE"])await requireEntityPermission(db,actor,company,"LICITACAO",results[0].id,action);
 return results[0].id;
}
// Bind the consent to the reviewed fields, excluding request timestamps.
// Catalog order is immaterial. A changed title, active flag or URL requires a new preview.
export function catalogDigest(preview){
 const rows=preview.contratacao.documentos.map(d=>JSON.stringify(d)).sort();
 return sha256(JSON.stringify([preview.cobertura.arquivos,rows]));
}
export async function reviewDigest(preview,current){
 const {documentos,...tender}=preview.contratacao;
 return sha256(JSON.stringify([current,tender,preview.cobertura.itens,await catalogDigest(preview)]));
}
export function itemIssue(preview){
 const items=preview.contratacao.itens;
 if(items.length>500)return "site_item_limit";
 if(preview.cobertura.itens!=="completa"||preview.cobertura.quantidadeItensFonte!==items.length||
   new Set(items.map(i=>i.numeroItem)).size!==items.length)return "incomplete_items";
 return null;
}
// The site refuses to open a detail page above 100 active document links.
// Count new identities only: replay and versioning consume no extra link.
export async function checkDocumentRoom(db,actor,item,lid,selection){
 if(!lid||!selection.length)return;
 const row=await db.prepare(`SELECT
  (SELECT count(*) FROM documento_vinculos WHERE empresa_id=? AND licitacao_id=? AND ativo=1) AS total,
  (SELECT count(*) FROM pncp_document_identities WHERE empresa_id=? AND licitacao_id=? AND identidade=?
    AND sequencial IN (SELECT value FROM json_each(?))) AS known`)
  .bind(actor.companyId,lid,actor.companyId,lid,item.key,JSON.stringify(selection)).first();
 if(!row||row.total+selection.length-row.known>100)throw bad("site_document_limit",409);
}
export async function importTender(db,input,authorize,send,review){
 must(input&&Object.keys(input).sort().join()==="pncpId,sequenciais"&&Array.isArray(input.sequenciais)&&input.sequenciais.length<=20);
 const p=canonical(input.pncpId),a=await authorize();
 const company=a.companyId;
 must(company&&["OPERADOR","ADMIN"].includes(a.role));
 const old=await existing(db,a,p);
 const reply=(id,already)=>({pncpId:p.pncpId,licitacaoId:id,estado:already?"JA_CADASTRADA":"CADASTRADA"});

 let raw;
 const transport=publicTransport(send,[p]);
 const preview=await previewPncp({pncpId:p.pncpId},{pncpFetch:async(url,opt)=>{
  const res=await transport(url,opt);
  if(!old&&url===urlContractDetail(p.id).url&&res.ok)raw=res.clone();
  return res;
 }});
 if(!old&&itemIssue(preview))throw bad(itemIssue(preview),409);
 if(await reviewDigest(preview,old)!==review)throw bad("preview_changed",409);
 if(input.sequenciais.length)prepareSelectedDocuments(preview,{pncpId:p.pncpId,sequenciais:input.sequenciais});
 if(old){
  await checkDocumentRoom(db,a,p,old,input.sequenciais);
  return reply(old,true);
 }
 const tenant=(await sha256(company)).slice(0,24);
 const c=preview.contratacao,ref=uuid(),op=uuid(),org="org-"+tenant+"-"+p.id.cnpj+"-"+(c.unidadeCompradora.codigoUnidade||"0");
 const lid="PNCP-"+tenant+"-"+p.id.cnpj+"-"+p.id.ano+"-"+p.id.sequencial;
 if(!raw)throw bad("pncp_unavailable",503);
 const official=await raw.text(),digest=await sha256(official);
 must(c.orgao.razaoSocial&&c.identidade.numeroCompra&&/^org-[0-9a-f]{24}-\d{14}-[a-zA-Z0-9_-]{1,30}$/.test(org),"invalid_tender");
 const q=(sql,...values)=>db.prepare(sql).bind(...values);
 const now=new Date().toISOString(),url="https://pncp.gov.br/app/editais/"+p.id.cnpj+"/"+p.id.ano+"/"+p.id.sequencial;
 const matches=await q("SELECT id FROM orgaos WHERE empresa_id=? AND cnpj=? AND coalesce(uasg,'')=coalesce(?,'') AND ativo=1 LIMIT 2",company,p.id.cnpj,c.unidadeCompradora.codigoUnidade).all();
 if(matches.results.length>1)throw bad("ambiguous_agency",409);
 const agency=matches.results[0]?.id||org;
 const batch=[
  q("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,criado_em,origem_dado,conferencia) VALUES(?,?,'VINCULAR_REFERENCIA_EXTERNA',?,?,'CONCLUIDA',?,'NATIVO','VALIDADO')",op,company,digest,a.userId,now),
  ...(!matches.results.length?[q("INSERT INTO orgaos(id,empresa_id,nome,nome_normalizado,cnpj,uasg,criado_em,operacao_id,conferencia) VALUES(?,?,?,?,?,?,?,?,'VALIDADO')",org,company,c.orgao.razaoSocial,normalize(c.orgao.razaoSocial+" "+(c.unidadeCompradora.codigoUnidade||p.id.cnpj)),p.id.cnpj,c.unidadeCompradora.codigoUnidade,now,op)]:[]),
  q("INSERT INTO licitacoes(id,empresa_id,orgao_id,numero,numero_normalizado,ano,modalidade,objeto,portal,url_processo,limite_proposta_em,decisao_participacao,situacao_participacao,criado_em,operacao_id,conferencia) VALUES(?,?,?,?,?,?,?,?,'PNCP',?,?,'PENDENTE','EM_ANALISE',?,?,'VALIDADO')",lid,company,agency,c.identidade.numeroCompra,normalize(c.identidade.numeroCompra),p.id.ano,c.modalidadeNome,c.objeto,url,c.prazos.encerramentoRecebimentoPropostas.iso,now,op),
  q("INSERT INTO licitacao_referencias_externas(id,empresa_id,provedor,referencia_externa,modo_captura) VALUES(?,?,'PNCP',?,'API')",ref,company,p.pncpId),
  q("INSERT INTO licitacao_capturas_externas(id,empresa_id,referencia_id,revisao,chave_idempotencia,payload_bruto_json,hash_bruto_sha256,normalizado_json,normalizador_versao,fonte_url) VALUES(?,?,?,1,?,?,?,?,?,?)",uuid(),company,ref,p.key,official,digest,JSON.stringify(c),preview.fonte.versaoNormalizador,urlContractDetail(p.id).url),
  q("UPDATE licitacao_referencias_externas SET licitacao_id=?,vinculada_por_operacao_id=? WHERE id=? AND empresa_id=?",lid,op,ref,company)
 ];
 // Keep bind counts independent of the number of items.
 for(let i=0;i<c.itens.length;i+=40){
  const values=c.itens.slice(i,i+40).map(it=>[uuid(),it.numeroItem,it.descricao,it.unidadeMedida,it.quantidadeMil,it.orcamentoSigiloso?null:it.valorUnitarioEstimadoCent,it.loteIdExterno?.split("#lote:")[1]||null]);
  batch.push(q(`INSERT INTO licitacao_itens(id,empresa_id,licitacao_id,numero_item,numero_item_normalizado,lote,lote_normalizado,descricao_exigida,unidade,quantidade_prevista_mil,valor_referencia_unit_cent,resultado,criado_em,operacao_id,conferencia)
    SELECT value->>0,?,?,value->>1,CAST(value->>1 AS TEXT),value->>6,value->>6,value->>2,value->>3,value->>4,value->>5,'PENDENTE',?,?,'VALIDADO' FROM json_each(?)`,company,lid,now,op,JSON.stringify(values)));
 }
 const live=await authorize();
 if(live.credentialId!==a.credentialId||live.companyId!==company||live.userId!==a.userId)throw bad("forbidden",403);
 try{await db.batch(batch);}
 catch(e){
  const found=await existing(db,await authorize(),p);
  if(found)return reply(found,true);
  throw e;
 }
 return reply(await existing(db,await authorize(),p),false);
}
export function publicTransport(send,allowed,sequence=null){
 const urls=new Set(),pdfs=new Set();
 for(const entry of allowed){
  const p=parsePncpId(entry.pncpId);
  for(const make of [urlContractDetail,urlContractFiles,urlContractItemCount])urls.add(make(p).url);
  for(let page=1;page<=28;page++)urls.add(urlContractItems(p,page,50).url);
  if(Number.isSafeInteger(sequence)&&sequence>0){
   const file=urlContractFiles(p).url+"/"+sequence;
   pdfs.add(file);pdfs.add(file.replace("/api/pncp/v1/","/pncp-api/v1/"));
  }
 }
 return guarded(send,urls,pdfs);
}
// Reject malformed list envelopes before the general PNCP normalizer can
// turn one into zero documents or use the row position as an item number.
// Keep the same byte ceiling as previewPncp, including chunked responses.
async function validateList(r,items){
 let data;
 try{data=await body(r,"application/json",512000);}
 catch{return new Response(null,{status:422});}
 const list=Array.isArray(data)?data:["data","itens","items","arquivos"].map(k=>data?.[k]).find(Array.isArray);
 const field=items?"numeroItem":"sequencialDocumento";
 if(!list||list.some(x=>!x||typeof x!=="object"||Array.isArray(x)||
  !["string","number"].includes(typeof x[field])||!/^\d+$/.test(String(x[field]))||
  !Number.isSafeInteger(Number(x[field]))||Number(x[field])<1))
  return new Response(null,{status:422});
 return Response.json(data);
}
function guarded(send,urls,pdfs=new Set()){
 return async(raw,opts={})=>{
  const u=new URL(raw),binary=pdfs.has(u.href);
  if((!binary&&!urls.has(u.href))||opts.method!=="GET"||opts.redirect!=="manual"||
   (opts.credentials!==undefined&&opts.credentials!=="omit"))throw bad("source_not_approved",403);
  const r=await send(u.href,{method:"GET",redirect:"manual",credentials:"omit",cache:"no-store",
   referrerPolicy:"no-referrer",signal:opts.signal,headers:{accept:binary?"application/pdf":"application/json"}});
  if(r.redirected||r.status>=300&&r.status<400)throw bad("source_unavailable",503);
  if(!binary&&r.ok&&r.status!==204&&/\/(arquivos|itens)$/.test(u.pathname)){
   if(r.status!==200){await r.body?.cancel();return new Response(null,{status:422});}
   return validateList(r,u.pathname.endsWith("/itens"));
  }
  return r;
 };
}
