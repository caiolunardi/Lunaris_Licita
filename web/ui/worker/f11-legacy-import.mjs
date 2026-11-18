// F11: importar legacy somente sob JWT Cloudflare Access e flag temporária.
// Preview não grava; apply é transação D1.batch única e não executa emails.
// HML não aceita dados reais nem habilitação por hostname parecido.
import {authenticateAccess,requireCompanyRole,SecurityError} from "../../src/r7/security.mjs";
import {assertSessionActive} from "../../src/r7/iam.mjs";
import {buildLegacyImportPlan} from "../../src/r7/legacy-import-plan.mjs";
import {a1RuntimeMode} from "./a1-runtime-gate.mjs";
import {a2RuntimeMode} from "./a2-runtime-gate.mjs";
const ROUTE=/^\/api\/v1\/companies\/([A-Za-z0-9_-]{1,128})\/legacy-import\/(preview|apply|status)$/;
const PROD="https://licita.lunaris.dev.br";
const MIME=/^application\/json(?:\s*;\s*charset=utf-8)?$/i;
const HEAD={"cache-control":"private, no-store, max-age=0",
 "content-type":"application/json; charset=utf-8","referrer-policy":"no-referrer",
 "x-content-type-options":"nosniff","x-frame-options":"DENY",
 "vary":"cf-access-jwt-assertion"};
const response=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:HEAD});
export function importRuntimeAllowed(request,env,company){
 let url;try{url=new URL(request.url);}catch{return false;}
 return url.origin===PROD&&env?.APP_ORIGIN===PROD&&
  env?.LICITA_SINGLE_OPERATOR_COMPANY_ID===company&&
  env?.LICITA_SINGLE_OPERATOR_EMAIL==="lunaris.licitacoes@gmail.com"&&
  env?.LICITA_PROD_F11_IMPORT_PREVIEW_ENABLED==="legacy_preview_v1"&&
  env?.F11_IMPORT_RUNTIME_ENABLED===undefined&&env?.A1_HML_ENABLED===undefined&&
  env?.A2_HML_ENABLED===undefined&&env?.DB?.prepare&&env?.DB?.batch&&
  a1RuntimeMode(request,env,"F1")==="prod"&&
  a2RuntimeMode(request,env,"F7")==="prod";
}
async function body(request){
 if(!MIME.test(request.headers.get("content-type")||""))throw Error("invalid_content_type");
 const length=Number(request.headers.get("content-length")||0);
 if(!Number.isFinite(length)||length>1500000)throw Error("payload_too_large");
 const raw=await request.text();
 if(new TextEncoder().encode(raw).byteLength>1500000)throw Error("payload_too_large");
 let data;
 try{data=JSON.parse(raw);}catch{throw Error("invalid_json");}
 if(!data||typeof data!=="object"||Array.isArray(data))throw Error("invalid_json");
 return data;
}
const report=plan=>({fingerprint:plan.fingerprint,
  lotId:plan.lotId,summary:plan.summary});
