#!/usr/bin/env node
// F11E — pipeline unica de migracao/auditoria local do legado Lunaris Licita.
// Executada dentro do conteiner `migrador` (sem rede). Comandos:
//   validar            ambiente + suites sinteticas + fonte + importacao real local
//                      + resiliencia + auditoria independente + relatorio HTML/JSON
//   consultar          mostra o ultimo resultado sem reimportar (--reauditar opcional)
//   preparar-promocao  gera o pacote verificavel e ensaia o mecanismo localmente
//   promover           promocao (padrao: ensaio local); real exige todas as travas
//   testes             somente as suites sinteticas
import {spawnSync} from "node:child_process";
import {existsSync,readFileSync,writeFileSync,mkdirSync,appendFileSync,copyFileSync,
 readdirSync,renameSync,statSync,cpSync} from "node:fs";
import {join,basename} from "node:path";
import {createHash,randomBytes,webcrypto} from "node:crypto";
import {lookup} from "node:dns/promises";
import {inspectLegacyWorkbook} from "../../web/src/r7/legacy-snapshot-core.mjs";
import {buildLegacyImportPlan} from "../../web/src/r7/legacy-import-plan.mjs";
import {checkBatchPlan,F11_BATCH_SIZE} from "../../web/src/r7/legacy-import-chunks.mjs";
import {resilienceScenario,persistentImport,persistentReplay} from "./lib/scenarios.mjs";
import {findSqlite,migrationFiles,COMPANY_RE} from "./lib/local-d1.mjs";
import {buildPackage,validatePromotion,rehearsal,readWrangler,occupancySQL,postImportSQL,
 confirmationText,sha256,PROD_D1_NAME} from "./lib/promotion.mjs";
import {renderHtml} from "./lib/report.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;

const DADOS=process.env.F11E_DADOS||"/dados";
const FONTE=process.env.F11E_FONTE||"/privado/fonte";
const ANEXOS_IN=process.env.F11E_ANEXOS||"/privado/anexos";
const SAIDA=process.env.F11E_SAIDA||"/saida";
const TMP=process.env.F11E_TMP||"/work/tmp";
const COMPANY=process.env.F11E_EMPRESA_ID||"f11e-local-operadora";
const PERSIST=join(DADOS,"d1-real","atual");
const argv=process.argv.slice(2);
const cmd=argv[0]||"ajuda";
const flags={};
for(let i=1;i<argv.length;i++){
 const a=argv[i];
 if(!a.startsWith("--"))continue;
 const k=a.slice(2);
 if(i+1<argv.length&&!argv[i+1].startsWith("--")){flags[k]=argv[++i];}else flags[k]=true;
}
const runId=new Date().toISOString().replace(/[-:]/g,"").replace(/\..*/,"Z")+"-"+randomBytes(3).toString("hex");
const LOGDIR=join(DADOS,"logs",runId);
mkdirSync(LOGDIR,{recursive:true});mkdirSync(TMP,{recursive:true});
const log=(etapa,msg,data)=>{
 const line={t:new Date().toISOString(),etapa,msg,...(data?{data}:{})};
 appendFileSync(join(LOGDIR,"pipeline.jsonl"),JSON.stringify(line)+"\n");
 console.log("["+etapa+"] "+msg+(data?" "+JSON.stringify(data).slice(0,400):""));
};
const fileSha=p=>createHash("sha256").update(readFileSync(p)).digest("hex");
const writeJson=(p,v)=>{writeFileSync(p,JSON.stringify(v,null,1));return p;};
const code=()=>{try{return JSON.parse(readFileSync(".f11e-codigo.json","utf8"));}catch{return {commit:process.env.F11E_CODE_SHA||null};}};

