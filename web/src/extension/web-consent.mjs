import {authenticateAccess,requireCompanyRole} from "../r7/security.mjs";
import {assertSessionActive} from "../r7/iam.mjs";
import {issueCode} from "./auth.mjs";
import {prepareConsent} from "./consent.mjs";
import {authorizationRequest,ID} from "./crypto.mjs";
import {parsePncpId} from "./pncp.mjs";
import {headers,html,escape,bad,body} from "./http.mjs";
// A native form POST under no-referrer can send Origin: null. Restrict the
// referrer to the origin on form pages only. Redirects still send no referrer.
function formPage(content){
 const response=html(content);
 response.headers.set("referrer-policy","strict-origin");
 return response;
}
function params(u){if(new Set(u.searchParams.keys()).size!==[...u.searchParams.keys()].length)throw bad();return Object.fromEntries(u.searchParams);}
function hidden(o){return Object.entries(o).map(([k,v])=>'<input type="hidden" name="'+escape(k)+'" value="'+escape(v)+'">').join("");}
// The caller must first enforce the environment and HTTP route boundary.
export async function webConsent(request,db,env,allowlist,fetchKeys,readOnly){
 const u=new URL(request.url),path=u.pathname,method=request.method;
 const principal=await authenticateAccess(request,env,fetchKeys);
 await assertSessionActive(db,principal);
 if(method==="POST"&&request.headers.get("origin")!==u.origin)throw bad("invalid_origin",403);
 if(path==="/extensao/autorizar"&&method==="GET"){
  const req=authorizationRequest(params(u),allowlist);
  const actor=await requireCompanyRole(db,principal,req.companyId,"read");
  const consent=await prepareConsent(db,principal,req,allowlist,env.EXTENSION_CONSENT_SECRET,readOnly);
  const company=await db.prepare("SELECT nome FROM empresas WHERE id=?").bind(actor.companyId).first();
  const user=await db.prepare("SELECT nome,email_normalizado FROM usuarios WHERE id=?").bind(actor.userId).first();
  return formPage((readOnly?"<p>Homologação · Somente consulta</p>":"")+"<h1>Autorizar extensão</h1><p>Conta: "+escape(user.nome||user.email_normalizado)+"</p><p>Empresa: "+escape(company.nome)+"</p><p>Permissões: identificação, consulta e prévia"+(readOnly||actor.role==="CONSULTA"?"":" e importação mediante confirmação")+".</p><form method='post' action='/extensao/autorizar'>"+hidden({...req,ticket:consent.ticket})+"<button name='consent' value='yes'>Autorizar extensão</button></form><p>Para cancelar, feche esta página.</p>");
 }
 if(path==="/extensao/autorizar"&&method==="POST"&&!u.search){
  const req=await body(request,"application/x-www-form-urlencoded");if(req.consent!=="yes")throw bad();delete req.consent;
  const ticket=req.ticket;delete req.ticket;
  const result=await issueCode(db,principal,req,allowlist,ticket,env.EXTENSION_CONSENT_SECRET,readOnly);
  return new Response(null,{status:303,headers:{...headers,location:result.callback}});
 }
 if(path==="/extensao/receber"&&method==="GET"){
  const p=params(u);if(Object.keys(p).sort().join(",")!=="companyId,pncpId")throw bad();
  const actor=await requireCompanyRole(db,principal,p.companyId,"read");
  const id=parsePncpId(p.pncpId);
  if(readOnly)return html("<h1>Homologação · Contratação PNCP</h1><p>"+escape(id.numeroControlePncp)+"</p><p>Identidade recebida. O Radar está indisponível neste ambiente. Nenhuma licitação foi criada.</p>");
  return html("<h1>Contratação PNCP</h1><p>"+escape(id.numeroControlePncp)+"</p><p>Identidade recebida. Confira os dados oficiais no Radar. Nenhuma licitação foi criada.</p><a href='/api/v1/companies/"+encodeURIComponent(actor.companyId)+"/radar/contratacoes/"+id.cnpj+"/"+id.ano+"/"+id.sequencial+"'>Consultar ficha oficial</a>");
 }
 if(path==="/extensao/conectados"&&method==="GET"){
  const p=params(u);if(Object.keys(p).join(",")!=="companyId")throw bad();
  const actor=await requireCompanyRole(db,principal,p.companyId,"read");
  const rows=await db.prepare("SELECT c.id,c.expira,c.revogado,a.redirect_uri,CASE WHEN m.ativo=1 AND m.versao=a.membership_version AND m.papel=a.papel AND NOT EXISTS(SELECT 1 FROM r7_sessoes_revogadas s WHERE s.token_sha256=a.session_hash) THEN 1 ELSE 0 END AS vigente FROM extensao_credenciais c JOIN extensao_autorizacoes a ON a.id=c.autorizacao_id JOIN usuarios_empresas m ON m.usuario_id=a.usuario_id AND m.empresa_id=a.empresa_id WHERE a.usuario_id=? AND a.empresa_id=? ORDER BY c.emitido DESC LIMIT 100").bind(actor.userId,actor.companyId).all();
  return formPage("<h1>Aplicativos conectados</h1>"+rows.results.map(c=>"<p>"+escape(c.id)+" — "+(c.revogado?"Revogada":c.expira<=Date.now()/1000?"Expirada":!c.vigente||!allowlist.includes(c.redirect_uri)?"Inativa":"Ativa")+"<form method='post' action='/extensao/revogar'>"+hidden({companyId:actor.companyId,credentialId:c.id})+"<button>Revogar</button></form></p>").join(""));
 }
 if(path==="/extensao/revogar"&&method==="POST"&&!u.search){
  const p=await body(request,"application/x-www-form-urlencoded");if(Object.keys(p).sort().join(",")!=="companyId,credentialId"||!ID.test(p.credentialId))throw bad();
  const actor=await requireCompanyRole(db,principal,p.companyId,"read");
  await db.prepare("UPDATE extensao_credenciais SET revogado=? WHERE id=? AND revogado IS NULL AND autorizacao_id IN (SELECT id FROM extensao_autorizacoes WHERE usuario_id=? AND empresa_id=?)").bind(Math.floor(Date.now()/1000),p.credentialId,actor.userId,actor.companyId).run();
  return new Response(null,{status:303,headers:{...headers,location:"/extensao/conectados?companyId="+encodeURIComponent(actor.companyId)}});
 }
 throw bad("method_not_allowed",405);
}