export async function verifyImport(db,company,plan){
 // Esta conferência ocorre APÓS o commit: uma falha exige reconciliação,
 // NUNCA repetir o lote nem anunciar que houve rollback.
 const all=await db.prepare(
  "SELECT COUNT(*) AS n FROM legado_linhas WHERE empresa_id=? AND lote_id=?")
  .bind(company,plan.lotId).first();
 const refs=await db.prepare(
  "SELECT COUNT(*) AS n FROM migracao_referencias WHERE empresa_id=? AND lote_id=?")
  .bind(company,plan.lotId).first();
 const titles=await db.prepare(
  "SELECT COUNT(*) AS n,COALESCE(SUM(t.valor_nominal_cent),0) AS total "+
  "FROM titulos_pagar t JOIN migracao_referencias m "+
  "ON m.id_destino=t.id AND m.empresa_id=t.empresa_id "+
  "WHERE m.lote_id=? AND m.empresa_id=? AND m.tipo_origem='Boletos'")
  .bind(plan.lotId,company).first();
 const paid=await db.prepare(
  "SELECT COUNT(*) AS n,COALESCE(SUM(b.valor_pago_cent),0) AS total "+
  "FROM titulo_baixas b JOIN migracao_referencias m "+
  "ON m.id_destino=b.titulo_id AND m.empresa_id=b.empresa_id "+
  "WHERE m.lote_id=? AND m.empresa_id=? AND m.tipo_origem='Boletos' "+
  "AND b.tipo='QUITACAO' AND b.origem_dado='LEGADO'")
  .bind(plan.lotId,company).first();
 const notices=await db.prepare(
  "SELECT COUNT(*) AS n FROM notificacoes_envios n "+
  "JOIN migracao_referencias m ON m.id_destino=n.id AND m.empresa_id=n.empresa_id "+
  "WHERE m.lote_id=? AND m.empresa_id=? AND m.tipo_origem='NotificacoesEnvios'")
  .bind(plan.lotId,company).first();
 // A conciliação deve validar a quantidade TOTAL de referências preservadas.
 // O estado pode evoluir de PENDENTE para VERIFICADO entre FINISH e RELEASE.
 const attachments=await db.prepare(
  "SELECT COUNT(*) AS n FROM legado_anexos_pendentes "+
  "WHERE lote_id=? AND empresa_id=?")
  .bind(plan.lotId,company).first();
 const n=(v)=>Number.isSafeInteger(Number(v))?Number(v):NaN;
 const target=plan.summary;
 return n(all?.n)===target.records&&n(refs?.n)===target.records&&
  n(titles?.n)===target.financial.titles&&
  n(titles?.total)===target.financial.totalNominalCent&&
  n(paid?.n)===target.financial.paymentsRecognized&&
  n(paid?.total)===target.financial.totalRecognizedPaidCent&&
  n(notices?.n)===(target.sourceCounts.NotificacoesEnvios||0)&&
  n(attachments?.n)===target.attachmentsPending;
}
export function createF11ImportHandler({fetchKeys}={}){
 return async(request,env)=>{
  const url=new URL(request.url),match=ROUTE.exec(url.pathname);
  if(!match)return null;
  const [,company,action]=match;
  // Quando habilitado F11B, desativar definitivamente a rota atomica anterior.
  if(action==="apply"&&env?.LICITA_PROD_F11_BATCHED_ENABLED==="f11_batches_v1")
   return response({error:"legacy_use_batch_import"},409);
  if(url.search||((action==="status")!== (request.method==="GET"))||
   (action!=="status"&&request.method!=="POST"))
   return response({error:"method_not_allowed"},405);
  try{
   if(!importRuntimeAllowed(request,env,company))
    return response({error:"legacy_import_disabled"},503);
   if(action!=="status"&&request.headers.get("origin")!==PROD)
    return response({error:"invalid_origin"},403);
   const principal=await authenticateAccess(request,env,fetchKeys||fetch);
   await assertSessionActive(env.DB,principal);
   await requireCompanyRole(env.DB,principal,company,"approve");
   if(typeof principal.email!=="string"||
     principal.email.toLowerCase()!==env.LICITA_SINGLE_OPERATOR_EMAIL)
    return response({error:"legacy_import_forbidden"},403);
   if(action==="status"){
    const r=await env.DB.prepare("SELECT id,origem_snapshot,hash_origem,estado,conferencia "+
     "FROM lotes_migracao WHERE empresa_id=? ORDER BY criado_em DESC LIMIT 10")
     .bind(company).all();
    return response({lots:r?.results||[]});
   }
   const data=await body(request);
   if(action==="preview"&&Object.keys(data).sort().join("|")!=="book")
    return response({error:"invalid_fields"},400);
   if(action==="apply"&&Object.keys(data).sort().join("|")!=="book|confirm|fingerprint")
    return response({error:"invalid_fields"},400);
   // O provedor/notificações não são invocados nem com dados históricos ENVIADO.
   const pref=await env.DB.prepare("SELECT id,ativo FROM notificacoes_preferencias "+
    "WHERE empresa_id=? LIMIT 1").bind(company).first();
   const plan=await buildLegacyImportPlan(data.book,{companyId:company,
    notificationPreferenceId:pref?.id||null});
   if(action==="preview")return response(report(plan));
   if(plan.summary.blocked)return response({error:"legacy_reconciliation_blocked",
     ...report(plan)},409);
   // Não importar no mesmo momento em que avisos da empresa estão rodando.
   if(pref?.ativo===1||env.LICITA_PROD_EMAIL_CRON_ENABLED!==undefined)
    return response({error:"legacy_notifications_must_be_paused"},409);
   // Além de confirmação humana, o digest deve estar configurado no Worker
   // pelo operador antes da janela de importação. Não se consegue ligar via UI.
   if(env.LICITA_PROD_F11_IMPORT_APPLY_ENABLED!=="legacy_import_once"||
     env.LICITA_PROD_F11_IMPORT_APPROVED_FINGERPRINT!==plan.fingerprint)
    return response({error:"legacy_apply_not_approved"},503);
   if(data.confirm!=="IMPORTAR "+plan.summary.records+" REGISTROS"||
     data.fingerprint!==plan.fingerprint)
    return response({error:"legacy_confirmation_mismatch"},409);
   if(plan.statements.length>2000)return response({error:"legacy_batch_too_large"},409);
   const companyRow=await env.DB.prepare("SELECT 1 AS ok FROM empresas "+
    "WHERE id=? AND ativo=1 LIMIT 1").bind(company).first();
   if(!companyRow)return response({error:"legacy_company_inactive"},409);
   // A primeira versão é uma importação para tenant LIMPO, jamais "merge".
   // Dados de teste ou registros já criados não podem ser sobrescritos nem
   // misturados com um histórico financeiro cuja conciliação seria impossível.
   const occupied=await env.DB.prepare(
    "SELECT "+
    "(SELECT COUNT(*) FROM orgaos WHERE empresa_id=?) AS orgaos,"+
    "(SELECT COUNT(*) FROM fornecedores WHERE empresa_id=?) AS fornecedores,"+
    "(SELECT COUNT(*) FROM licitacoes WHERE empresa_id=?) AS licitacoes,"+
    "(SELECT COUNT(*) FROM empenhos WHERE empresa_id=?) AS empenhos,"+
    "(SELECT COUNT(*) FROM compras WHERE empresa_id=?) AS compras,"+
    "(SELECT COUNT(*) FROM envios WHERE empresa_id=?) AS envios,"+
    "(SELECT COUNT(*) FROM notas_fiscais WHERE empresa_id=?) AS notas_fiscais,"+
    "(SELECT COUNT(*) FROM titulos_pagar WHERE empresa_id=?) AS titulos_pagar,"+
    "(SELECT COUNT(*) FROM contas_receber WHERE empresa_id=?) AS contas_receber,"+
    "(SELECT COUNT(*) FROM recebimentos WHERE empresa_id=?) AS recebimentos,"+
    "(SELECT COUNT(*) FROM recorrencias WHERE empresa_id=?) AS recorrencias,"+
    "(SELECT COUNT(*) FROM cotacoes_precos WHERE empresa_id=?) AS cotacoes_precos,"+
    "(SELECT COUNT(*) FROM fluxo_receita_regras WHERE empresa_id=?) AS receitas_regras,"+
    "(SELECT COUNT(*) FROM fluxo_receita_lancamentos WHERE empresa_id=?) AS receitas_lancamentos,"+
    "(SELECT COUNT(*) FROM fluxo_receita_eventos WHERE empresa_id=?) AS receitas_eventos,"+
    "(SELECT COUNT(*) FROM financeiro_anexos WHERE empresa_id=?) AS financeiro_anexos,"+
    "(SELECT COUNT(*) FROM documentos WHERE empresa_id=?) AS documentos,"+
    "(SELECT COUNT(*) FROM notificacoes_envios WHERE empresa_id=?) AS notificacoes_existentes,"+
    "(SELECT COUNT(*) FROM lotes_migracao WHERE empresa_id=?) AS lotes_existentes,"+
    "(SELECT COUNT(*) FROM eventos_auditoria WHERE empresa_id=? "+
    "AND origem_dado='LEGADO') AS auditoria_legado,"+
    "(SELECT COUNT(*) FROM operacoes WHERE empresa_id=? "+
    "AND origem_dado='LEGADO') AS operacoes_legado")
    .bind(...Array(21).fill(company)).first();
   if(!occupied||Object.values(occupied).some(v=>!Number.isSafeInteger(Number(v))||
      Number(v)!==0))
    return response({error:"legacy_destination_requires_clean_company"},409);
   const existing=await env.DB.prepare("SELECT 1 AS exists FROM lotes_migracao "+
    "WHERE empresa_id=? AND (hash_origem=? OR origem_snapshot=?) LIMIT 1")
    .bind(company,plan.fingerprint,plan.snapshotId).first();
   if(existing)return response({error:"legacy_snapshot_already_imported"},409);
   // D1.batch: commits sequenciais em uma transação, rollback se QUALQUER INSERT falhar.
   // Nenhuma operação de transformação faz escrita antes deste ponto.
   let result;
   try{result=await env.DB.batch(plan.statements.map(s=>
    env.DB.prepare(s.sql).bind(...s.args)));}
   catch{return response({error:"legacy_transaction_rolled_back"},409);}
   if(!Array.isArray(result)||result.length!==plan.statements.length||
    result.some(r=>r?.success!==true||r.meta?.changes!==1))
    return response({error:"legacy_post_commit_verification_required"},503);
   let verified=false;
   try{verified=await verifyImport(env.DB,company,plan);}catch{
    verified=false;
   }
   if(!verified)return response({error:"legacy_post_commit_verification_required"},503);
   return response({imported:true,lotId:plan.lotId,
    fingerprint:plan.fingerprint,summary:plan.summary},201);
  }catch(e){
   if(e instanceof SecurityError)
    return response({error:e.status===401?"session_required":"access_denied"},e.status);
   const reason=String(e?.message||"");
   if(reason.startsWith("legacy_"))
    return response({error:"legacy_preview_invalid",detail:reason.slice(0,140)},400);
   if(["invalid_json","invalid_content_type","payload_too_large"].includes(reason))
    return response({error:reason},reason==="payload_too_large"?413:400);
   return response({error:"legacy_import_unavailable"},503);
  }
 };
}