// ------------------------------------------------------------------ ambiente
async function stageAmbiente(){
 const v=(bin,args)=>{const r=spawnSync(bin,args,{encoding:"utf8"});return (r.stdout||r.stderr||"").trim().split("\n")[0];};
 let network="isolada";
 try{await lookup("cloudflare.com");network="DISPONIVEL";}catch{network="isolada";}
 let repoReadOnly=false;
 try{writeFileSync("/repo/.f11e-write-probe","x");}catch(e){repoReadOnly=e.code==="EROFS"||e.code==="EACCES";}
 const pkg=p=>{try{return JSON.parse(readFileSync(p,"utf8")).version;}catch{return null;}};
 const env={node:process.version,python:v(process.env.LICITA_PYTHON||"python3",["--version"]),
  openpyxl:v(process.env.LICITA_PYTHON||"python3",["-c","import openpyxl;print(openpyxl.__version__)"]),
  git:v("git",["--version"]),miniflare:pkg("node_modules/miniflare/package.json"),
  wrangler:pkg("node_modules/wrangler/package.json"),conteiner:process.env.F11E_IN_CONTAINER==="1",
  rede:network,repoSomenteLeitura:repoReadOnly,volumeDados:DADOS,
  fonteMontada:existsSync(FONTE),saidaMontada:existsSync(SAIDA),empresaLocal:COMPANY};
 log("ambiente","verificado",env);
 return env;
}
// -------------------------------------------------------------------- suites
function summarize(out){
 const lines=out.split("\n");
 const num=k=>lines.map(l=>new RegExp("^(?:# |\u2139 )"+k+" (\\d+)\\s*$").exec(l)).filter(Boolean)
  .map(m=>Number(m[1])).reduce((a,b)=>a+b,0);
 const markers=lines.filter(l=>/^[A-Z0-9_]{6,}(?::| )/.test(l)&&/PASS|FAIL|ERROR|BLOCKED|DEBT/.test(l))
  .map(l=>l.split(/[: ]/)[0]);
 // Nomes das falhas (reporter spec: "\u2716 nome (N ms)"), sem duplicatas da secao "failing tests".
 const failed=[...new Set(lines.map(l=>/^\u2716 (.+?) \(\d+(?:\.\d+)?ms\)\s*$/.exec(l)).filter(Boolean)
  .map(m=>m[1]))];
 return {tests:num("tests"),pass:num("pass"),fail:num("fail"),markers:[...new Set(markers)].slice(0,12),failed};
}
// Falhas reproduzidas no commit-base e76832d (clone limpo, sem nenhum arquivo F11E):
// testes desatualizados em relacao a M018/F11D. Nao sao corrigidas aqui; so sao
// classificadas como PREEXISTENTES quando o conjunto de falhas e EXATAMENTE este.
const FALHAS_PREEXISTENTES={
 unit:["Release F8/F9: F11 e Gabi fora do roteador ativo",
  "E5 D1 HML primeiro estágio é plano puro e banco explicitamente pinado",
  "E5 D1 HML plano não aceita banco ou UUID de outra conta",
  "E5 D1 HML bloqueia sequência de migration adulterada ou arquivo inicial errado"],
 "legacy-d1":["M016 preserves M015 and 21-tab staged relational import commits atomically",
  "second application of same fingerprint fails without creating duplicate entries",
  "cross-tenant batch insert fails against composite staging FK",
  "470 synthetic rows: a single D1 batch does not silently truncate"]};
