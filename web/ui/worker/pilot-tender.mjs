// First-party PNCP import. Company and ACL are always derived from the authenticated actor.
import {parsePncpId,previewPncp} from "../../src/extension/pncp.mjs";
import {identityKey,urlContractDetail,urlContractSearch,urlRecentPublications,RECENT_MODALITIES} from "../../src/pncp/endpoints.mjs";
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
// A tender typed by hand (or migrated) before the import has no PNCP reference. Offer the
// link only for one unambiguous record: same agency CNPJ and buying unit, year, number and
// kind of procedure. Anything else stays a new record; the person confirms on the preview.
const words=v=>normalize(String(v||"").replace(/[^\p{L}\p{N}]+/gu," "));
const digits=v=>{const m=/^\D*0*(\d+)(?:\s*\/\s*(\d{4}))?\D*$/.exec(String(v||""));return m?m[1]:null;};
export async function candidate(db,actor,p,c){
 const number=digits(c.identidade.numeroCompra);
 if(!number)return null;
 const {results}=await db.prepare(`SELECT l.id,l.numero,l.ano,l.modalidade,o.nome FROM licitacoes l
  JOIN orgaos o ON o.id=l.orgao_id AND o.empresa_id=l.empresa_id
  WHERE l.empresa_id=? AND l.ano=? AND (l.origem_dado='NATIVO' OR l.conferencia='VALIDADO')
  AND replace(replace(replace(o.cnpj,'.',''),'/',''),'-','')=? AND coalesce(o.uasg,'') IN ('',?)
  AND NOT EXISTS(SELECT 1 FROM licitacao_referencias_externas r WHERE r.empresa_id=l.empresa_id AND r.licitacao_id=l.id AND r.provedor='PNCP')
  ORDER BY l.id LIMIT 200`).bind(actor.companyId,p.id.ano,p.id.cnpj,c.unidadeCompradora.codigoUnidade||"").all();
 const kind=words(c.modalidadeNome).split(" ")[0];
 const found=results.filter(r=>digits(r.numero)===number&&(!r.modalidade||!kind||words(r.modalidade).split(" ")[0]===kind));
 if(found.length!==1)return null;
 for(const action of ["READ","WRITE"])try{await requireEntityPermission(db,actor,actor.companyId,"LICITACAO",found[0].id,action);}catch{return null;}
 return {id:found[0].id,label:[found[0].modalidade,found[0].numero+"/"+found[0].ano,found[0].nome].filter(Boolean).join(" · ")};
}
// Bind the consent to what the person reviewed on the preview. Request timestamps, source
// revision dates and files that were not selected do not invalidate a confirmation.
export function tenderDigest(preview){
 const c=preview.contratacao,at=d=>d?.iso??d?.bruto??null;
 return sha256(JSON.stringify([c.identidade.numeroControlePncp,c.identidade.numeroCompra,c.orgao.razaoSocial,c.unidadeCompradora.codigoUnidade,
  c.modalidadeNome,c.situacaoNome,c.objeto,at(c.prazos.inicioRecebimentoPropostas),at(c.prazos.encerramentoRecebimentoPropostas),
  c.valorTotalEstimadoCent,preview.cobertura.itens,c.itens.map(i=>[i.numeroItem,i.descricao,i.unidadeMedida,i.quantidade.decimal,
   i.valorUnitarioEstimado.decimal,i.orcamentoSigiloso,i.loteIdExterno])]));
}
export const reviewDigest=async(preview,current,link)=>sha256(JSON.stringify([current,link??null,await tenderDigest(preview)]));
// One mark per file: a retitled, replaced or withdrawn file affects that file only.
export async function documentMark(d){
 return (await sha256(JSON.stringify([d.sequencialDocumento,d.titulo,d.tipoId,d.ativo,d.urlOficial,d.dataPublicacao?.bruto??null]))).slice(0,16);
}
export async function sameDocument(preview,n,mark){
 const found=preview.contratacao.documentos.filter(d=>d.sequencialDocumento===n);
 return found.length===1&&!!mark&&await documentMark(found[0])===mark;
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
export async function importTender(db,input,authorize,send,{review,marks}){
 must(input&&Object.keys(input).sort().join()==="pncpId,sequenciais"&&Array.isArray(input.sequenciais)&&input.sequenciais.length<=20);
 const p=canonical(input.pncpId),a=await authorize();
 const company=a.companyId;
 must(company&&["OPERADOR","ADMIN"].includes(a.role));
 const old=await existing(db,a,p);
 const reply=(id,already)=>({pncpId:p.pncpId,licitacaoId:id,estado:already?"JA_CADASTRADA":"CADASTRADA"});

 let raw,source;
 const transport=publicTransport(send,[p]);
 const preview=await previewPncp({pncpId:p.pncpId},{pncpFetch:async(url,opt)=>{
  const res=await transport(url,opt);
  if(!old&&res.status===200&&!/\/(arquivos|itens|itens\/quantidade)$/.test(new URL(url).pathname)){raw=res.clone();source=url;}
  return res;
 },searchFallback:true});
 const link=old?null:await candidate(db,a,p,preview.contratacao);
 if(!old&&!link&&itemIssue(preview))throw bad(itemIssue(preview),409);
 if(await reviewDigest(preview,old,link?.id)!==review)throw bad("preview_changed",409);
 for(const n of input.sequenciais)if(!await sameDocument(preview,n,marks[n]))throw bad("preview_changed",409);
 if(input.sequenciais.length)prepareSelectedDocuments(preview,{pncpId:p.pncpId,sequenciais:input.sequenciais});
 if(old||link)await checkDocumentRoom(db,a,p,old||link.id,input.sequenciais);
 if(old)return reply(old,true);
 const tenant=(await sha256(company)).slice(0,24);
 const c=preview.contratacao,ref=uuid(),op=uuid(),unit=c.unidadeCompradora.codigoUnidade||"0",
  org="org-"+tenant+"-"+p.id.cnpj+"-"+(/^[a-zA-Z0-9_-]{1,30}$/.test(unit)?unit:(await sha256(unit)).slice(0,24));
 const lid="PNCP-"+tenant+"-"+p.id.cnpj+"-"+p.id.ano+"-"+p.id.sequencial;
 if(!raw)throw bad("pncp_unavailable",503);
 const official=officialRecord(await raw.text(),p.id),digest=await sha256(official);
 must(c.orgao.razaoSocial&&c.identidade.numeroCompra,"invalid_tender");
 const q=(sql,...values)=>db.prepare(sql).bind(...values);
 const now=new Date().toISOString(),url="https://pncp.gov.br/app/editais/"+p.id.cnpj+"/"+p.id.ano+"/"+p.id.sequencial;
 const reference=id=>[
  q("INSERT INTO licitacao_referencias_externas(id,empresa_id,provedor,referencia_externa,modo_captura) VALUES(?,?,'PNCP',?,'API')",ref,company,p.pncpId),
  q("INSERT INTO licitacao_capturas_externas(id,empresa_id,referencia_id,revisao,chave_idempotencia,payload_bruto_json,hash_bruto_sha256,normalizado_json,normalizador_versao,fonte_url) VALUES(?,?,?,1,?,?,?,?,?,?)",uuid(),company,ref,p.key,official,digest,JSON.stringify(c),preview.fonte.versaoNormalizador,source),
  q("UPDATE licitacao_referencias_externas SET licitacao_id=?,vinculada_por_operacao_id=? WHERE id=? AND empresa_id=?",id,op,ref,company)
 ];
 const operation=q("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,criado_em,origem_dado,conferencia) VALUES(?,?,'VINCULAR_REFERENCIA_EXTERNA',?,?,'CONCLUIDA',?,'NATIVO','VALIDADO')",op,company,digest,a.userId,now);
 async function commit(batch,already){
  const live=await authorize();
  if(live.credentialId!==a.credentialId||live.companyId!==company||live.userId!==a.userId)throw bad("forbidden",403);
  try{await db.batch(batch);}
  catch(e){
   const found=await existing(db,await authorize(),p);
   if(found)return reply(found,true);
   throw e;
  }
  return reply(await existing(db,await authorize(),p),already);
 }
 // The reviewed record keeps its own data; only the official identity and capture are added.
 if(link)return commit([operation,...reference(link.id)],true);
 const matches=await q("SELECT id FROM orgaos WHERE empresa_id=? AND cnpj=? AND coalesce(uasg,'')=coalesce(?,'') AND ativo=1 LIMIT 2",company,p.id.cnpj,c.unidadeCompradora.codigoUnidade).all();
 if(matches.results.length>1)throw bad("ambiguous_agency",409);
 const agency=matches.results[0]?.id||org;
 // The site keeps one number per agency and year, but an agency numbers each kind of
 // procedure separately (Pregão 10/2026 and Dispensa 10/2026 are different tenders).
 let number=normalize(c.identidade.numeroCompra);
 const taken=value=>q("SELECT 1 FROM licitacoes WHERE empresa_id=? AND orgao_id=? AND numero_normalizado=? AND ano=? LIMIT 1",company,agency,value,p.id.ano).first();
 if(await taken(number)){
  number=normalize(c.identidade.numeroCompra+" "+(c.modalidadeNome||""));
  if(await taken(number))number=normalize(c.identidade.numeroCompra+" pncp "+p.id.sequencial);
 }
 const batch=[
  operation,
  ...(!matches.results.length?[q("INSERT INTO orgaos(id,empresa_id,nome,nome_normalizado,cnpj,uasg,criado_em,operacao_id,conferencia) VALUES(?,?,?,?,?,?,?,?,'VALIDADO')",org,company,c.orgao.razaoSocial,normalize(c.orgao.razaoSocial+" "+(c.unidadeCompradora.codigoUnidade||p.id.cnpj)),p.id.cnpj,c.unidadeCompradora.codigoUnidade,now,op)]:[]),
  q("INSERT INTO licitacoes(id,empresa_id,orgao_id,numero,numero_normalizado,ano,modalidade,objeto,portal,url_processo,limite_proposta_em,decisao_participacao,situacao_participacao,criado_em,operacao_id,conferencia) VALUES(?,?,?,?,?,?,?,?,'PNCP',?,?,'PENDENTE','EM_ANALISE',?,?,'VALIDADO')",lid,company,agency,c.identidade.numeroCompra,number,p.id.ano,c.modalidadeNome,c.objeto,url,c.prazos.encerramentoRecebimentoPropostas.iso,now,op),
  ...reference(lid)
 ];
 // Keep bind counts independent of the number of items.
 for(let i=0;i<c.itens.length;i+=40){
  const values=c.itens.slice(i,i+40).map(it=>[uuid(),it.numeroItem,it.descricao,it.unidadeMedida,it.quantidadeMil,it.orcamentoSigiloso?null:it.valorUnitarioEstimadoCent,it.loteIdExterno?.split("#lote:")[1]||null]);
  batch.push(q(`INSERT INTO licitacao_itens(id,empresa_id,licitacao_id,numero_item,numero_item_normalizado,lote,lote_normalizado,descricao_exigida,unidade,quantidade_prevista_mil,valor_referencia_unit_cent,resultado,criado_em,operacao_id,conferencia)
    SELECT value->>0,?,?,value->>1,CAST(value->>1 AS TEXT),value->>6,value->>6,value->>2,value->>3,value->>4,value->>5,'PENDENTE',?,?,'VALIDADO' FROM json_each(?)`,company,lid,now,op,JSON.stringify(values)));
 }
 return commit(batch,false);
}
const detailSources=id=>[urlContractDetail(id).url,urlContractSearch(id).url,...RECENT_MODALITIES.map(m=>urlRecentPublications(id,m).url)];
// Same listing, any page (an agency with many notices keeps the newest on the last one).
const listingPage=(url,urls)=>{const u=new URL(url);if(!/^[1-9]\d?$/.test(u.searchParams.get("pagina")??""))return false;u.searchParams.set("pagina","1");return urls.has(u.href);};
// Lists carry other tenders too. The capture keeps only the record of this one.
function officialRecord(text,id){
 const v=JSON.parse(text),rows=Array.isArray(v?.items)?v.items:Array.isArray(v?.data)?v.data:null;
 if(!rows)return text;
 const row=rows.find(r=>[r?.numeroControlePNCP,r?.numero_controle_pncp].some(raw=>{try{return identityKey(parsePncpId(raw))===identityKey(id);}catch{return false;}}));
 if(!row)throw bad("pncp_unavailable",503);
 return JSON.stringify(row);
}
export function publicTransport(send,allowed,sequence=null){
 const urls=new Set(),pdfs=new Set();
 for(const entry of allowed){
  const p=parsePncpId(entry.pncpId);
  for(const url of [...detailSources(p),urlContractFiles(p).url,urlContractItemCount(p).url])urls.add(url);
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
  if((!binary&&!urls.has(u.href)&&!listingPage(u,urls))||opts.method!=="GET"||opts.redirect!=="manual"||
   (opts.credentials!==undefined&&opts.credentials!=="omit"))throw bad("source_not_approved",403);
  const r=await send(u.href,{method:"GET",redirect:"manual",credentials:"omit",cache:"no-store",
   referrerPolicy:"no-referrer",signal:opts.signal,headers:{accept:binary?"application/pdf,application/octet-stream;q=0.9,*/*;q=0.5":"application/json"}});
  if(r.redirected||r.status>=300&&r.status<400)throw bad("source_unavailable",503);
  if(!binary&&r.ok&&r.status!==204&&/\/(arquivos|itens)$/.test(u.pathname)){
   if(r.status!==200){await r.body?.cancel();return new Response(null,{status:422});}
   return validateList(r,u.pathname.endsWith("/itens"));
  }
  return r;
 };
}
