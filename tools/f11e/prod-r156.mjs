#!/usr/bin/env node
// F11E R156 — sondas autenticadas, leitura dos PDFs migrados, RELEASE unico e conferencias, NA MAQUINA DO GESTOR.
//
//   node tools/f11e/prod-r156.mjs estado   --saida <dir> --pacote <dir-pacote> [--modo verificacao|release|encerrado|liberado]
//   node tools/f11e/prod-r156.mjs pdfs     --saida <dir-privado-descartavel> --pacote <dir-pacote>
//   node tools/f11e/prod-r156.mjs release  --saida <dir> --pacote <dir-pacote>     (exige F11E_RELEASE_CONFIRMACAO)
//   node tools/f11e/prod-r156.mjs pos-release --saida <dir> --pacote <dir-pacote> --backup-metadados <json R156>
//   node tools/f11e/prod-r156.mjs smoke    --saida <dir> --pacote <dir-pacote>     (G: somente GET)
//
// Autenticacao: somente o mecanismo oficial do Cloudflare Access (`cloudflared access login`). O token chega por
// F11E_ACCESS_COOKIE e NUNCA e impresso/gravado. Conferencias SQL: somente SELECT (assertReadOnly).
// Saidas: contagens, codigos e prefixos de hash; IDs reais apenas em arquivos do diretorio privado --saida.
import {readFileSync,writeFileSync,mkdirSync,existsSync,appendFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {createHash} from "node:crypto";
import {query,snapshot} from "./prod-readonly.mjs";

export const ORIGIN="https://licita.lunaris.dev.br",OPERATOR="lunaris.licitacoes@gmail.com";
const flags={};for(let i=3;i<process.argv.length;i++){const a=process.argv[i];if(a.startsWith("--")){const n=process.argv[i+1];
 if(n&&!n.startsWith("--")){flags[a.slice(2)]=n;i++;}else flags[a.slice(2)]=true;}}
const writeJson=(p,v)=>{writeFileSync(p,JSON.stringify(v,null,1));return p;};
const sha=b=>createHash("sha256").update(b).digest("hex");
const IDRE=/^[A-Za-z0-9_-]{1,128}$/;
function pacote(){
 const p=JSON.parse(readFileSync(join(resolve(flags.pacote),"pacote.json"),"utf8"));
 if(!IDRE.test(p.destino?.empresaId||""))throw Error("F11E_EMPRESA_INVALIDA");
 if(!/^[0-9a-f]{64}$/.test(p.importacao?.fingerprint||""))throw Error("F11E_FINGERPRINT_INVALIDO");
 return p;
}
function token(){
 const t=process.env.F11E_ACCESS_COOKIE;
 if(!t||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(t))throw Error("F11E_SESSAO_ACCESS_AUSENTE");
 return t;
}
function tokenInfo(){
 const pl=JSON.parse(Buffer.from(token().split(".")[1],"base64url").toString());
 return {emailOperadora:pl.email===OPERATOR,expiraEm:pl.exp?new Date(pl.exp*1000).toISOString():null};
}
export async function call(path,{method="GET",body,auth=true,raw=false}={}){
 const h={};
 if(auth)h.cookie="CF_Authorization="+token();
 if(method==="POST"){h.origin=ORIGIN;h["content-type"]="application/json";}
 const t0=Date.now();
 const r=await fetch(ORIGIN+path,{method,headers:h,redirect:"manual",
  ...(body!==undefined?{body:typeof body==="string"?body:JSON.stringify(body)}:{})});
 if(raw&&r.status===200)return {status:200,ms:Date.now()-t0,bytes:new Uint8Array(await r.arrayBuffer()),
  ref:r.headers.get("x-f11-reference-id"),type:r.headers.get("content-type"),cache:r.headers.get("cache-control")};
 const text=await r.text();let data=null;try{data=JSON.parse(text);}catch{}
 return {status:r.status,ms:Date.now()-t0,error:data?.error??null,data,json:data!==null,
  location:r.headers.get("location")?new URL(r.headers.get("location"),ORIGIN).host:null};
}
const lit=v=>{if(!IDRE.test(v))throw Error("F11E_LITERAL_INVALIDO");return "'"+v+"'";};
export function sqlState(c){
 const e=lit(c);
 return query("SELECT (SELECT ativo FROM empresas WHERE id="+e+") AS ativo,"+
  "(SELECT COUNT(*) FROM f11_migracao_jobs WHERE empresa_id="+e+") AS jobs,"+
  "(SELECT estado FROM f11_migracao_jobs WHERE empresa_id="+e+") AS estado,"+
  "(SELECT cursor FROM f11_migracao_jobs WHERE empresa_id="+e+") AS cursor,"+
  "(SELECT total_statements FROM f11_migracao_jobs WHERE empresa_id="+e+") AS total,"+
  "(SELECT total_registros FROM f11_migracao_jobs WHERE empresa_id="+e+") AS registros,"+
  "(SELECT fingerprint FROM f11_migracao_jobs WHERE empresa_id="+e+") AS fingerprint,"+
  "(SELECT COUNT(*) FROM f11_migracao_passos WHERE empresa_id="+e+") AS passos,"+
  "(SELECT l.estado FROM lotes_migracao l JOIN f11_migracao_jobs j ON j.id=l.id AND j.empresa_id=l.empresa_id WHERE l.empresa_id="+e+") AS lote,"+
  "(SELECT COUNT(*) FROM legado_anexos_pendentes WHERE empresa_id="+e+") AS anexos,"+
  "(SELECT COUNT(*) FROM legado_anexos_pendentes WHERE empresa_id="+e+" AND estado='VERIFICADO') AS anexosVerificados,"+
  "(SELECT COUNT(*) FROM operacoes WHERE empresa_id="+e+" AND tipo='F11_RECONCILIAR_DOCUMENTO' AND estado<>'CONCLUIDA') AS intencoesAbertas,"+
  "(SELECT COUNT(*) FROM notificacoes_envios WHERE empresa_id="+e+" AND COALESCE(origem_dado,'NATIVO')<>'LEGADO') AS enviosNaoLegado,"+
  "(SELECT COUNT(*) FROM tarefas_assincronas WHERE empresa_id="+e+") AS tarefas,"+
  "(SELECT COUNT(*) FROM titulos_pagar WHERE empresa_id="+e+") AS titulos,"+
  "(SELECT COALESCE(SUM(valor_nominal_cent),0) FROM titulos_pagar WHERE empresa_id="+e+") AS titulosCentavos,"+
  "(SELECT COUNT(*) FROM titulo_baixas WHERE empresa_id="+e+") AS baixas,"+
  "(SELECT COALESCE(SUM(valor_pago_cent),0) FROM titulo_baixas WHERE empresa_id="+e+") AS baixasCentavos")[0]||{};
}
const F="/legacy-import-batch/",A="/legacy-attachments/";
// Sondas da trava por modo: rotas de escrita F11 recusadas pela trava (503), sem efeito.
const PROBES=[["POST",F+"preview"],["POST",F+"begin"],["POST",F+"next"],["POST",F+"finish"],["POST",A+"upload"],
 ["POST",A+"recover"],["POST","/legacy-import/apply"],["POST","/legacy-import/preview"],["GET","/legacy-import/status"],
 ["GET",F+"begin"],["PUT",F+"progress"],["POST",F+"progress"],["GET",F+"abort"]];
async function estado(dir){
 const k=pacote(),c=k.destino.empresaId,base="/api/v1/companies/"+c,ck=[],modo=flags.modo||"verificacao";
 const ok=(id,pass,d={})=>{ck.push({id,ok:!!pass,...d});return !!pass;};
 const ti=tokenInfo();
 ok("A1_token_operadora",ti.emailOperadora,{expiraEm:ti.expiraEm});
 const me=await call("/api/v1/me");
 ok("A2_me_operadora",me.status===200&&me.data?.user?.email===OPERATOR,{status:me.status,error:me.error});
 const s=sqlState(c);
 const liberado=modo==="liberado"||modo==="encerrado";
 ok("A3_job_unico",Number(s.jobs)===1,{jobs:s.jobs});
 ok("A4_estado_job",s.estado===(liberado?"LIBERADO":"CONFERENCIA")&&Number(s.cursor)===Number(s.total)&&
  Number(s.total)===k.importacao.statements&&Number(s.registros)===k.importacao.registros&&s.fingerprint===k.importacao.fingerprint,
  {estado:s.estado,cursor:s.cursor,total:s.total,registros:s.registros,fingerprintConfere:s.fingerprint===k.importacao.fingerprint});
 ok("A5_checkpoints",Number(s.passos)===Math.ceil(k.importacao.statements/16),{passos:s.passos});
 ok("A6_empresa",Number(s.ativo)===(liberado?1:0),{ativo:s.ativo});
 ok("A7_lote",s.lote===(liberado?"APROVADO":"CONFERENCIA"),{lote:s.lote});
 ok("A8_anexos",Number(s.anexos)===k.importacao.anexos&&Number(s.anexosVerificados)===k.importacao.anexos&&Number(s.intencoesAbertas)===0,
  {anexos:s.anexos,verificados:s.anexosVerificados,intencoesAbertas:s.intencoesAbertas});
 ok("A9_sem_notificacoes",Number(s.enviosNaoLegado)===0&&Number(s.tarefas)===0,{envios:s.enviosNaoLegado,tarefas:s.tarefas});
 ok("A10_financeiro",Number(s.titulos)===39&&Number(s.titulosCentavos)===5443628&&Number(s.baixas)===11&&Number(s.baixasCentavos)===2285448,
  {titulos:s.titulos,titulosCentavos:s.titulosCentavos,baixas:s.baixas,baixasCentavos:s.baixasCentavos});
 if(modo!=="encerrado"){
  const p=await call(base+F+"progress");const j=p.data?.job;
  ok("A11_progress_api",p.status===200&&j?.estado===s.estado&&j?.cursor===j?.totalStatements,{status:p.status,estado:j?.estado,error:p.error});
  if(!liberado){
   const ap=await call(base+A+"progress");
   ok("A12_anexos_api",ap.status===200&&ap.data?.total===k.importacao.anexos&&ap.data?.remaining===0&&(ap.data?.pendingIntents||[]).length===0,
    {status:ap.status,total:ap.data?.total,remaining:ap.data?.remaining,error:ap.error});
   const ls=await call(base+A+"list");
   ok("A13_lista_anexos",ls.status===200&&ls.data?.items?.length===k.importacao.anexos&&ls.data.items.every(i=>i.verificado),
    {status:ls.status,itens:ls.data?.items?.length,error:ls.error});
  }
 }
 // Trava de codigo por modo.
 const expect=modo==="encerrado"?"f11_production_routes_locked":"f11_production_write_locked";
 const probes=[];
 // --sem-sondas: preflight sobre o Worker R155 (allowlist de importacao): nao tocar rotas de escrita.
 if(!flags["sem-sondas"])for(const [m,p] of PROBES){
  const r=await call(base+p,{method:m,body:m==="POST"?{prova:"r156-trava"}:undefined});
  probes.push({m,p,status:r.status,error:r.error});
 }
 if(!flags["sem-sondas"])ok("T1_escritas_F11_travadas",probes.every(x=>x.status===503&&x.error===expect),{esperado:expect,
  divergentes:probes.filter(x=>!(x.status===503&&x.error===expect)).map(x=>x.m+" "+x.p+" "+x.status+" "+x.error)});
 if(!flags["sem-sondas"]&&(modo==="verificacao"||modo==="liberado"&&flags["release-travado"])){
  const rl=await call(base+F+"release",{method:"POST",body:{prova:"r156-trava"}});
  ok("T2_release_travado",rl.status===503&&rl.error==="f11_production_release_locked",{status:rl.status,error:rl.error});
 }
 if(modo==="encerrado"){
  for(const p of [F+"progress",A+"list",A+"progress",A+"content/x",F+"release"]){
   const r=await call(base+p,{method:p.endsWith("release")?"POST":"GET",body:p.endsWith("release")?{prova:"r156"}:undefined});
   ok("T3_encerrado_"+p.replace(/\W+/g,"_"),r.status===503&&r.error==="f11_production_routes_locked",{status:r.status,error:r.error});
  }
 }
 const s2=sqlState(c);
 ok("Z1_sem_alteracao_durante_sondas",JSON.stringify(s2)===JSON.stringify(s));
 const r={formato:"f11e-r156-estado-1",modo,executadoEm:new Date().toISOString(),checks:ck,sondas:probes,
  gate:ck.every(x=>x.ok)?"PASS":"FALHOU"};
 writeJson(join(dir,"estado-"+modo+".json"),r);
 console.log(JSON.stringify({ESTADO:modo,gate:r.gate,checks:ck.map(x=>x.id+":"+(x.ok?"OK":"FALHA"))}));
 if(r.gate!=="PASS")console.log(JSON.stringify(ck.filter(x=>!x.ok)));
 process.exitCode=r.gate==="PASS"?0:3;
}
async function pdfs(dir){
 const k=pacote(),c=k.destino.empresaId,base="/api/v1/companies/"+c;
 const ls=await call(base+A+"list");
 if(ls.status!==200)throw Error("F11E_LISTA_ANEXOS "+ls.status+" "+ls.error);
 const items=[...ls.data.items].sort((a,b)=>(a.aba+a.idOrigem+a.campo).localeCompare(b.aba+b.idOrigem+b.campo));
 const out=[];
 for(let i=0;i<items.length;i++){
  const it=items[i];
  const r=await call(base+A+"content/"+it.id,{raw:true});
  const e={n:i+1,refId:it.id,aba:it.aba,idOrigem:it.idOrigem,campo:it.campo,status:r.status,error:r.error||null};
  if(r.status===200){
   const file=String(i+1).padStart(2,"0")+".pdf";
   writeFileSync(join(dir,file),r.bytes);
   Object.assign(e,{arquivo:file,bytes:r.bytes.byteLength,sha256:sha(r.bytes),refHeaderConfere:r.ref===it.id,
    pdf:Buffer.from(r.bytes.subarray(0,5)).toString("latin1")==="%PDF-",cacheNoStore:/no-store/.test(r.cache||"")});
  }
  out.push(e);
 }
 const m={formato:"f11e-r156-pdfs-baixados-1",mecanismo:"GET /legacy-attachments/content/<ref> (Worker -> Google Drive da empresa, conexao oficial)",
  baixadoEm:new Date().toISOString(),total:items.length,baixados:out.filter(x=>x.status===200).length,itens:out};
 writeJson(join(dir,"manifest.json"),m);
 console.log(JSON.stringify({PDFS:m.baixados+"/"+m.total,falhas:out.filter(x=>x.status!==200).map(x=>x.n+":"+x.status+" "+x.error),
  sha12:out.map(x=>x.sha256?.slice(0,12)||null)}));
 process.exitCode=m.baixados===k.importacao.anexos&&m.total===k.importacao.anexos?0:3;
}
async function release(dir){
 const k=pacote(),c=k.destino.empresaId,base="/api/v1/companies/"+c;
 const confirm="LIBERAR "+k.importacao.registros+" REGISTROS";
 if(process.env.F11E_RELEASE_CONFIRMACAO!==confirm)throw Error("F11E_RELEASE_EXIGE_CONFIRMACAO_EXPLICITA");
 const journal=join(dir,"release-journal.jsonl");
 if(existsSync(journal)&&/"fase":"tentativa"/.test(readFileSync(journal,"utf8")))
  throw Error("F11E_RELEASE_JA_TENTADO_NUNCA_REPETIR_CONSULTE_O_ESTADO");
 const j=(fase,d={})=>appendFileSync(journal,JSON.stringify({t:new Date().toISOString(),fase,...d})+"\n");
 // E1: rechecagem imediatamente antes.
 const s=sqlState(c);
 const me=await call("/api/v1/me");
 const pg=await call(base+F+"progress");const ap=await call(base+A+"progress");
 const pre={me:me.status===200&&me.data?.user?.email===OPERATOR,ativo:Number(s.ativo),estado:s.estado,cursor:s.cursor,total:s.total,
  fp:s.fingerprint===k.importacao.fingerprint,anexos:Number(s.anexosVerificados)===k.importacao.anexos&&Number(s.anexos)===k.importacao.anexos,
  intencoes:Number(s.intencoesAbertas),progress:pg.status===200&&pg.data?.job?.estado==="CONFERENCIA",
  anexosApi:ap.status===200&&ap.data?.remaining===0,envios:Number(s.enviosNaoLegado)};
 const preOk=pre.me&&pre.ativo===0&&pre.estado==="CONFERENCIA"&&Number(pre.cursor)===Number(pre.total)&&pre.fp&&pre.anexos&&
  pre.intencoes===0&&pre.progress&&pre.anexosApi&&pre.envios===0;
 j("E1",{ok:preOk,...pre});
 if(!preOk){console.log(JSON.stringify({RELEASE:"NAO_EXECUTADO_E1_FALHOU",pre}));process.exitCode=3;return;}
 j("tentativa",{rota:"POST legacy-import-batch/release",confirmacao:confirm});
 let r=null,erroRede=null;
 try{r=await call(base+F+"release",{method:"POST",body:{fingerprint:k.importacao.fingerprint,confirm}});}
 catch(e){erroRede=String(e?.message||e).slice(0,120);}
 j("resposta",{status:r?.status??null,error:r?.error??null,released:r?.data?.released??null,estado:r?.data?.job?.estado??null,erroRede});
 // Sempre consultar o estado (nunca repetir).
 const after=sqlState(c);const pg2=await call(base+F+"progress");
 j("estado-apos",{ativo:Number(after.ativo),estado:after.estado,progress:pg2.data?.job?.estado??pg2.error});
 const executado=after.estado==="LIBERADO"&&Number(after.ativo)===1;
 const resultado=executado?(r?.status===200&&r.data?.released===true?"EXECUTADO":"EXECUTADO_RESPOSTA_INCONCLUSIVA"):
  (after.estado==="CONFERENCIA"&&Number(after.ativo)===0?"NAO_EXECUTADO":"ESTADO_INESPERADO");
 j("resultado",{resultado});
 writeJson(join(dir,"release.json"),{formato:"f11e-r156-release-1",executadoEm:new Date().toISOString(),pre,
  resposta:{status:r?.status??null,error:r?.error??null,released:r?.data?.released??null,erroRede},
  apos:{ativo:Number(after.ativo),estado:after.estado,lote:after.lote},resultado});
 console.log(JSON.stringify({RELEASE:resultado,status:r?.status??null,error:r?.error??null,erroRede,
  apos:{ativo:after.ativo,estado:after.estado,lote:after.lote}}));
 process.exitCode=executado?0:3;
}
// E3: inventario remoto integral (impressao digital por tabela) x inventario do backup pre-RELEASE (R156).
async function posRelease(dir){
 const k=pacote(),c=k.destino.empresaId;
 const meta=JSON.parse(readFileSync(resolve(flags["backup-metadados"]),"utf8"));
 if(meta.empresa!==c||meta.modoBk9!=="pre-release")throw Error("F11E_METADADOS_NAO_SAO_DO_BACKUP_PRE_RELEASE");
 const snap=snapshot();
 const before=meta.inventario.pos.tabelas,afterInv=snap.inventario;
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const changed=Object.keys({...before,...afterInv}).filter(t=>!same(before[t],afterInv[t])).sort();
 const ALLOWED=["empresas","f11_migracao_jobs","lotes_migracao"];
 const e=lit(c);
 const rows=query("SELECT (SELECT ativo FROM empresas WHERE id="+e+") AS ativo,"+
  "(SELECT COUNT(*) FROM empresas WHERE id<>"+e+") AS outrasEmpresas,"+
  "(SELECT estado FROM f11_migracao_jobs WHERE empresa_id="+e+") AS job,"+
  "(SELECT COUNT(*) FROM f11_migracao_jobs) AS jobsTotal,"+
  "(SELECT l.estado||'/'||l.conferencia FROM lotes_migracao l JOIN f11_migracao_jobs j ON j.id=l.id AND j.empresa_id=l.empresa_id WHERE l.empresa_id="+e+") AS lote")[0];
 const ck=[];const ok=(id,pass,d={})=>ck.push({id,ok:!!pass,...d});
 ok("E3_1_job_liberado_empresa_ativa",rows.job==="LIBERADO"&&Number(rows.ativo)===1,{job:rows.job,ativo:rows.ativo});
 ok("E3_2_lote_aprovado",rows.lote==="APROVADO/VALIDADO",{lote:rows.lote});
 ok("E3_3_somente_tabelas_do_release_mudaram",changed.every(t=>ALLOWED.includes(t))&&ALLOWED.every(t=>changed.includes(t)),
  {alteradas:changed});
 ok("E3_4_contagens_identicas",Object.keys(before).every(t=>before[t]?.linhas===afterInv[t]?.linhas),
  {divergentes:Object.keys(before).filter(t=>before[t]?.linhas!==afterInv[t]?.linhas)});
 ok("E3_5_esquema_identico",same(meta.esquemaRemoto,snap.esquema));
 ok("E3_6_job_unico",Number(rows.jobsTotal)===1,{jobsTotal:rows.jobsTotal});
 const r={formato:"f11e-r156-pos-release-1",executadoEm:new Date().toISOString(),checks:ck,tabelasAlteradas:changed,
  gate:ck.every(x=>x.ok)?"PASS":"FALHOU"};
 writeJson(join(dir,"pos-release.json"),r);
 console.log(JSON.stringify({POS_RELEASE:r.gate,alteradas:changed,checks:ck.map(x=>x.id+":"+(x.ok?"OK":"FALHA"))}));
 process.exitCode=r.gate==="PASS"?0:3;
}
// G: smoke autenticado NAO destrutivo (somente GET; nunca picker-session, que devolve token).
const count=d=>{if(!d||typeof d!=="object")return null;for(const v of Object.values(d))if(Array.isArray(v))return v.length;return null;};
async function smoke(dir){
 const k=pacote(),c=k.destino.empresaId,base="/api/v1/companies/"+c,ck=[];
 const ok=(id,pass,d={})=>ck.push({id,ok:!!pass,...d});
 const s=sqlState(c);
 for(const [m,p] of [["GET","/api/v1/me"],["GET",base+"/finance/titles"],["GET",base+"/licitacoes"]]){
  const r=await call(p,{method:m,auth:false});
  ok("G0_sem_sessao_"+p.replace(base,"").replace(/\W+/g,"_"),[302,401,403].includes(r.status),{status:r.status,destino:r.location});
 }
 const me=await call("/api/v1/me");
 ok("G1_login_operadora",me.status===200&&me.data?.user?.email===OPERATOR,{status:me.status});
 const cs=await call("/api/v1/companies");
 const lista=cs.data?.companies||[];
 ok("G2_empresa_e_permissoes",cs.status===200&&lista.some(x=>x.id===c),{status:cs.status,empresas:lista.length,
  papel:lista.find(x=>x.id===c)?.role||lista.find(x=>x.id===c)?.papel||null,ativa:lista.find(x=>x.id===c)?.active??lista.find(x=>x.id===c)?.ativo??null});
 const ctx=await call(base+"/context");ok("G3_contexto_empresa",ctx.status===200,{status:ctx.status,error:ctx.error});
 // Mes de referencia para rotas que exigem ?month= (somente leitura).
 const mes=new Date().toISOString().slice(0,7);
 const areas=[["dashboard_caixa","/cash/overview?month="+mes],["licitacoes","/licitacoes?state=all&limit=50"],
  ["orgaos","/orgaos?state=all&limit=50"],["fornecedores","/fornecedores?state=all&limit=50"],
  ["titulos","/finance/titles?state=all&limit=50"],["recorrencias","/finance/recurrences?state=all&limit=50"],
  ["mensal","/finance/monthly?month="+mes],["recebiveis","/cash/receivables"],
  ["compromissos","/commercial/commitments"],["compras","/commercial/purchases"],
  ["remessas","/fulfillment/shipments"],["notas","/fulfillment/invoices"],["receitas","/income?month="+mes],
  ["historico_eventos","/tools/audit?scope=events"],["historico_operacoes","/tools/audit?scope=operations"],
  ["configuracoes","/tools/settings"],["notificacoes","/tools/notifications"],["gestao_acessos","/tools/members"],
  ["restricoes","/tools/restrictions"],["orcamentos","/tools/quotes"],["armazenamento","/storage"],
  ["documentos","/files"],["documentos_capacidades","/files/capabilities"]];
 // Indisponibilidade por configuracao nao autorizada nesta rodada (nao habilitar): classe PENDENTE_CONFIGURACAO.
 // R157: com --exigir-f8 a F8 Drive deve responder 200 (ativada em PROD na R157).
 const PEND_CONFIG=flags["exigir-f8"]?{}:{f8_not_enabled:"F8 Drive (LICITA_PROD_F8_DRIVE_ENABLED) nao configurado em PROD"};
 const res={};
 for(const [id,p] of areas){
  const r=await call(base+p);
  const pend=r.status===503&&PEND_CONFIG[r.error];
  res[id]={status:r.status,error:r.error,itens:count(r.data),...(pend?{pendenteConfig:pend}:{})};
  if(pend)ok("G_"+id,true,{status:r.status,error:r.error,classe:"PENDENTE_CONFIGURACAO"});
  else ok("G_"+id,r.status===200,{status:r.status,error:r.error,itens:count(r.data)});
 }
 // Listagens completas (cursor da propria API) comparadas com o banco.
 const todos=async p=>{let after=null,n=0;const itens=[];for(let i=0;i<40;i++){
  const r=await call(base+p+(after?"&after="+after:""));if(r.status!==200)return {status:r.status,error:r.error,total:null,itens};
  const a=r.data?.items||[];n+=a.length;itens.push(...a);after=r.data?.nextCursor||null;if(!after)break;}
  return {status:200,total:n,itens};};
 const e=lit(c);
 const qt=query("SELECT (SELECT COUNT(*) FROM licitacoes WHERE empresa_id="+e+") AS licitacoes,"+
  "(SELECT COUNT(*) FROM orgaos WHERE empresa_id="+e+") AS orgaos,"+
  "(SELECT COUNT(*) FROM fornecedores WHERE empresa_id="+e+") AS fornecedores,"+
  "(SELECT COUNT(*) FROM titulos_pagar WHERE empresa_id="+e+") AS titulos,"+
  "(SELECT COUNT(*) FROM recorrencias WHERE empresa_id="+e+") AS recorrencias")[0]||{};
 const completos={};
 for(const [id,p] of [["licitacoes","/licitacoes?state=all&limit=50"],["orgaos","/orgaos?state=all&limit=50"],
  ["fornecedores","/fornecedores?state=all&limit=50"],["titulos","/finance/titles?state=all&limit=50"],
  ["recorrencias","/finance/recurrences?state=all&limit=50"]]){
  const t=await todos(p);completos[id]={api:t.total,banco:Number(qt[id])};
  ok("G_lista_completa_"+id,t.status===200&&t.total===Number(qt[id]),{status:t.status,error:t.error||null,api:t.total,banco:Number(qt[id])});
  if(id==="titulos"&&t.status===200){
   const soma=t.itens.reduce((x,y)=>x+Number(y.valor_nominal_cent||0),0);
   ok("G_titulos_valor_nominal",soma===Number(s.titulosCentavos),{api:soma,banco:Number(s.titulosCentavos)});
   // Baixas: detalhe de cada titulo (somente leitura).
   let baixas=0,cent=0,det=0,falhaDet=0;const chaves=new Set();
   for(const it of t.itens){const d=await call(base+"/finance/titles/"+it.id);det++;
    if(d.status!==200){falhaDet++;continue;}
    for(const [k,v] of Object.entries(d.data||{}))if(Array.isArray(v))chaves.add(k);
    const arr=Object.values(d.data||{}).find(v=>Array.isArray(v)&&v.some(x=>x&&typeof x==="object"&&("valor_pago_cent" in x)))||[];
    baixas+=arr.length;cent+=arr.reduce((x,y)=>x+Number(y.valor_pago_cent||0),0);}
   ok("G_titulo_detalhe",falhaDet===0,{detalhes:det,falhas:falhaDet,listas:[...chaves]});
   ok("G_baixas_via_api",baixas===Number(s.baixas)&&cent===Number(s.baixasCentavos),
    {api:baixas,apiCentavos:cent,banco:Number(s.baixas),bancoCentavos:Number(s.baixasCentavos)});
  }
 }
 res.completos=completos;
 const s2=sqlState(c);
 ok("G_sem_alteracao",JSON.stringify(s2)===JSON.stringify(s),{});
 const r={formato:"f11e-r156-smoke-1",executadoEm:new Date().toISOString(),checks:ck,areas:res,sql:{titulos:s.titulos,
  titulosCentavos:s.titulosCentavos,baixas:s.baixas,baixasCentavos:s.baixasCentavos,ativo:s.ativo,job:s.estado}};
 writeJson(join(dir,"smoke-g.json"),r);
 console.log(JSON.stringify({SMOKE_G:ck.filter(x=>x.ok).length+"/"+ck.length,falhas:ck.filter(x=>!x.ok).map(x=>x.id+"("+x.status+" "+(x.error||"")+")"),
  itens:Object.fromEntries(Object.entries(res).map(([k2,v])=>[k2,v.itens]))}));
}
const fase=process.argv[2];
if(/prod-r156\.mjs$/.test(process.argv[1]||"")){
 const dir=flags.saida&&resolve(flags.saida);
 const run={estado:()=>estado(dir),pdfs:()=>pdfs(dir),release:()=>release(dir),"pos-release":()=>posRelease(dir),smoke:()=>smoke(dir)}[fase];
 if(!run||!dir||!flags.pacote)console.log("uso: estado|pdfs|release|pos-release|smoke --saida <dir> --pacote <dir-pacote>");
 else{mkdirSync(dir,{recursive:true});run().catch(e=>{console.error(String(e.message).slice(0,300));process.exitCode=1;});}
}
