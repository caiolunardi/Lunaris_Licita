// First-party, per-selection import. No API bearer or Drive credentials reach the extension.
import {authenticateAccess,requireCompanyRole} from "../../src/r7/security.mjs";
import {assertSessionActive} from "../../src/r7/iam.mjs";
import {sha256,randomSecret,challenge} from "../../src/extension/crypto.mjs";
import {prepareConsent,limitExtension} from "../../src/extension/consent.mjs";
import {issueCode,exchangeCode,authenticateExtension,revokeExtension} from "../../src/extension/auth.mjs";
import {createDocumentLimiter} from "../../src/extension/document-capacity.mjs";
import {previewPncp} from "../../src/extension/pncp.mjs";
import {resolveCompra} from "../../src/extension/compras.mjs";
import {prepareSelectedDocuments,refusedTitle} from "../../src/extension/document-preflight.mjs";
import {bad,body,json,html,escape,headers as secure} from "../../src/extension/http.mjs";
import {driveFileRuntime,seal,unseal} from "./f8-drive-service.mjs";
import {importOneDocument} from "./r164b2-document-import.mjs";
import {restrictedDrive,assertWritableRoot,rootDiagnostic} from "./pilot-drive.mjs";
import {existing,canonical,publicTransport,importTender,candidate,tenderDigest,reviewDigest,documentMark,sameDocument,itemIssue,checkDocumentRoom} from "./pilot-tender.mjs";
import {storeClient} from "./pilot-client.mjs";
import {connect,panelSession} from "./pilot-panel.mjs";
import {page} from "./pilot-view.mjs";

const path="/api/v1/piloto/edital";
const check=(ok,code="forbidden",status=403)=>{if(!ok)throw bad(code,status);};
const exact=(o,keys)=>check(o&&Object.keys(o).sort().join()===keys,"invalid_request",400);
const now=()=>Math.floor(Date.now()/1000);
async function destination(db,p,env){
 const email=p.email?.trim().toLowerCase();
 check(email);
 const rows=await db.prepare(`SELECT e.id,e.nome,u.id uid,d.pasta_id root,d.pasta_nome folder,
  d.drive_user_permission_id account,d.versao version FROM usuarios u
  JOIN usuarios_empresas m ON m.usuario_id=u.id AND m.ativo=1 AND m.papel IN ('ADMIN','OPERADOR')
  JOIN empresas e ON e.id=m.empresa_id AND e.ativo=1
  LEFT JOIN f8_drive_conexoes d ON d.empresa_id=e.id
  WHERE u.ativo=1 AND u.access_issuer=? AND u.access_subject=? AND lower(u.email_normalizado)=? LIMIT 2`)
  .bind(p.issuer,p.subject,email).all();
 check(rows.results.length===1);
 const r=rows.results[0];
 check(r.root&&r.account&&r.folder,"drive_folder_required",409);
 const fingerprint=await sha256(JSON.stringify([email,r.uid,r.id,r.account,r.root]));
 const pins=env.LICITA_PILOT_PINS?.split(",")||[];
 check(pins.length===2&&new Set(pins).size===2&&pins.every(x=>/^[a-f0-9]{64}$/.test(x))&&pins.includes(fingerprint));
 const actor=await requireCompanyRole(db,p,r.id,"write");
 check(actor.userId===r.uid);
 return {...r,company:r.id,client:env.GOOGLE_DRIVE_CLIENT_ID,actor:{...actor,issuer:p.issuer,subject:p.subject},fingerprint};
}
async function secret(env){
 // Separate consent MAC key. No additional OAuth client or refresh token.
 const enc=new TextEncoder();
 const raw=await crypto.subtle.importKey("raw",enc.encode(env.DRIVE_TOKEN_ENCRYPTION_KEY),"HKDF",false,["deriveBits"]);
 const bytes=await crypto.subtle.deriveBits({name:"HKDF",hash:"SHA-256",salt:enc.encode("Licita"),info:enc.encode("pilot-consent-v1")},raw,256);
 return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}