function stageSuites(){
 const unit=readdirSync("web/tests").filter(f=>f.endsWith(".test.mjs")).sort().map(f=>"web/tests/"+f);
 const list=[
  {id:"unit",nome:"Testes unitários web/tests (todas, inclui F11/F11B/F11D)",args:["--test",...unit]},
  {id:"h1a",nome:"F11 H1A — 486 registros sintéticos, 93 NEXT em Miniflare",args:["tools/f11-h1a-local-check.mjs"],expect:/F11_H1A_LOCAL_GATE_PASS/},
  {id:"f11d",nome:"F11D HTTP Workerd + gates locais (unit, D1 M018, typecheck, build, Context diferencial)",args:["tools/f11d-http-local-check.mjs"],expect:/F11D_HTTP_AND_LOCAL_SCOPED_GATES_PASS/},
  {id:"legacy-d1",nome:"F11 importação D1 integral (sintético)",args:["--test","web/integration/f11-legacy-import-d1.test.mjs"]},
  {id:"batches-d1",nome:"F11B lotes D1 (BEGIN/NEXT/FINISH/RELEASE, sintético)",args:["--test","web/integration/f11-batches-d1.test.mjs"]},
  {id:"f11e",nome:"F11E migrador (sintético: falhas, retomada, auditor, travas de promoção)",args:["--test","tools/f11e/f11e.test.mjs"]},
  {id:"context-delta",nome:"Context: verificador diferencial (sem regressões vs base do PR)",args:["tools/f11-context-delta-check.mjs"],expect:/F11_CONTEXT_DELTA_PASS/},
  {id:"context-full",nome:"Context: verificador canônico completo (dívida histórica conhecida)",args:["tools/verify-context.mjs",".","context.config.json"],informativo:true}
 ];
 const only=flags.suites?String(flags.suites).split(","):null;
 const results=[];
 for(const s of list){
  if(only&&!only.includes(s.id))continue;
  const t0=Date.now();
  log("suites","executando "+s.id);
  const r=spawnSync(process.execPath,s.args,{encoding:"utf8",maxBuffer:256*1024*1024,
   timeout:30*60*1000,env:{...process.env,FORCE_COLOR:"0",NO_COLOR:"1"}});
  const out=(r.stdout||"")+"\n"+(r.stderr||"");
  writeFileSync(join(LOGDIR,"suite-"+s.id+".log"),out);
  const sum=summarize(out);
  let ok=r.status===0&&(!s.expect||s.expect.test(out));
  let status=ok?"PASS":(s.informativo?"INFORMATIVO":"FAIL");
  const known=FALHAS_PREEXISTENTES[s.id];
  if(status==="FAIL"&&known&&r.status===1&&sum.failed.length===known.length&&
   known.every(n=>sum.failed.includes(n)))status="FAIL_PREEXISTENTE";
  let resumo=sum.tests?`${sum.pass}/${sum.tests} testes PASS, ${sum.fail} falhas`:"";
  if(s.id==="context-full"){const m=/"errors":(\d+)/.exec(out);resumo=`exit ${r.status}; ${m?m[1]:"?"} erros históricos (não é gate)`;}
  if(sum.markers.length)resumo+=(resumo?" · ":"")+sum.markers.join(", ");
  if(r.error)resumo+=" · erro: "+String(r.error.message).slice(0,80);
  results.push({id:s.id,nome:s.nome,status,exitCode:r.status,ms:Date.now()-t0,resumo,
   falhas:sum.failed.slice(0,20),
   log:join(LOGDIR,"suite-"+s.id+".log"),informativo:!!s.informativo});
  log("suites",s.id+" -> "+status,{exit:r.status,resumo});
 }
 return results;
}
// --------------------------------------------------------------------- fonte
async function stageFonte(){
 const rows=join(FONTE,"snapshot","rows.json"),man=join(FONTE,"snapshot","manifest.json"),
  xlsx=join(FONTE,"fonte","Boletos.xlsx");
 if(!existsSync(rows)||!existsSync(man)){
  const motivo="rows.json/manifest.json não encontrados em "+FONTE+" (F11E_FONTE_DIR)";
  log("fonte","BLOQUEADA_POR_FONTE",{motivo});
  return {status:"BLOQUEADA_POR_FONTE",motivo};
 }
 const bytes=readFileSync(rows);
 if(bytes.length<20||bytes.length>1500000)return {status:"BLOQUEADA_POR_FONTE",motivo:"tamanho do rows.json fora do limite"};
 const manifest=JSON.parse(readFileSync(man,"utf8"));
 const rowsSha256=sha256(bytes),xlsxSha256=existsSync(xlsx)?fileSha(xlsx):null;
 const book=JSON.parse(bytes.toString("utf8"));
 const integrity=await inspectLegacyWorkbook(book);
 const plan=await buildLegacyImportPlan(book,{companyId:COMPANY});
 let statements=null;
 if(!plan.summary.blocked)statements=checkBatchPlan(plan);
 const dest=join(DADOS,"fonte",rowsSha256);
 mkdirSync(dest,{recursive:true});
 if(!existsSync(join(dest,"rows.json"))){
  copyFileSync(rows,join(dest,"rows.json"));copyFileSync(man,join(dest,"manifest.json"));
  if(xlsxSha256)copyFileSync(xlsx,join(dest,"Boletos.xlsx"));
 }
 if(fileSha(join(dest,"rows.json"))!==rowsSha256)throw Error("F11E_COPIA_PRIVADA_DIVERGENTE");
 const provenance={status:"ENCONTRADA",origemMontada:"F11E_FONTE_DIR -> /privado/fonte (somente leitura)",
  manifesto:{titulo:manifest.source_title,tipo:manifest.source_type,abas:manifest.source_tabs,
   campos:manifest.source_fields,registros:manifest.records_with_primary_key,
   correcaoAutorizada:manifest.payment_correction?{aba:manifest.payment_correction.tab,
    linha:manifest.payment_correction.line,campo:manifest.payment_correction.field}:null},
  rowsSha256,rowsBytes:bytes.length,rowsShaConfere:manifest.rows_json_sha256===rowsSha256,
  xlsxSha256,xlsxShaConfere:!!xlsxSha256&&manifest.source_xlsx_sha256===xlsxSha256,
  manifestSha256:fileSha(man),abas:integrity.tabs,campos:integrity.schemaFields,
  registros:plan.summary.records,quarentena:integrity.quarantined,
  excecoes:integrity.exceptions.map(e=>({tab:e.tab,line:e.line,code:e.reason})),
  snapshotDigest:integrity.snapshotDigest,planFingerprint:plan.fingerprint,
  bloqueadoPeloPlano:plan.summary.blocked,statements,
  nextEstimados:statements?Math.ceil(statements/F11_BATCH_SIZE):null,
  anexosReferenciados:plan.summary.attachmentsPending,financeiroPlano:plan.summary.financial,
  divergenciasPlano:[...plan.summary.issues,...plan.summary.warnings].map(x=>({tab:x.tab,line:x.line,code:x.code})),
  copiaPrivada:dest};
 if(!provenance.rowsShaConfere||(xlsxSha256&&!provenance.xlsxShaConfere)){
  provenance.status="BLOQUEADA_POR_FONTE";provenance.motivo="hash diferente do manifesto";
 }
 if(integrity.quarantined||plan.summary.blocked){
  provenance.status="BLOQUEADA_POR_FONTE";provenance.motivo="snapshot com quarentena/bloqueio no plano F11";
 }
 log("fonte",provenance.status,{registros:provenance.registros,rowsSha256,planFingerprint:plan.fingerprint,
  statements,next:provenance.nextEstimados,anexos:provenance.anexosReferenciados});
 return {...provenance,book,plan,paths:{rows:join(dest,"rows.json"),manifest:join(dest,"manifest.json"),
  xlsx:xlsxSha256?join(dest,"Boletos.xlsx"):null}};
}
// -------------------------------------------------------------------- anexos
function stageAnexos(){
 const out={entrada:ANEXOS_IN,mapa:false,pdfsNaEntrada:0,copiados:[],rejeitados:[],nota:""};
 if(!existsSync(ANEXOS_IN)){out.nota="Diretório de PDFs não montado.";return out;}
 const files=readdirSync(ANEXOS_IN);
 out.pdfsNaEntrada=files.filter(f=>/\.pdf$/i.test(f)).length;
 const mapPath=join(ANEXOS_IN,"mapa.json");
 if(!existsSync(mapPath)){
  out.nota=out.pdfsNaEntrada?`${out.pdfsNaEntrada} PDF(s) sem mapa.json (aba/idOrigem/campo/arquivo); nada foi associado.`:
   "Nenhum PDF real foi fornecido em F11E_ANEXOS_DIR; os documentos seguem pendentes.";
  return out;
 }
 out.mapa=true;
 const dest=join(DADOS,"anexos");mkdirSync(dest,{recursive:true});
 for(const m of JSON.parse(readFileSync(mapPath,"utf8"))){
  const src=join(ANEXOS_IN,basename(String(m.arquivo||"")));
  if(!existsSync(src)){out.rejeitados.push({aba:m.aba,campo:m.campo,motivo:"arquivo_ausente"});continue;}
  const b=readFileSync(src);
  if(b.subarray(0,5).toString("latin1")!=="%PDF-"||b.length>8*1024*1024){
   out.rejeitados.push({aba:m.aba,campo:m.campo,motivo:"nao_pdf_ou_maior_que_8MB"});continue;}
  const digest=sha256(b),to=join(dest,digest+".pdf");
  if(!existsSync(to))writeFileSync(to,b);
  out.copiados.push({aba:m.aba,idOrigem:m.idOrigem,campo:m.campo,sha256:digest,bytes:b.length,caminho:to});
 }
 writeJson(join(dest,"verificados.json"),out.copiados);
 out.nota=`${out.copiados.length} PDF(s) copiados para o volume privado e validados por SHA-256.`;
 return out;
}
// ----------------------------------------------------------------- auditoria
function runAuditor(fonte,sqlite,anexos){
 const outPath=join(LOGDIR,"auditoria.json");
 const args=["tools/f11e/auditor.py","--db",sqlite,"--fonte",fonte.paths.rows,"--manifest",fonte.paths.manifest,
  "--empresa",COMPANY,"--fingerprint",fonte.planFingerprint,"--migrations","migrations","--saida",outPath];
 if(fonte.paths.xlsx)args.push("--xlsx",fonte.paths.xlsx);
 if(anexos?.copiados?.length)args.push("--anexos-verificados",join(DADOS,"anexos","verificados.json"));
 const r=spawnSync(process.env.LICITA_PYTHON||"python3",args,{encoding:"utf8",maxBuffer:64*1024*1024});
 writeFileSync(join(LOGDIR,"auditor.log"),(r.stdout||"")+"\n"+(r.stderr||""));
 if(r.status!==0)throw Error("F11E_AUDITOR_FALHOU "+String(r.stderr||"").split("\n").filter(Boolean).slice(-2).join(" | ").slice(0,300));
 return JSON.parse(readFileSync(outPath,"utf8"));
}
function digestOf(sqlite){
 const r=spawnSync(process.env.LICITA_PYTHON||"python3",["tools/f11e/auditor.py","--db",sqlite,"--digest-only"],
  {encoding:"utf8",maxBuffer:64*1024*1024});
 if(r.status!==0)throw Error("F11E_DIGEST_FALHOU");
 return JSON.parse(r.stdout);
}
// -------------------------------------------------------- importacao real
async function stageImportacaoReal(fonte){
 const metaPath=join(DADOS,"d1-real","meta.json");
 if(existsSync(PERSIST)&&existsSync(metaPath)){
  const meta=JSON.parse(readFileSync(metaPath,"utf8"));
  if(meta.planFingerprint!==fonte.planFingerprint||meta.empresa!==COMPANY){
   if(!flags["substituir-banco"])throw Error("F11E_BANCO_LOCAL_DE_OUTRO_SNAPSHOT: use --substituir-banco "+
    "(o banco atual sera ARQUIVADO em /dados/arquivo, nunca apagado)");
   const arch=join(DADOS,"arquivo","d1-real-"+runId);
   mkdirSync(join(DADOS,"arquivo"),{recursive:true});
   renameSync(join(DADOS,"d1-real"),arch);
   log("importacao","banco anterior arquivado",{destino:arch});
  }
 }
 mkdirSync(join(DADOS,"d1-real"),{recursive:true});
 const imp=await persistentImport({persist:PERSIST,book:fonte.book,plan:fonte.plan,company:COMPANY,
  log:(k,d)=>log("importacao",k,d)});
 writeJson(metaPath,{planFingerprint:fonte.planFingerprint,empresa:COMPANY,rowsSha256:fonte.rowsSha256,
  criadoEm:imp.fresh?new Date().toISOString():undefined,ultimaExecucao:runId});
 const sqlite=findSqlite(PERSIST);
 const before=digestOf(sqlite.path);
 const replay=await persistentReplay({persist:PERSIST,book:fonte.book,plan:fonte.plan,company:COMPANY});
 const after=digestOf(sqlite.path);
 replay.tests.push({id:"P6",nome:"Reexecução não altera nenhuma linha (digest SHA-256 do banco inteiro)",
  status:before.digest===after.digest?"PASS":"FAIL",detalhe:{linhas:after.linhas,tabelas:after.tabelas}});
 log("importacao","concluida",{novo:imp.fresh,job:imp.job?.estado,cursor:imp.job?.cursor,
  reexecucao:replay.tests.map(t=>t.id+":"+t.status).join(",")});
 return {sqlite:sqlite.path,sqliteBytes:sqlite.bytes,novoBanco:imp.fresh,migrations:imp.migrations,
  passos:imp.steps,job:replay.job||imp.job,companyActive:imp.companyActive,
  reexecucao:replay.tests,anexosProgresso:replay.attachmentsProgress,
  digestAntes:before.digest,digestDepois:after.digest};
}
// ---------------------------------------------------------------- relatorio
function decide(r){
 const motivos=[];
 const failing=(r.suites||[]).filter(s=>s.status==="FAIL");
 const pre=(r.suites||[]).filter(s=>s.status==="FAIL_PREEXISTENTE");
 const infra=failing.length?"FAIL":(pre.length?"FAIL_PREEXISTENTE":"PASS");
 if(failing.length)motivos.push("Suítes reprovadas: "+failing.map(s=>s.id).join(", "));
 if(pre.length)motivos.push("Suítes com falhas preexistentes (reproduzidas em e76832d sem F11E; testes desatualizados após M018): "+
  pre.map(s=>s.id+" ("+s.falhas.length+")").join(", "));
 const fonte=r.fonte?.status||"BLOQUEADA_POR_FONTE";
 if(fonte!=="ENCONTRADA")motivos.push("Fonte real: "+(r.fonte?.motivo||fonte));
 let dados="NAO_EXECUTADO";
 if(r.auditoria){
  const resil=[...(r.resiliencia||[]),...(r.importacaoReal?.reexecucao||[])].filter(t=>t.status!=="PASS");
  dados=r.auditoria.resumo.dados==="APROVADO"&&!resil.length?"APROVADO":"BLOQUEADO";
  if(r.auditoria.resumo.falhasCriticas)motivos.push(r.auditoria.resumo.falhasCriticas+" verificação(ões) crítica(s) da auditoria reprovada(s)");
  if(resil.length)motivos.push("Testes de retomada/reexecução reprovados: "+resil.map(t=>t.id).join(", "));
 }else if(r.erro)motivos.push("Erro: "+r.erro);
 const documentos=r.auditoria?r.auditoria.resumo.documentos:"NAO_EXECUTADO";
 if(r.auditoria&&documentos!=="APROVADO")motivos.push(`${r.auditoria.resumo.anexosPendentes}/${r.auditoria.resumo.anexosTotal} PDF(s) sem arquivo real recuperado e validado por SHA-256`);
 const nsup=(r.auditoria?.anexos||[]).filter(a=>!a.suportadoF11D).length;
 if(nsup)motivos.push(nsup+" referência(s) documental(is) em campo não suportado pelo canal F11D (RELEASE impossível sem ajuste)");
 const alerts=(r.auditoria?.checks||[]).filter(c=>c.status==="ALERTA");
 for(const c of alerts)motivos.push("Alerta "+c.id+": "+c.titulo);
 const geral=infra==="PASS"&&fonte==="ENCONTRADA"&&dados==="APROVADO"&&documentos==="APROVADO"?"APROVADO":"BLOQUEADO";
 const migracaoReal=fonte!=="ENCONTRADA"?"BLOQUEADA_POR_FONTE":(dados==="APROVADO"?
  (documentos==="APROVADO"?"APROVADA_LOCAL":"DADOS_APROVADOS_DOCUMENTOS_BLOQUEADA_POR_FONTE"):"BLOQUEADA");
 motivos.push("Promoção Cloudflare não executada nesta rodada (trava F11 503 no Worker, migrations M016–M018 e backup PROD pendentes)");
 return {geral,infraestrutura:infra,fonte,dados,documentos,migracaoReal,
  promocao:geral==="APROVADO"?"PRONTA_PARA_AUTORIZACAO":"NAO_PRONTA",motivos};
}
function publish(report){
 const dir=join(DADOS,"relatorios",report.id);mkdirSync(dir,{recursive:true});
 writeJson(join(dir,"relatorio.json"),report);
 writeFileSync(join(dir,"relatorio.html"),renderHtml(report));
 writeJson(join(DADOS,"relatorios","ultimo.json"),{id:report.id,caminho:join(dir,"relatorio.json")});
 const exported=[];
 if(existsSync(SAIDA)){
  try{
   const sd=join(SAIDA,"relatorios",report.id);mkdirSync(sd,{recursive:true});
   copyFileSync(join(dir,"relatorio.json"),join(sd,"relatorio.json"));
   copyFileSync(join(dir,"relatorio.html"),join(sd,"relatorio.html"));
   copyFileSync(join(dir,"relatorio.html"),join(SAIDA,"relatorio-ultimo.html"));
   copyFileSync(join(dir,"relatorio.json"),join(SAIDA,"relatorio-ultimo.json"));
   exported.push(join(sd,"relatorio.html"));
  }catch(e){log("relatorio","exportacao para /saida falhou",{erro:String(e.message).slice(0,120)});}
 }
 log("relatorio","publicado",{volume:join(dir,"relatorio.html"),saida:exported[0]||null});
 return dir;
}
function packageFingerprintFor(report,fonte){
 if(!fonte?.planFingerprint||!report.auditoria)return null;
 return sha256(JSON.stringify([fonte.planFingerprint,fonte.rowsSha256,fonte.xlsxSha256,report.codigo?.commit,
  migrationFiles("migrations").map(m=>[m.name,m.sha256]),report.auditoria.conteudo?.digest,report.resultado.geral]));
}
// ------------------------------------------------------------------ comandos
async function validar(){
 const report={id:runId,formato:"f11e-relatorio-1",modo:"validar",geradoEm:new Date().toISOString(),
  codigo:code(),empresaLocal:COMPANY,logs:LOGDIR};
 report.ambiente=await stageAmbiente();
 if(report.ambiente.rede!=="isolada")log("ambiente","ATENCAO: conteiner com rede; dados privados nao sao enviados, mas use o servico migrador (network_mode none)");
 report.suites=flags["pular-suites"]?[]:stageSuites();
 let fonte=null;
 try{
  fonte=await stageFonte();
  const {book,plan,paths,...pub}=fonte;report.fonte=pub;
  if(fonte.status==="ENCONTRADA"){
   report.anexosEntrada=stageAnexos();
   log("resiliencia","cenario em D1 descartavel com os dados reais");
   report.resiliencia=await resilienceScenario({book,plan,company:COMPANY,tmpRoot:TMP,
    log:(k,d)=>log("resiliencia",k,d)});
   log("resiliencia","resultado",{testes:report.resiliencia.map(t=>t.id+":"+t.status).join(",")});
   report.importacaoReal=await stageImportacaoReal(fonte);
   report.auditoria=runAuditor(fonte,report.importacaoReal.sqlite,report.anexosEntrada);
   log("auditoria","concluida",report.auditoria.resumo);
  }
 }catch(e){report.erro=String(e?.message||e).slice(0,400);log("erro",report.erro);}
 report.resultado=decide(report);
 report.pacoteFingerprint=packageFingerprintFor(report,fonte);
 publish(report);
 printSummary(report);
 process.exitCode=report.resultado.geral==="APROVADO"?0:(report.resultado.infraestrutura==="PASS"&&!report.erro?10:1);
}
function printSummary(r){
 const s=r.resultado;
 console.log("\n================ F11E RESULTADO ================");
 console.log("Resultado geral:   "+s.geral);
 console.log("Infraestrutura:    "+s.infraestrutura+"  ("+(r.suites||[]).map(x=>x.id+"="+x.status).join(" ")+")");
 console.log("Fonte real:        "+s.fonte+(r.fonte?.registros?"  ("+r.fonte.registros+" registros, rows.json "+String(r.fonte.rowsSha256).slice(0,16)+"…)":""));
 console.log("Dados:             "+s.dados);
 console.log("Documentos:        "+s.documentos);
 console.log("Migração real:     "+s.migracaoReal);
 console.log("Promoção:          "+s.promocao);
 for(const m of s.motivos)console.log("  - "+m);
 console.log("Relatório HTML:    F11E_SAIDA_DIR/relatorio-ultimo.html  (volume: "+join(DADOS,"relatorios",r.id,"relatorio.html")+")");
 console.log("================================================");
}
async function consultar(){
 const ptr=join(DADOS,"relatorios","ultimo.json");
 if(!existsSync(ptr)){console.log("Nenhuma execução registrada. Rode: docker compose run --rm migrador validar");process.exitCode=2;return;}
 const last=JSON.parse(readFileSync(JSON.parse(readFileSync(ptr,"utf8")).caminho,"utf8"));
 if(!flags.reauditar){
  if(existsSync(SAIDA)){copyFileSync(join(DADOS,"relatorios",last.id,"relatorio.html"),join(SAIDA,"relatorio-ultimo.html"));}
  printSummary(last);return;
 }
 const fonte=await stageFonte();
 if(fonte.status!=="ENCONTRADA"||!existsSync(PERSIST)){console.log("Reauditoria impossível: fonte ou banco local ausente.");process.exitCode=2;return;}
 const sqlite=findSqlite(PERSIST).path;
 const anexos=stageAnexos();
 const {book,plan,paths,...pub}=fonte;
 const report={...last,id:runId,modo:"consultar --reauditar",geradoEm:new Date().toISOString(),codigo:code(),
  fonte:pub,anexosEntrada:anexos,auditoria:runAuditor(fonte,sqlite,anexos),logs:LOGDIR,
  baseadoEm:last.id};
 report.resultado=decide(report);
 report.pacoteFingerprint=packageFingerprintFor(report,fonte);
 publish(report);printSummary(report);
}
async function prepararPromocao(){
 const ptr=join(DADOS,"relatorios","ultimo.json");
 if(!existsSync(ptr))throw Error("F11E_SEM_RELATORIO: rode validar antes");
 const report=JSON.parse(readFileSync(JSON.parse(readFileSync(ptr,"utf8")).caminho,"utf8"));
 const fonte=await stageFonte();
 if(fonte.status!=="ENCONTRADA")throw Error("F11E_FONTE_INDISPONIVEL");
 if(report.fonte?.planFingerprint!==fonte.planFingerprint)throw Error("F11E_RELATORIO_DE_OUTRO_SNAPSHOT: rode validar");
 const wrangler=readWrangler(".");
 const pkg=buildPackage({report,plan:fonte.plan,provenance:fonte,wrangler,
  migrations:migrationFiles("migrations"),code:code()});
 const dir=join(DADOS,"pacotes",pkg.pacoteFingerprint);mkdirSync(dir,{recursive:true});
 copyFileSync(fonte.paths.rows,join(dir,"book.json"));
 writeJson(join(dir,"pacote.json"),pkg);
 writeFileSync(join(dir,"ocupacao.sql"),occupancySQL());
 writeFileSync(join(dir,"pos-importacao.sql"),postImportSQL(pkg));
 writeFileSync(join(dir,"PROMOCAO.md"),promotionReadme(pkg));
 log("promocao","ensaio local do mecanismo de promocao");
 const ensaio=await rehearsal({pkg,book:fonte.book,tmpRoot:TMP,log:(k,d)=>log("ensaio",k,d)});
 writeJson(join(dir,"ensaio-local.json"),{executadoEm:new Date().toISOString(),runId,resultado:ensaio});
 const sums=readdirSync(dir).filter(f=>f!=="SHA256SUMS").sort().map(f=>fileSha(join(dir,f))+"  "+f).join("\n")+"\n";
 writeFileSync(join(dir,"SHA256SUMS"),sums);
 let exported=null;
 if(existsSync(SAIDA)){exported=join(SAIDA,"pacote-promocao",pkg.pacoteFingerprint);
  mkdirSync(exported,{recursive:true});cpSync(dir,exported,{recursive:true});}
 const ok=ensaio.every(s=>s.status==="PASS");
 log("promocao","pacote preparado (NAO executado)",{pacote:pkg.pacoteFingerprint,ensaio:ensaio.map(s=>s.id+":"+s.status).join(","),
  auditoria:pkg.auditoria.resultado,exportado:exported});
 console.log("\nPacote: "+dir+"\nExportado (privado): "+exported+"\nEnsaio local: "+(ok?"PASS":"FAIL")+
  "\nAuditoria: "+pkg.auditoria.resultado+"\nPromoção remota: NÃO executada. Frase exigida: "+confirmationText(pkg));
 const rep={...report,id:runId,modo:"preparar-promocao",geradoEm:new Date().toISOString(),baseadoEm:report.id,
  ensaio,pacote:{fingerprint:pkg.pacoteFingerprint,volume:dir,exportado:exported}};
 rep.resultado=decide(rep);rep.pacoteFingerprint=pkg.pacoteFingerprint;
 publish(rep);
 process.exitCode=ok?0:1;
}
function promotionReadme(pkg){
 return `# Pacote de promoção F11E ${pkg.pacoteFingerprint}

**NÃO EXECUTADO.** Gerado localmente; nenhum comando remoto foi rodado.

- Fonte: rows.json SHA-256 \`${pkg.origem.rowsJsonSha256}\` · XLSX \`${pkg.origem.xlsxSha256}\`
- Fingerprint F11 (PREVIEW): \`${pkg.importacao.fingerprint}\`
- Registros: ${pkg.importacao.registros} · statements: ${pkg.importacao.statements} · NEXT: ${pkg.importacao.nextEstimados} · anexos: ${pkg.importacao.anexos}
- Auditoria local: **${pkg.auditoria.resultado}** (dados ${pkg.auditoria.dados}, documentos ${pkg.auditoria.documentos})
- Destino: Worker \`${pkg.destino.worker}\`, D1 \`${pkg.destino.d1Nome}\` (\`${pkg.destino.d1Id}\`)

## Pré-condições (todas obrigatórias)
1. Auditoria APROVADO (inclui os ${pkg.importacao.anexos} PDFs reais validados por SHA-256).
2. Identidade do D1: \`${pkg.identidadeD1.verificar}\`.
3. Backup: ${pkg.backup.passos.join("; ")}.
4. Migrations pendentes M016–M018 (SHA-256 em pacote.json) aplicadas com autorização: \`${pkg.migrations.verificar}\`.
5. Ocupação: executar \`ocupacao.sql\` (somente leitura) com \`:empresa\` = ID da empresa operadora.
6. Deploy autorizado que destrave a trava F11 (${pkg.travaF11.arquivo}) e flags F11 temporárias.

## Execução (preferencial: painel F11 da aplicação com a operadora logada)
${pkg.execucao.map(e=>"- **"+e.fase+"** — "+e.descricao).join("\n")}

Alternativa por linha de comando (serviço com rede, perfil separado):
\`\`\`
docker compose --profile promocao-real run --rm promotor --alvo cloudflare --pacote ${pkg.pacoteFingerprint} \\
  --fingerprint ${pkg.importacao.fingerprint} --d1-id ${pkg.destino.d1Id} --empresa <ID_EMPRESA_PROD> \\
  --backup /dados/backups/<arquivo.sql> --backup-sha256 <sha256> \\
  --confirmar "${confirmationText(pkg)}"
\`\`\`
com \`F11E_PROMOCAO_AUTORIZADA=${pkg.pacoteFingerprint}\` e a sessão Access da operadora em \`F11E_ACCESS_COOKIE\`.

## Pós-importação
Executar \`pos-importacao.sql\` (somente leitura) e comparar com os valores comentados.

## Interrupção e recuperação
${pkg.interrupcao.condicoes.map(c=>"- Parar se: "+c).join("\n")}
${pkg.interrupcao.recuperacao.map(c=>"- "+c).join("\n")}
`;
}
async function promover(){
 if(flags.ajuda||!flags.alvo){
  console.log(`Uso: promover --alvo local-teste|cloudflare [--pacote <fingerprint>] ...
  local-teste  ensaia o protocolo PREVIEW/BEGIN/NEXT/FINISH/RELEASE em D1 local descartável.
  cloudflare   EXIGE: --fingerprint --pacote --d1-id --empresa --backup --backup-sha256 --confirmar
               F11E_PROMOCAO_AUTORIZADA e F11E_ACCESS_COOKIE; somente no serviço 'promotor'.`);
  return;
 }
 const base=join(DADOS,"pacotes");
 const id=flags.pacote&&flags.pacote!==true?flags.pacote:(existsSync(base)?readdirSync(base).sort((a,b)=>
  statSync(join(base,b)).mtimeMs-statSync(join(base,a)).mtimeMs)[0]:null);
 if(!id||!existsSync(join(base,id,"pacote.json")))throw Error("F11E_PACOTE_NAO_ENCONTRADO: rode preparar-promocao");
 const pkg=JSON.parse(readFileSync(join(base,id,"pacote.json"),"utf8"));
 const bookBytes=readFileSync(join(base,id,"book.json"));
 let net=false;try{await lookup("licita.lunaris.dev.br");net=true;}catch{}
 const opts={alvo:flags.alvo,fingerprint:flags.fingerprint,pacote:flags.pacote,d1Id:flags["d1-id"],
  confirmar:flags.confirmar,backup:flags.backup,backupSha256:flags["backup-sha256"],empresa:flags.empresa};
 const errors=validatePromotion({pkg,bookBytes,opts,wrangler:readWrangler("."),env:process.env,networkAvailable:net});
 if(errors.length){log("promover","RECUSADO",{erros:errors});process.exitCode=3;return;}
 const book=JSON.parse(bookBytes.toString("utf8"));
 if(opts.alvo==="local-teste"){
  const steps=await rehearsal({pkg,book,tmpRoot:TMP,log:(k,d)=>log("ensaio",k,d)});
  for(const s of steps)console.log(s.id+" "+s.status+" "+s.nome);
  process.exitCode=steps.every(s=>s.status==="PASS")?0:1;return;
 }
 const {remotePromotion}=await import("./lib/remote.mjs");
 const journal=join(DADOS,"promocoes");mkdirSync(journal,{recursive:true});
 await remotePromotion({pkg,book,company:opts.empresa,cookie:process.env.F11E_ACCESS_COOKIE,
  journal:join(journal,runId+".jsonl"),log:(k,d)=>log("promover",k,d)});
}
function ajuda(){
 console.log(`Lunaris Licita — migrador F11E (Docker)
  docker compose run --rm migrador validar            prepara, testa, importa localmente, audita e gera relatório
  docker compose run --rm migrador consultar          mostra o último resultado sem reimportar
  docker compose run --rm migrador consultar --reauditar   reexecuta só a auditoria no banco local
  docker compose run --rm migrador preparar-promocao  gera pacote verificável + ensaio local (sem executar)
  docker compose run --rm migrador promover --alvo local-teste   ensaio do protocolo de promoção
  docker compose run --rm migrador testes             somente suítes sintéticas
Opções de validar: --substituir-banco (arquiva o banco local anterior) --pular-suites --suites id1,id2`);
}
const commands={validar,consultar,"preparar-promocao":prepararPromocao,promover,ajuda,
 testes:async()=>{const s=stageSuites();for(const x of s)console.log(x.id.padEnd(14)+x.status.padEnd(12)+x.resumo);
  process.exitCode=s.some(x=>x.status==="FAIL")?1:0;}};
const fn=commands[cmd];
if(!fn){ajuda();process.exitCode=2;}
else Promise.resolve().then(fn).catch(e=>{log("erro",String(e?.message||e).slice(0,400));process.exitCode=1;});
