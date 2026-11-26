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
import {buildPackage,validatePromotion,comparePreview,rehearsal,readWrangler,occupancySQL,postImportSQL,preReleaseSQL,ledgerReconciliationSQL,
 confirmationText,sha256,PROD_D1_NAME,EMPTY_TABLES} from "./lib/promotion.mjs";
import {refKey} from "./lib/sequence.mjs";
import {releaseConfirmation} from "./lib/protocol.mjs";
import {renderHtml} from "./lib/report.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;

const DADOS=process.env.F11E_DADOS||"/dados";
const FONTE=process.env.F11E_FONTE||"/privado/fonte";
const ANEXOS_IN=process.env.F11E_ANEXOS||"/privado/anexos";
const SAIDA=process.env.F11E_SAIDA||"/saida";
const TMP=process.env.F11E_TMP||"/work/tmp";
const COMPANY=process.env.F11E_EMPRESA_ID||"f11e-local-operadora";
const PERSIST=join(DADOS,"d1-real","atual");
const BACKUP_IN=process.env.F11E_BACKUP||"/privado/backup";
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
// R151: as 8 falhas antes classificadas como preexistentes foram corrigidas na causa
// (expectativas obsoletas apos M018/F11 travada). Nenhuma falha e mais reclassificada:
// qualquer teste reprovado torna a suite FAIL.
function stageSuites(){
 const unit=readdirSync("web/tests").filter(f=>f.endsWith(".test.mjs")).sort().map(f=>"web/tests/"+f);
 const list=[
  {id:"unit",nome:"Testes unitários web/tests (todas, inclui F11/F11B/F11D)",args:["--test",...unit],legado:true},
  {id:"h1a",nome:"F11 H1A — 486 registros sintéticos, 93 NEXT em Miniflare",args:["tools/f11-h1a-local-check.mjs"],expect:/F11_H1A_LOCAL_GATE_PASS/},
  {id:"f11d",nome:"F11D HTTP Workerd + gates locais (unit, D1 M018, typecheck, build, Context diferencial)",args:["tools/f11d-http-local-check.mjs"],expect:/F11D_HTTP_AND_LOCAL_SCOPED_GATES_PASS/},
  {id:"legacy-d1",nome:"F11 importação D1 integral (sintético)",args:["--test","web/integration/f11-legacy-import-d1.test.mjs"],legado:true},
  {id:"batches-d1",nome:"F11B lotes D1 (BEGIN/NEXT/FINISH/RELEASE, sintético)",args:["--test","web/integration/f11-batches-d1.test.mjs"]},
  {id:"f8-drive",nome:"F8 Google Drive no Worker produtivo (Miniflare, Drive simulado, dados sintéticos)",args:["--test","web/integration/f8-drive-prod-miniflare.test.mjs"]},
  {id:"guard",nome:"Proteção de deploy produtivo (testes negativos, sem publicar)",args:["--test","web/tests/prod-deploy-guard.test.mjs"]},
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
  let resumo=sum.tests?`${sum.pass}/${sum.tests} testes PASS, ${sum.fail} falhas`:"";
  if(s.id==="context-full"){const m=/"errors":(\d+)/.exec(out);resumo=`exit ${r.status}; ${m?m[1]:"?"} erros históricos (não é gate)`;}
  if(sum.markers.length)resumo+=(resumo?" · ":"")+sum.markers.join(", ");
  if(r.error)resumo+=" · erro: "+String(r.error.message).slice(0,80);
  results.push({id:s.id,nome:s.nome,status,exitCode:r.status,ms:Date.now()-t0,resumo,
   falhas:sum.failed.slice(0,20),legado:!!s.legado,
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
function stageAnexos(gerado=null){
 const out={entrada:ANEXOS_IN,mapa:false,origemMapa:null,pdfsNaEntrada:0,copiados:[],rejeitados:[],nota:""};
 if(!existsSync(ANEXOS_IN)){out.nota="Diretório de PDFs não montado.";return out;}
 const files=readdirSync(ANEXOS_IN);
 out.pdfsNaEntrada=files.filter(f=>/\.pdf$/i.test(f)).length;
 const mapPath=join(ANEXOS_IN,"mapa.json");
 let entries=null;
 // mapa.json fornecido pelo responsavel tem precedencia; senao, o mapa gerado
 // automaticamente pelo inventario (somente PDFs reais com associacao unica).
 if(existsSync(mapPath)){entries=JSON.parse(readFileSync(mapPath,"utf8"));out.origemMapa="mapa.json (responsável)";}
 else if(gerado&&existsSync(gerado)){
  const g=JSON.parse(readFileSync(gerado,"utf8"));
  if(g.length){entries=g;out.origemMapa="mapa.gerado.json (automático)";}
 }
 if(!entries){
  out.nota=out.pdfsNaEntrada?`${out.pdfsNaEntrada} PDF(s) na entrada sem associação única (ver inventário); nada foi associado.`:
   "Nenhum PDF real foi fornecido em F11E_ANEXOS_DIR; os documentos seguem pendentes.";
  return out;
 }
 out.mapa=true;
 const dest=join(DADOS,"anexos");mkdirSync(dest,{recursive:true});
 for(const m of entries){
  const nome=basename(String(m.arquivo||""));
  const src=join(ANEXOS_IN,nome);
  if(!nome||!existsSync(src)){out.rejeitados.push({aba:m.aba,campo:m.campo,motivo:"arquivo_ausente"});continue;}
  const b=readFileSync(src);
  if(b.subarray(0,5).toString("latin1")!=="%PDF-"||b.length<5||b.length>8*1024*1024){
   out.rejeitados.push({aba:m.aba,campo:m.campo,motivo:"nao_pdf_ou_tamanho_invalido"});continue;}
  const digest=sha256(b),to=join(dest,digest+".pdf");
  if(m.sha256&&m.sha256!==digest){out.rejeitados.push({aba:m.aba,campo:m.campo,motivo:"sha256_diferente_do_mapa"});continue;}
  if(!existsSync(to))writeFileSync(to,b);
  out.copiados.push({aba:m.aba,idOrigem:m.idOrigem,campo:m.campo,sha256:digest,bytes:b.length,nome,caminho:to});
 }
 writeJson(join(dest,"verificados.json"),out.copiados);
 out.nota=`${out.copiados.length} PDF(s) copiados para o volume privado e validados por SHA-256 (${out.origemMapa}).`;
 return out;
}
// ----------------------------------------------------------- inventario documental
// Fontes locais AUTORIZADAS verificadas (somente leitura). Google Drive/contas: nunca.
function stageDocumentos(fonte,sqlite){
 const fontes=[
  {nome:"Pacote F11 corrigido (fonte montada)",caminho:"F11E_FONTE_DIR -> /privado/fonte",dir:FONTE},
  {nome:"Entrada de PDFs F11E",caminho:"F11E_ANEXOS_DIR -> /privado/anexos",dir:ANEXOS_IN}
 ].map(f=>{
  const files=[];const walk=(d,depth)=>{if(!existsSync(d)||depth>3)return;
   for(const e of readdirSync(d,{withFileTypes:true})){const p=join(d,e.name);
    if(e.isDirectory())walk(p,depth+1);else files.push(p);}};
  walk(f.dir,0);
  const pdfs=files.filter(x=>{try{return readFileSync(x).subarray(0,5).toString("latin1")==="%PDF-";}catch{return false;}});
  const xlsxEmbutidos=files.filter(x=>/\.xlsx$/i.test(x)).map(x=>({arquivo:basename(x),
   objetosEmbutidos:spawnSync("python3",["-c","import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print(sum(1 for n in z.namelist() if 'embeddings' in n or n.lower().endswith('.pdf')))",x],{encoding:"utf8"}).stdout.trim()}));
  return {nome:f.nome,caminho:f.caminho,montado:existsSync(f.dir),arquivos:files.length,pdfs:pdfs.length,xlsxEmbutidos};
 });
 const outDir=join(DADOS,"documentos",runId);
 const r=spawnSync(process.env.LICITA_PYTHON||"python3",["tools/f11e/documentos.py","--db",sqlite,
  "--empresa",COMPANY,"--anexos",existsSync(ANEXOS_IN)?ANEXOS_IN:"","--saida",outDir,
  "--rows-sha",fonte.rowsSha256,"--fontes",JSON.stringify(fontes)],{encoding:"utf8",maxBuffer:16*1024*1024});
 if(r.status!==0)throw Error("F11E_INVENTARIO_FALHOU "+String(r.stderr||"").split("\n").filter(Boolean).slice(-2).join(" | ").slice(0,300));
 const {resumo}=JSON.parse(r.stdout.trim().split("\n").pop());
 let exportado=null;
 if(existsSync(SAIDA)){exportado=join(SAIDA,"documentos");mkdirSync(exportado,{recursive:true});
  for(const f of ["inventario-documental.json","inventario-documental.csv","mapa.gerado.json"])
   copyFileSync(join(outDir,f),join(exportado,f));}
 log("documentos","inventario privado gerado",{referencias:resumo.referencias,estados:resumo.porEstadoRecuperacao,
  mapaGerado:resumo.mapaGerado});
 return {resumo,volume:outDir,exportado,mapa:join(outDir,"mapa.gerado.json"),
  dependencia:dependenciaDocumental(resumo)};
}
function dependenciaDocumental(resumo){
 const faltam=resumo.referencias-(resumo.porEstadoRecuperacao.ARQUIVO_LOCAL_VALIDADO||0)-
  (resumo.porEstadoRecuperacao.VERIFICADO_NO_BANCO||0);
 if(!faltam)return null;
 const drive=resumo.porTipoLocalizador.GOOGLE_DRIVE_ARQUIVO||0;
 return {faltam,localizadoresGoogleDrive:drive,
  contaNecessaria:"a conta Google proprietária (ou com acesso de leitura) dos arquivos referenciados e das pastas "+
   "PastaBoletosID/PastaDocumentosID da planilha 'Boletos' — não identificável localmente sem acessar o Drive",
  escopoMinimo:"Google Drive somente leitura dos "+drive+" arquivos listados no inventário privado "+
   "(download manual pelo responsável, ou OAuth https://www.googleapis.com/auth/drive.readonly mediante autorização expressa)",
  comoEntregar:"salvar cada PDF em F11E_ANEXOS_DIR com o ID do Drive no nome do arquivo (regra R1) ou com o nome "+
   "canônico do inventário (regra R2); o mapa.json é gerado automaticamente na próxima execução de validar"};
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
 // Quatro pareceres independentes (R151): aprovacao de DADOS, aprovacao DOCUMENTAL,
 // TESTES legados e PRONTIDAO para producao. Nenhum herda o resultado do outro.
 const motivos=[];
 const suites=r.suites||[];
 // INFORMATIVO (context-full, erros historicos) nao e gate; qualquer FAIL e.
 const failing=suites.filter(s=>/^FAIL/.test(s.status));
 const infra=!suites.length?"NAO_EXECUTADO":(failing.length?"FAIL":"PASS");
 if(failing.length)motivos.push("Suítes reprovadas: "+failing.map(s=>s.id+(s.falhas?.length?" ("+s.falhas.length+")":"")).join(", "));
 const leg=suites.filter(s=>s.legado);
 const testesLegados=!leg.length?"NAO_EXECUTADO":(leg.every(s=>s.status==="PASS")?"PASS":"FAIL");
 const fonte=r.fonte?.status||"BLOQUEADA_POR_FONTE";
 if(fonte!=="ENCONTRADA")motivos.push("Fonte real: "+(r.fonte?.motivo||fonte));
 let dados="NAO_EXECUTADO";
 if(r.auditoria){
  const resil=[...(r.resiliencia||[]),...(r.importacaoReal?.reexecucao||[])].filter(t=>t.status!=="PASS");
  dados=r.auditoria.resumo.dados==="APROVADO"&&!resil.length?"APROVADO":"BLOQUEADO";
  if(r.auditoria.resumo.falhasCriticas)motivos.push(r.auditoria.resumo.falhasCriticas+" verificação(ões) crítica(s) da auditoria reprovada(s)");
  if(resil.length)motivos.push("Testes de retomada/reexecução reprovados: "+resil.map(t=>t.id).join(", "));
 }else if(r.erro)motivos.push("Erro: "+r.erro);
 let documentos="NAO_EXECUTADO";
 if(r.auditoria){
  documentos=r.auditoria.resumo.documentos==="APROVADO"?"APROVADO":"BLOQUEADO_POR_FONTE";
  if(documentos!=="APROVADO")motivos.push(`${r.auditoria.resumo.anexosPendentes}/${r.auditoria.resumo.anexosTotal} PDF(s) sem arquivo real recuperado e validado por SHA-256 (links não são prova de arquivo)`);
 }
 const nsup=(r.auditoria?.anexos||[]).filter(a=>!a.suportadoF11D).length;
 if(nsup)motivos.push(nsup+" referência(s) documental(is) em campo não suportado pelo canal F11D (RELEASE impossível sem ajuste)");
 const alerts=(r.auditoria?.checks||[]).filter(c=>c.status==="ALERTA");
 for(const c of alerts)motivos.push("Alerta "+c.id+": "+c.titulo);
 const migracaoReal=fonte!=="ENCONTRADA"?"BLOQUEADA_POR_FONTE":(dados==="APROVADO"?
  (documentos==="APROVADO"?"APROVADA_LOCAL":"DADOS_APROVADOS_DOCUMENTOS_BLOQUEADA_POR_FONTE"):"BLOQUEADA");
 const ensaio=r.ensaio?(r.ensaio.every(e=>e.status==="PASS")?"PASS":"FAIL"):"NAO_EXECUTADO";
 const fin=r.fonte?.financeiroPlano||{};
 const bloqueiosProducao=[];
 if(infra!=="PASS")bloqueiosProducao.push("suítes de teste não estão todas PASS");
 if(dados!=="APROVADO")bloqueiosProducao.push("dados não aprovados localmente");
 if(documentos!=="APROVADO")bloqueiosProducao.push("PDFs reais ausentes: RELEASE recusaria com attachments_not_reconciled");
 if(Number(fin.paymentsReview)>0)bloqueiosProducao.push(fin.paymentsReview+" pagamento(s) em revisão financeira: RELEASE recusaria com financial_review_pending");
 if(ensaio==="FAIL")bloqueiosProducao.push("ensaio local do protocolo reprovado");
 const pr=r.producao||null;
 if(!pr?.laudoAprovado)bloqueiosProducao.push("backup D1 PROD com laudo verificar-backup APROVADO (restauração BK1–BK9) inexistente");
 if(pr?.foraDoLedger?.length)bloqueiosProducao.push("ledger d1_migrations de PROD sem "+pr.foraDoLedger.join(",")+
  " (esquema já aplicado fora do ledger): reconciliar-ledger.sql exige autorização de escrita remota");
 bloqueiosProducao.push("migrations "+(pr?.pendentes?.length?pr.pendentes.map(n=>"M"+n.slice(1,4)).join(", "):"M016–M018")+
  " não aplicadas no D1 PROD (exige autorização)");
 bloqueiosProducao.push("trava F11 503 no Worker produtivo + flags F11 (deploy exige autorização)");
 if(!pr?.empresaIdentificada)bloqueiosProducao.push("ID da empresa operadora em PROD não identificado");
 bloqueiosProducao.push("sessão Access da operadora (F11E_ACCESS_COOKIE) e autorização expressa do pacote não fornecidas");
 const prontidaoProducao="NAO_PRONTA";
 const geral=infra==="PASS"&&fonte==="ENCONTRADA"&&dados==="APROVADO"&&documentos==="APROVADO"?"APROVADO":"BLOQUEADO";
 return {geral,infraestrutura:infra,fonte,dados,documentos,testesLegados,ensaioLocal:ensaio,migracaoReal,
  prontidaoProducao,bloqueiosProducao,
  promocao:prontidaoProducao==="PRONTA"?"PRONTA_PARA_AUTORIZACAO":"NAO_PRONTA",motivos};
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
   log("resiliencia","cenario em D1 descartavel com os dados reais");
   report.resiliencia=await resilienceScenario({book,plan,company:COMPANY,tmpRoot:TMP,
    log:(k,d)=>log("resiliencia",k,d)});
   log("resiliencia","resultado",{testes:report.resiliencia.map(t=>t.id+":"+t.status).join(",")});
   report.importacaoReal=await stageImportacaoReal(fonte);
   report.documentos=stageDocumentos(fonte,report.importacaoReal.sqlite);
   report.anexosEntrada=stageAnexos(report.documentos.mapa);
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
 console.log("Testes (todas):    "+s.infraestrutura+"  ("+(r.suites||[]).map(x=>x.id+"="+x.status).join(" ")+")");
 console.log("Testes legados:    "+(s.testesLegados||"-")+"  (unit + legacy-d1)");
 console.log("Fonte real:        "+s.fonte+(r.fonte?.registros?"  ("+r.fonte.registros+" registros, rows.json "+String(r.fonte.rowsSha256).slice(0,16)+"…)":""));
 console.log("Aprovação dados:   "+s.dados);
 console.log("Ensaio promoção:   "+(s.ensaioLocal||"NAO_EXECUTADO")+"  (D1 descartável, anexos reais, até RELEASE)");
 console.log("Aprovação docum.:  "+s.documentos+(r.documentos?.resumo?"  (inventário: "+
  Object.entries(r.documentos.resumo.porEstadoRecuperacao).map(([k,v])=>k+"="+v).join(", ")+")":""));
 console.log("Migração real:     "+s.migracaoReal);
 console.log("Prontidão produção:"+" "+(s.prontidaoProducao||s.promocao));
 for(const m of s.bloqueiosProducao||[])console.log("  · "+m);
 console.log("Motivos locais:");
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
 const documentos=stageDocumentos(fonte,sqlite);
 const anexos=stageAnexos(documentos.mapa);
 const {book,plan,paths,...pub}=fonte;
 const report={...last,id:runId,modo:"consultar --reauditar",geradoEm:new Date().toISOString(),codigo:code(),
  fonte:pub,documentos,anexosEntrada:anexos,auditoria:runAuditor(fonte,sqlite,anexos),logs:LOGDIR,
  baseadoEm:last.id};
 report.resultado=decide(report);
 report.pacoteFingerprint=packageFingerprintFor(report,fonte);
 publish(report);printSummary(report);
}
// PDFs REAIS ja copiados e verificados no volume (/dados/anexos/verificados.json).
// Cada arquivo e relido e seu SHA-256 reconferido antes de entrar na sequencia.
function loadDocumentos(){
 const list=[],map=new Map();
 const vf=join(DADOS,"anexos","verificados.json");
 if(!existsSync(vf))return {list,map};
 for(const d of JSON.parse(readFileSync(vf,"utf8"))){
  const p=join(DADOS,"anexos",d.sha256+".pdf");
  if(!existsSync(p))continue;
  const bytes=readFileSync(p);
  if(sha256(bytes)!==d.sha256)throw Error("F11E_PDF_DO_VOLUME_ALTERADO "+d.sha256.slice(0,12));
  list.push({aba:d.aba,idOrigem:d.idOrigem,campo:d.campo,sha256:d.sha256,bytes:bytes.length});
  map.set(refKey(d.aba,d.idOrigem,d.campo),{name:d.nome||(d.sha256+".pdf"),bytes,sha256:d.sha256});
 }
 return {list,map};
}
function runBackupCheck({backup,sha,metadados,empresa,d1Id,saida,foraDoLedger=[],preRelease=null}){
 // R156: preRelease={statements,registros,anexos,fingerprint} ativa o BK9 em modo pre-release (explicito).
 const extra=preRelease?["--modo-bk9","pre-release","--statements-esperados",String(preRelease.statements),
  "--registros-esperados",String(preRelease.registros),"--anexos-esperados",String(preRelease.anexos),
  "--fingerprint-esperado",String(preRelease.fingerprint)]:[];
 const r=spawnSync(process.env.LICITA_PYTHON||"python3",["tools/f11e/backup_check.py","--backup",backup,
  "--sha256",String(sha||""),"--metadados",metadados,"--migrations","migrations","--empresa",empresa,
  "--d1-id",d1Id,"--d1-nome",PROD_D1_NAME,"--tabelas-vazias",EMPTY_TABLES.join(","),
  "--migrations-fora-do-ledger",foraDoLedger.join(","),...extra,"--saida",saida],
  {encoding:"utf8",maxBuffer:16*1024*1024});
 if(!existsSync(saida))throw Error("F11E_BACKUP_CHECK_FALHOU "+String(r.stderr||"").slice(-300));
 return JSON.parse(readFileSync(saida,"utf8"));
}
async function verificarBackup(){
 const need=["backup","backup-sha256","backup-metadados","empresa"].filter(k=>!flags[k]||flags[k]===true);
 if(need.length){console.log(`Uso: verificar-backup --backup /privado/backup/<arquivo.sql> --backup-sha256 <sha256>
   --backup-metadados /privado/backup/backup-metadados.json --empresa <ID_EMPRESA_PROD> [--d1-id <uuid>]
   [--migrations-fora-do-ledger 0015_x.sql]  (somente com evidencia: esquema aplicado sem registro em d1_migrations)
 Restaura o export em SQLite descartável LOCAL (sem rede) e exige BK1–BK9. SHA-256 sozinho não é prova.`);
  process.exitCode=2;return;}
 const w=readWrangler(".");
 const dir=join(DADOS,"backups","laudos");mkdirSync(dir,{recursive:true});
 const saida=join(dir,runId+".json");
 const laudo=runBackupCheck({backup:flags.backup,sha:flags["backup-sha256"],metadados:flags["backup-metadados"],
  empresa:flags.empresa,d1Id:flags["d1-id"]&&flags["d1-id"]!==true?flags["d1-id"]:w.d1Id,saida,
  foraDoLedger:flags["migrations-fora-do-ledger"]&&flags["migrations-fora-do-ledger"]!==true?
   String(flags["migrations-fora-do-ledger"]).split(",").filter(Boolean):[],
  preRelease:flags["modo-bk9"]==="pre-release"?(()=>{
   // Expectativas vindas do pacote aprovado (nunca do proprio backup).
   const base=join(DADOS,"pacotes");const id=String(flags.pacote||"");
   if(!/^[0-9a-f]{64}$/.test(id)||!existsSync(join(base,id,"pacote.json")))throw Error("F11E_PRE_RELEASE_EXIGE_--pacote");
   const k=JSON.parse(readFileSync(join(base,id,"pacote.json"),"utf8"));
   return {statements:k.importacao.statements,registros:k.importacao.registros,anexos:k.importacao.anexos,
    fingerprint:k.importacao.fingerprint};})():null});
 for(const c of laudo.checks)console.log(c.id+" "+c.status.padEnd(5)+" "+c.titulo);
 if(laudo.cobertura)console.log("Cobertura BK8: "+laudo.cobertura.conferidas+"/"+laudo.cobertura.inventarioRemoto+" tabelas");
 console.log("Laudo: "+saida+"\nBackup: "+(laudo.aprovado?"APROVADO (restaurável e íntegro)":"REPROVADO"));
 log("backup","verificacao local",{aprovado:laudo.aprovado,falhas:laudo.checks.filter(c=>c.status!=="PASS").map(c=>c.id)});
 process.exitCode=laudo.aprovado?0:4;
}
async function prepararPromocao(){
 const ptr=join(DADOS,"relatorios","ultimo.json");
 if(!existsSync(ptr))throw Error("F11E_SEM_RELATORIO: rode validar antes");
 const report=JSON.parse(readFileSync(JSON.parse(readFileSync(ptr,"utf8")).caminho,"utf8"));
 const fonte=await stageFonte();
 if(fonte.status!=="ENCONTRADA")throw Error("F11E_FONTE_INDISPONIVEL");
 if(report.fonte?.planFingerprint!==fonte.planFingerprint)throw Error("F11E_RELATORIO_DE_OUTRO_SNAPSHOT: rode validar");
 const wrangler=readWrangler(".");
 const docs=loadDocumentos();
 // Producao: empresa e estado do D1 vindos dos metadados do export REAL + laudo BK1-BK9 gerado agora.
 let producao=null,plan=fonte.plan,laudo=null,reconc=null;
 const val=k=>flags[k]&&flags[k]!==true?String(flags[k]):null;
 if(val("backup-metadados")){
  const meta=JSON.parse(readFileSync(val("backup-metadados"),"utf8"));
  if(meta.d1Id!==wrangler.d1Id||meta.d1Nome!==wrangler.d1Name)throw Error("F11E_IDENTIDADE_D1_DIVERGE_DO_WRANGLER_JSONC");
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(String(meta.empresa||"")))throw Error("F11E_EMPRESA_PRODUCAO_NAO_IDENTIFICADA");
  const foraDoLedger=(val("migrations-fora-do-ledger")||"").split(",").filter(Boolean);
  const ldir=join(DADOS,"backups","laudos");mkdirSync(ldir,{recursive:true});
  laudo=runBackupCheck({backup:val("backup"),sha:val("backup-sha256"),metadados:val("backup-metadados"),
   empresa:meta.empresa,d1Id:wrangler.d1Id,saida:join(ldir,runId+".json"),foraDoLedger});
  plan=await buildLegacyImportPlan(fonte.book,{companyId:meta.empresa});
  const a=fonte.plan.summary,b=plan.summary;
  const campos=["records","attachmentsPending","sendEmail"];
  // O fingerprint F11 e de CONTEUDO (abas, ids de origem e hashes de linha): igual entre tenants.
  // IDs deterministicos (lote, linhas, baixas, anexos) dependem da empresa e sao recalculados aqui.
  const stLocal=JSON.stringify(fonte.plan.statements),stProd=JSON.stringify(plan.statements);
  reconc={fingerprintLocal:fonte.plan.fingerprint,fingerprintProducao:plan.fingerprint,
   fingerprintRecalculadoIgual:fonte.plan.fingerprint===plan.fingerprint,
   lotIdDiferente:fonte.plan.lotId!==plan.lotId,
   statementsSha256Local:sha256(stLocal),statementsSha256Producao:sha256(stProd),
   semIdDaEmpresaLocal:!stProd.includes(COMPANY),comIdDaEmpresaProducao:stProd.includes(meta.empresa),
   statements:[fonte.plan.statements.length,plan.statements.length],
   resumoIgual:campos.every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]))&&
    JSON.stringify(a.financial)===JSON.stringify(b.financial)&&JSON.stringify(a.sourceCounts)===JSON.stringify(b.sourceCounts)&&
    fonte.plan.statements.length===plan.statements.length,
   financeiro:b.financial};
  if(!reconc.resumoIgual||!reconc.fingerprintRecalculadoIgual||!reconc.lotIdDiferente||!reconc.semIdDaEmpresaLocal||
   !reconc.comIdDaEmpresaProducao||reconc.statementsSha256Local===reconc.statementsSha256Producao)
   throw Error("F11E_RECONCILIACAO_PLANO_PRODUCAO_FALHOU");
  producao={empresaId:meta.empresa,ledger:meta.migrations||[],foraDoLedger,workerVersaoAtiva:(()=>{const w=meta.workerVersaoAtiva;
    const v=(w?.versoes||[]).filter(x=>Number(x.percentual)===100);
    return typeof w==="string"?w:(v.length===1?String(v[0].id):null);})(),
   workerImplantadoEm:meta.workerVersaoAtiva?.criadoEm||null,
   backupValidoAte:laudo.validoAte||null};
 }
 const pkg=buildPackage({report,plan,provenance:{...fonte,documentos:docs.list},wrangler,
  migrations:migrationFiles("migrations"),code:code(),producao});
 const dir=join(DADOS,"pacotes",pkg.pacoteFingerprint);mkdirSync(dir,{recursive:true});
 copyFileSync(fonte.paths.rows,join(dir,"book.json"));
 writeJson(join(dir,"pacote.json"),pkg);
 writeFileSync(join(dir,"ocupacao.sql"),occupancySQL());
 writeFileSync(join(dir,"pos-importacao.sql"),postImportSQL(pkg));
 writeFileSync(join(dir,"pre-release.sql"),preReleaseSQL(pkg));
 if(pkg.migrations.reconciliacaoLedger)writeFileSync(join(dir,"reconciliar-ledger.sql"),
  ledgerReconciliationSQL(pkg.migrations.reconciliacaoLedger.migrations));
 if(laudo)writeJson(join(dir,"laudo-backup.json"),laudo);
 if(reconc)writeJson(join(dir,"reconciliacao-plano.json"),reconc);
 writeFileSync(join(dir,"PROMOCAO.md"),promotionReadme(pkg));
 log("promocao","ensaio local do mecanismo de promocao");
 // O ensaio usa D1 DESCARTAVEL: o banco persistente (empresa em CONFERENCIA) deve ficar byte a byte igual.
 const persistSql=existsSync(PERSIST)?findSqlite(PERSIST).path:null;
 const antes=persistSql?digestOf(persistSql):null;
 const ensaio=await rehearsal({pkg,book:fonte.book,documentos:docs.map,tmpRoot:TMP,
  ...(producao?{company:producao.empresaId}:{}),log:(k,d)=>log("ensaio",k,d)});
 if(producao){
  const fpOk=ensaio.find(e=>e.id==="E4")?.status==="PASS";
  ensaio.push({id:"E9",nome:"Plano da empresa de PRODUCAO: PREVIEW do ensaio = fingerprint do pacote; laudo do backup APROVADO",
   status:fpOk&&laudo?.aprovado===true&&pkg.importacao.fingerprint===plan.fingerprint?"PASS":"FAIL",
   detalhe:{laudoAprovado:laudo?.aprovado===true,checks:(laudo?.checks||[]).map(c=>c.id+":"+c.status).join(","),
    cobertura:laudo?.cobertura||null}});
 }
 if(persistSql){
  const depois=digestOf(persistSql);
  ensaio.push({id:"E8",nome:"Banco persistente de migracao inalterado pelo ensaio (digest SHA-256 do banco inteiro)",
   status:antes.digest===depois.digest?"PASS":"FAIL",detalhe:{linhas:depois.linhas,tabelas:depois.tabelas}});
 }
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
  ensaio,pacote:{fingerprint:pkg.pacoteFingerprint,volume:dir,exportado:exported},
  producao:producao?{empresaIdentificada:true,laudoAprovado:laudo?.aprovado===true,
   laudoChecks:(laudo?.checks||[]).map(c=>({id:c.id,status:c.status,titulo:c.titulo})),cobertura:laudo?.cobertura||null,
   foraDoLedger:producao.foraDoLedger,pendentes:pkg.migrations.pendentesEmProducao.map(m=>m.name),
   workerVersaoAtiva:producao.workerVersaoAtiva,backupValidoAte:producao.backupValidoAte,
   fingerprintProducao12:plan.fingerprint.slice(0,12),fingerprintLocal12:fonte.plan.fingerprint.slice(0,12),
   reconciliacao:reconc?{resumoIgual:reconc.resumoIgual,fingerprintRecalculadoIgual:reconc.fingerprintRecalculadoIgual,
    lotIdDiferente:reconc.lotIdDiferente,semIdDaEmpresaLocal:reconc.semIdDaEmpresaLocal,statements:reconc.statements,
    financeiro:reconc.financeiro}:null}:null};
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
3. Backup: ${pkg.backup.passos.join("; ")}. ${pkg.backup.prova}.
4. Ledger/migrations: ${pkg.migrations.evidencia}. ${pkg.migrations.reconciliacaoLedger?"ANTES de `migrations apply`, executar `reconciliar-ledger.sql` (escrita de ledger, autorização específica): "+pkg.migrations.reconciliacaoLedger.motivo+". ":""}Pendentes (SHA-256 em pacote.json): ${pkg.migrations.pendentesEmProducao.map(m=>m.name).join(", ")}; aplicar com autorização: \`${pkg.migrations.aplicar}\`.
5. Ocupação: executar \`ocupacao.sql\` (somente leitura) com \`:empresa\` = ID da empresa operadora.
6. Deploy autorizado que destrave a trava F11 (${pkg.travaF11.arquivo}) e flags F11 temporárias.

## Execução (preferencial: painel F11 da aplicação com a operadora logada)
${pkg.execucao.map(e=>"- **"+e.fase+"** — "+e.descricao).join("\n")}

Alternativa por linha de comando (serviço com rede, perfil separado):
\`\`\`
docker compose --profile promocao-real run --rm promotor --alvo cloudflare --pacote ${pkg.pacoteFingerprint} \\
  --fingerprint ${pkg.importacao.fingerprint} --d1-id ${pkg.destino.d1Id} --empresa <ID_EMPRESA_PROD> \\
  --backup /privado/backup/<arquivo.sql> --backup-sha256 <sha256> \\
  --backup-metadados /privado/backup/backup-metadados.json \\
  --confirmar "${confirmationText(pkg)}" [--liberar "LIBERAR ${pkg.importacao.registros} REGISTROS"]
\`\`\`
com \`F11E_PROMOCAO_AUTORIZADA=${pkg.pacoteFingerprint}\` e a sessão Access da operadora em \`F11E_ACCESS_COOKIE\`.

## Pós-importação e pré-RELEASE
Executar \`pos-importacao.sql\` após FINISH e \`pre-release.sql\` após os anexos F11D (somente leitura); comparar com os valores comentados. Divergência => não liberar.

## Rollback
${pkg.rollback?"Worker: versão ativa no momento do backup `"+pkg.rollback.workerVersaoAtiva+"` (`"+pkg.rollback.comandoWorker+"`). Dados: "+pkg.rollback.dados+". Backup válido até "+pkg.rollback.backupValidoAte+" (UTC).":"Registrar a versão ativa do Worker antes de qualquer deploy."}

## Interrupção e recuperação
${pkg.interrupcao.condicoes.map(c=>"- Parar se: "+c).join("\n")}
${pkg.interrupcao.recuperacao.map(c=>"- "+c).join("\n")}
`;
}
async function promover(){
 if(flags.ajuda||!flags.alvo){
  console.log(`Uso: promover --alvo local-teste|cloudflare [--pacote <fingerprint>] ...
  local-teste  ensaia o protocolo PREVIEW/BEGIN/NEXT/FINISH/RELEASE em D1 local descartável.
  cloudflare   EXIGE: --fingerprint --pacote --d1-id --empresa --backup --backup-sha256 --backup-metadados
               --confirmar; laudo verificar-backup APROVADO (gerado na hora, BK1–BK9);
               F11E_PROMOCAO_AUTORIZADA e F11E_ACCESS_COOKIE; somente no serviço 'promotor'.
               RELEASE só com --liberar "LIBERAR <n> REGISTROS" (sem ela para em AGUARDANDO_CONFIRMACAO_RELEASE).`);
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
 if(opts.alvo==="cloudflare"&&opts.backup&&existsSync(String(opts.backup))&&flags["backup-metadados"]&&
  /^[A-Za-z0-9_-]{1,128}$/.test(String(opts.empresa||""))&&typeof opts.d1Id==="string"){
  const dir=join(DADOS,"backups","laudos");mkdirSync(dir,{recursive:true});
  opts.backupLaudo=runBackupCheck({backup:opts.backup,sha:opts.backupSha256,metadados:flags["backup-metadados"],
   empresa:opts.empresa,d1Id:opts.d1Id,saida:join(dir,runId+".json"),
   foraDoLedger:pkg.migrations?.reconciliacaoLedger?.migrations||[]});
 }
 const errors=validatePromotion({pkg,bookBytes,opts,wrangler:readWrangler("."),env:process.env,networkAvailable:net});
 if(errors.length){log("promover","RECUSADO",{erros:errors});process.exitCode=3;return;}
 const book=JSON.parse(bookBytes.toString("utf8"));
 const docs=loadDocumentos();
 const pkgDocs=(pkg.documentos||[]).map(d=>refKey(d.aba,d.idOrigem,d.campo)+":"+d.sha256).sort().join("|");
 const volDocs=docs.list.map(d=>refKey(d.aba,d.idOrigem,d.campo)+":"+d.sha256).sort().join("|");
 if(pkgDocs!==volDocs){log("promover","RECUSADO",{erros:["documentos_do_volume_diferentes_do_pacote"]});process.exitCode=3;return;}
 if(opts.alvo==="local-teste"){
  const steps=await rehearsal({pkg,book,documentos:docs.map,tmpRoot:TMP,
   ...(pkg.destino?.empresaId?{company:pkg.destino.empresaId}:{}),log:(k,d)=>log("ensaio",k,d)});
  for(const s of steps)console.log(s.id+" "+s.status+" "+s.nome);
  process.exitCode=steps.every(s=>s.status==="PASS")?0:1;return;
 }
 const {remotePromotion}=await import("./lib/remote.mjs");
 const journal=join(DADOS,"promocoes");mkdirSync(journal,{recursive:true});
 // R155: RELEASE produtivo PROIBIDO; o Worker tambem o recusa em codigo (F11_PRODUCTION_RELEASE_LOCKED).
 if(flags.liberar){log("promover","RECUSADO",{erros:["release_produtivo_proibido_r155"]});process.exitCode=3;return;}
 const jpath=join(journal,pkg.pacoteFingerprint+".jsonl");
 // PREVIEW do servidor comparado ao pacote ANTES do BEGIN; divergencia => nao inicia.
 const approve=async(fp,data)=>{
  const div=comparePreview(pkg,data);
  appendFileSync(jpath,JSON.stringify({t:new Date().toISOString(),k:"PREVIEW_COMPARADO",divergencias:div,
   registros:data?.summary?.records,anexos:data?.summary?.attachmentsPending,abas:data?.summary?.tabs,
   campos:data?.summary?.fields,financeiro:data?.summary?.financial,fingerprint:fp})+"\n");
  if(div.length)throw Error("F11E_PREVIEW_DIVERGE_DO_PACOTE "+div.join(","));
 };
 const res=await remotePromotion({pkg,book,documentos:docs.map,company:opts.empresa,cookie:process.env.F11E_ACCESS_COOKIE,
  journal:jpath,releaseConfirm:null,approve,stopAfterData:!!flags["parar-apos-dados"],log:(k,d)=>log("promover",k,d)});
 console.log("Promoção: "+res.estado);
 process.exitCode=["DADOS_CONFERIDOS","AGUARDANDO_CONFIRMACAO_RELEASE"].includes(res.estado)?0:5;
}
function ajuda(){
 console.log(`Lunaris Licita — migrador F11E (Docker)
  docker compose run --rm migrador validar            prepara, testa, importa localmente, audita e gera relatório
  docker compose run --rm migrador consultar          mostra o último resultado sem reimportar
  docker compose run --rm migrador consultar --reauditar   reexecuta só a auditoria no banco local
  docker compose run --rm migrador preparar-promocao  gera pacote verificável + ensaio local (sem executar)
  docker compose run --rm migrador promover --alvo local-teste   ensaio do protocolo de promoção
  docker compose run --rm migrador verificar-backup ... prova local (restauração BK1–BK9) de um export do D1 PROD
  docker compose run --rm migrador testes             somente suítes sintéticas
Opções de validar: --substituir-banco (arquiva o banco local anterior) --pular-suites --suites id1,id2`);
}
// R156: ensaio LOCAL do RELEASE a partir do backup pre-RELEASE (sem rede; volume e backup intocados).
async function ensaiarRelease(){
 const id=String(flags.pacote||"");
 const bk=String(flags.backup||"");
 if(!/^[0-9a-f]{64}$/.test(id)||!bk.startsWith(BACKUP_IN+"/")||!existsSync(bk)){
  console.log("Uso: ensaiar-release --pacote <fingerprint-do-pacote> --backup /privado/backup/<export-pre-release.sql>");
  process.exitCode=2;return;}
 const pkg=JSON.parse(readFileSync(join(DADOS,"pacotes",id,"pacote.json"),"utf8"));
 const {releaseRehearsal}=await import("./lib/release-rehearsal.mjs");
 const digestAntes=fileSha(bk);
 const outDir=join(SAIDA,"r156-ensaio-release");mkdirSync(outDir,{recursive:true});
 const r=await releaseRehearsal({backupSql:bk,pkg,tmpRoot:TMP,saida:join(outDir,"comparacao-"+runId+".json"),
  log:(k,d)=>log("ensaio-release",k,d)});
 const intacto=fileSha(bk)===digestAntes;
 r.etapas.push({id:"R9",nome:"Arquivo do backup inalterado pelo ensaio (SHA-256)",status:intacto?"PASS":"FAIL"});
 r.aprovado=r.aprovado&&intacto;
 writeJson(join(outDir,"ensaio-"+runId+".json"),{executadoEm:new Date().toISOString(),runId,codigo:code(),
  backupSha256:digestAntes,pacote:id,...r});
 for(const e of r.etapas)console.log(e.id+" "+e.status.padEnd(5)+" "+e.nome);
 console.log("Ensaio do RELEASE: "+(r.aprovado?"APROVADO":"REPROVADO")+"  ("+join(outDir,"ensaio-"+runId+".json")+")");
 process.exitCode=r.aprovado?0:5;
}
// R157: ensaio LOCAL da F8 Drive sobre os metadados reais (copia descartavel do backup R156; sem rede).
async function ensaiarF8(){
 const id=String(flags.pacote||""),bk=String(flags.backup||"");
 if(!/^[0-9a-f]{64}$/.test(id)||!bk.startsWith(BACKUP_IN+"/")||!existsSync(bk)){
  console.log("Uso: ensaiar-f8 --pacote <fingerprint-do-pacote> --backup /privado/backup/<export-R156.sql>");process.exitCode=2;return;}
 const pkg=JSON.parse(readFileSync(join(DADOS,"pacotes",id,"pacote.json"),"utf8"));
 const verificados=JSON.parse(readFileSync(join(DADOS,"anexos","verificados.json"),"utf8"));
 const {f8Rehearsal}=await import("./lib/f8-rehearsal.mjs");
 const digestAntes=fileSha(bk),vAntes=fileSha(join(DADOS,"anexos","verificados.json"));
 const r=await f8Rehearsal({backupSql:bk,pkg,anexosDir:join(DADOS,"anexos"),verificados,tmpRoot:TMP,log:(k,d)=>log("ensaio-f8",k,d)});
 const intacto=fileSha(bk)===digestAntes&&fileSha(join(DADOS,"anexos","verificados.json"))===vAntes;
 r.etapas.push({id:"E10",nome:"Backup e volume inalterados pelo ensaio (SHA-256)",status:intacto?"PASS":"FAIL"});
 r.aprovado=r.aprovado&&intacto;
 const outDir=join(SAIDA,"r157-ensaio-f8");mkdirSync(outDir,{recursive:true});
 const out=join(outDir,"ensaio-"+runId+".json");
 writeJson(out,{executadoEm:new Date().toISOString(),runId,codigo:code(),backupSha256:digestAntes,pacote:id,...r});
 for(const e of r.etapas)console.log(e.id+" "+e.status.padEnd(5)+" "+e.nome+" "+JSON.stringify(e.detalhe||{}));
 console.log("Ensaio F8: "+(r.aprovado?"APROVADO":"REPROVADO")+"  ("+out+")");
 process.exitCode=r.aprovado?0:6;
}
const commands={validar,consultar,"preparar-promocao":prepararPromocao,promover,ajuda,"verificar-backup":verificarBackup,
 "ensaiar-release":ensaiarRelease,"ensaiar-f8":ensaiarF8,
 testes:async()=>{const s=stageSuites();for(const x of s)console.log(x.id.padEnd(14)+x.status.padEnd(12)+x.resumo);
  process.exitCode=s.some(x=>x.status==="FAIL")?1:0;}};
const fn=commands[cmd];
if(!fn){ajuda();process.exitCode=2;}
else Promise.resolve().then(fn).catch(e=>{log("erro",String(e?.message||e).slice(0,400));process.exitCode=1;});