// Chrome ends an extension request whose response headers take over 30 s, although a large file
// needs longer. When the panel asks, answer at once and keep the body open until the result is
// ready. The real status travels in the envelope; leading line breaks are valid JSON whitespace.
const BEAT=10000;
function streamed(work,ctx,beat=BEAT){
 const {readable,writable}=new TransformStream(),out=writable.getWriter(),enc=new TextEncoder();
 const write=text=>out.write(enc.encode(text)).catch(()=>{});
 void write("\n");
 const timer=setInterval(()=>void write("\n"),beat);
 const task=(async()=>{
  let reply;
  try{const r=await work();reply={status:r.status,body:await r.json()};}
  catch{reply={status:503,body:{error:"unavailable"}};}
  finally{clearInterval(timer);}
  await write(JSON.stringify(reply));
  await out.close().catch(()=>{});
 })();
 // A closed browser must not cut a file between the Drive and the record.
 ctx?.waitUntil?.(task);
 return new Response(readable,{headers:{...secure,"cache-control":"no-store, no-transform",
  "content-type":"application/json; charset=utf-8","x-licita-stream":"1"}});
}
export function createPilot({send=fetch,keys=fetch,beat}={}){
 const capacity=createDocumentLimiter();
 return async(request,env,ctx)=>{
  const u=new URL(request.url);
  if(u.pathname==="/api/v1/piloto/painel"&&request.method==="POST"&&env.LICITA_PILOT_PANEL==="prospect_v1"&&
   request.headers.get("x-licita-stream")==="1"&&request.headers.get("origin")==="chrome-extension://"+storeClient)
   return streamed(()=>handle(request,env),ctx,beat);
  return handle(request,env);
 };
 async function handle(request,env){
  const u=new URL(request.url);
  const panel=u.pathname==="/api/v1/piloto/painel",login=u.pathname==="/api/v1/piloto/conectar";
  if(u.pathname!==path&&!panel&&!login)return null;
  if((panel||login)&&env.LICITA_PILOT_PANEL!=="prospect_v1")return json({error:"disabled"},404);
  const get=request.method==="GET",db=env.DB;
  try{
   check(driveFileRuntime(request,env)==="prod_drive"&&env.LICITA_PILOT_ENABLED==="pncp_v1"&&env.LICITA_PILOT_PINS,"disabled",404);
   check(get||request.method==="POST","method",405);
   if(panel){
    check(!get,"method",405);
    check(request.headers.get("origin")==="chrome-extension://"+storeClient&&request.headers.get("x-licita-action")==="panel");
   }else if(!get)check(request.headers.get("origin")===u.origin&&(login||request.headers.get("x-licita-action")==="confirm"));
   const client=u.searchParams.get("client");
   check(client===storeClient&&env.LICITA_PILOT_CLIENTS===storeClient);
   const allow=["https://"+client+".chromiumapp.org/"];
   const principal=await authenticateAccess(request,env,keys);
   await assertSessionActive(db,principal);
   const dest=await destination(db,principal,env);
   const {actor}=dest;
   check(await db.prepare("SELECT 1 FROM d1_migrations WHERE name='0023_extensao_documental.sql'").first(),"disabled",503);
   let query=Object.fromEntries(u.searchParams);
   check(Object.keys(query).length===u.searchParams.size);
   const ctx={db,principal,dest,allow,env};
   if(login)return await connect(request,query,ctx,await secret(env));
   const input=get?null:await body(request,"application/json",24576);
   if(!get)check(input&&typeof input==="object"&&!Array.isArray(input),"invalid_request",400);
   const session=panel?await panelSession(input,query,ctx):null;
   if(session instanceof Response)return session;
   const data=panel?session.data:input;
   const previewing=get||(panel&&data.action==="preview");
   if(query.compraId&&previewing){
    exact(query,"client,compraId");
    await limitExtension(db,"pilot-compras",[actor.userId],20);
    const resolved=await resolveCompra(db,actor,{compraId:query.compraId},{pncpFetch:(url,opt)=>send(url,{...opt,credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{accept:"application/json"}}),comprasFetch:send,recentFallback:true});
    check(resolved.pncpId,"unconfirmed",409);
    u.search=new URLSearchParams({client,pncpId:resolved.pncpId});
    if(!panel)return new Response(null,{status:303,headers:{location:u.href,"cache-control":"no-store","referrer-policy":"no-referrer"}});
    query={client,pncpId:resolved.pncpId};
   }
   exact(query,"client,pncpId");
   const item=canonical(query.pncpId),{pncpId}=item;
   check(pncpId===query.pncpId);
   const context=kind=>JSON.stringify([panel?"panel-v1:"+session.id:"pilot-v1",kind,principal.tokenSha256,dest.fingerprint,dest.version,client,pncpId]);
   const wrap=(kind,data)=>seal(env,JSON.stringify(data),context(kind));
   async function unwrap(kind,box){
    try{
     const v=JSON.parse(await unseal(env,box.ciphertext,box.iv,context(kind)));
     if(v.until>now())return v;
    }catch{}
    throw bad("expired",409);
   }
   if(previewing){
    await limitExtension(db,"pilot-preview",[actor.userId],30);
    const preview=await previewPncp({pncpId},{pncpFetch:publicTransport(send,[item]),searchFallback:true});
    const current=await existing(db,actor,item);
    const verifier=randomSecret(),req={companyId:dest.company,method:"S256",redirectUri:allow[0],state:randomSecret(),challenge:await challenge(verifier)};
    const {ticket}=await prepareConsent(db,principal,req,allow,await secret(env));
    const link=current?null:await candidate(db,actor,item,preview.contratacao);
    const documents=await Promise.all(preview.contratacao.documentos.map(async d=>{
     const n=d.sequencialDocumento;
     let reason=null,url=null;
     try{url=prepareSelectedDocuments(preview,{pncpId,sequenciais:[n]})[0].url;}
     catch{reason=d.ativo===false?"withdrawn":"unconfirmed";}
     if(!reason&&refusedTitle(d.titulo))reason="format";
     return {n,title:d.titulo||d.tipo||"Anexo",enabled:!reason,...(reason?{reason}:{mark:await documentMark(d)}),url};
    }));
    const marks=Object.fromEntries(documents.filter(d=>d.enabled).map(d=>[d.n,d.mark]));
    const box=await wrap("preview",{verifier,req,ticket,review:await reviewDigest(preview,current,link?.id),marks,until:now()+300});
    const issue=current||link?null:itemIssue(preview);
    if(panel){
     const c=preview.contratacao;
     return json({pncpId,box,documents,current:!!current,link:link?.label??null,issue,fingerprint:await tenderDigest(preview),
      missing:preview.cobertura.arquivos!=="completa",agency:c.orgao.razaoSocial,object:c.objeto,
      title:(c.modalidadeNome||"Edital")+" "+c.identidade.numeroCompra+"/"+(c.identidade.anoCompra||item.id.ano),
      situation:c.situacaoNome,items:c.itens.length,value:c.valorTotalEstimadoCent,
      deadline:c.prazos.encerramentoRecebimentoPropostas.iso});
    }
    return page({principal,dest,pncpId,preview,current,link:link?.label,documents,box,issue});
   }
   const live=async()=>{
    check(principal.expiresAt>now(),"expired",401);
    await assertSessionActive(db,principal);
    if(panel)await session.verify();
    const d=await destination(db,principal,env);
    check(d.fingerprint===dest.fingerprint&&d.version===dest.version,"expired",409);
   };
   function authorize(token){
    return async()=>{
     await live();
     const a=await authenticateExtension(db,token,"pncp:import",allow);
     check(a.companyId===actor.companyId&&a.userId===actor.userId);
     return a;
    };
   }
   if(data.action==="confirm"){
    exact(data,"action,box,selection");
    const v=await unwrap("preview",data.box),s=data.selection;
    check(Array.isArray(s)&&s.length<=20&&new Set(s).size===s.length&&s.every(n=>Number.isSafeInteger(n)&&Object.hasOwn(v.marks??{},n)),"selection",400);
    const result=await issueCode(db,principal,v.req,allow,v.ticket,await secret(env));
    // The first-party site consumes the code locally. Never navigate to the callback.
    const cb=new URL(result.callback);
    check(cb.searchParams.get("state")===v.req.state);
    const {access_token:token}=await exchangeCode(db,{code:cb.searchParams.get("code"),code_verifier:v.verifier,redirect_uri:allow[0]},allow);
    try{
     if(s.length)await assertWritableRoot(db,env,dest,send,authorize(token));
     const record=await importTender(db,{pncpId,sequenciais:s},authorize(token),send,v);
     const row=await db.prepare("SELECT l.numero,l.ano,o.nome FROM licitacoes l JOIN orgaos o ON o.empresa_id=l.empresa_id AND o.id=l.orgao_id WHERE l.empresa_id=? AND l.id=?").bind(dest.company,record.licitacaoId).first();
     const folderTitle=("Licitação "+row.numero+"-"+(row.ano||item.id.ano)+" · "+row.nome).replace(/[\\/\x00-\x1f]/g,"-").slice(0,160);
     const box=s.length?await wrap("files",{token,selection:s,lid:record.licitacaoId,marks:Object.fromEntries(s.map(n=>[n,v.marks[n]])),folderTitle,until:Math.min(principal.expiresAt,now()+1800)}):null;
     if(!box)await revokeExtension(db,token);
     return json({estado:record.estado,box});
    }catch(e){await revokeExtension(db,token);throw e;}
   }
   const grant=await unwrap("files",data.box);
   if(data.action==="finish"){
    exact(data,"action,box");
    return json(await revokeExtension(db,grant.token));
   }
   exact(data,"action,box,n");
   check(["upload","recover"].includes(data.action)&&grant.selection.includes(data.n));
   await limitExtension(db,"pilot-file",[actor.userId],30);
   const getActor=authorize(grant.token);
   await getActor();
   const out=await capacity(db,actor.userId,async(checkTime,signal,deadline)=>{
    const auth=async()=>{checkTime();const a=await getActor();checkTime();return a;};
    const lid=await existing(db,actor,item);
    check(lid&&grant.lid===lid,"preview_changed",409);
    if(data.action==="upload")await checkDocumentRoom(db,actor,item,lid,[data.n]);
    const drive=restrictedDrive(db,{...dest,folderTitle:grant.folderTitle},send,auth);
    const source=publicTransport(send,[item],data.n);
    return importOneDocument(db,env,{pncpId,sequencial:data.n,attemptId:crypto.randomUUID()},{
     authorize:auth,reconcile:data.action==="recover",catalogOnly:true,pdfReadOptions:{signal,deadline,attachments:true},
     verifyCatalog:async preview=>check(await sameDocument(preview,data.n,grant.marks?.[data.n]),"document_selection_stale",409),
     pncpFetch:(url,opt)=>source(url,{...opt,signal:opt.signal?AbortSignal.any([opt.signal,signal]):signal}),
     driveFetch:(url,opt)=>drive(url,{...opt,signal})
    });
   });
   await getActor();
   const folder=await db.prepare("SELECT folder_id FROM pncp_document_folders WHERE empresa_id=? AND licitacao_id=? AND root_id=? AND account_id=? AND estado='VERIFICADA'").bind(dest.company,await existing(db,actor,item),dest.root,dest.account).first();
   return json({estado:out.estado,folder:folder?.folder_id});
  }catch(e){
   const status=[400,401,403,404,405,409,413,415,429,503].includes(e.status)?e.status:503;
   const code=/^(expired|disabled|drive_folder_required|drive_root_unavailable|unconfirmed|document_upload_uncertain|document_reconciliation_required|incomplete_items|site_item_limit|site_document_limit|preview_changed|pncp_unavailable|pncp_not_found|drive_connection_conflict|document_format_not_supported|document_size_not_supported|document_source_unavailable|document_integrity_unconfirmed|document_source_unconfirmed|document_selection_stale|document_catalog_unconfirmed|document_import_busy|document_source_changed|document_import_timeout|document_owner_unavailable|compras_source_unavailable|pncp_source_unavailable|pncp_response_budget_exceeded|ambiguous_agency|reference_unconfirmed|invalid_tender|extension_rate_limited|drive_folder_creation_uncertain|drive_folder_reconciliation_required)$/.test(e.code)?e.code:"unavailable";
   const reason=rootDiagnostic(e);
   if(!get&&!login)return json(reason?{error:code,reason}:{error:code},status);
   const message=code==="unconfirmed"?"O Compras não confirmou o vínculo com o PNCP. Abra o edital diretamente no PNCP.":code==="disabled"?"O piloto está desativado.":login&&status===403?"Confira a conta usada no Google, a permissão de importação da empresa e a pasta do Drive cadastrada para o piloto.":status===403?"Use uma das duas contas do piloto com a pasta cadastrada no Licita.":status===429?"Aguarde um minuto antes de consultar novamente.":"Não foi possível confirmar o edital e o destino. Abra o Licita, confira a conta e tente novamente.";
   return new Response(await html("<h1>Lunaris Licita</h1><p>"+escape(message)+"</p><a href='/'>Abrir Licita</a>").text(),{status,headers:html("").headers});
  }
 }
}
