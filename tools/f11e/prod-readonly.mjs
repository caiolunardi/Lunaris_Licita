#!/usr/bin/env node
// F11E R153 — coleta SOMENTE LEITURA do D1 PROD e export integral, executada NA MAQUINA
// DO GESTOR com a sessao Wrangler ja autenticada. Nunca roda no conteiner (sem rede).
//
//   node tools/f11e/prod-readonly.mjs preflight --saida <dir-privado>
//   node tools/f11e/prod-readonly.mjs export    --saida <dir-privado> --copia <dir-privado-2>
//   node tools/f11e/prod-readonly.mjs pos       --saida <dir-privado>
//   node tools/f11e/prod-readonly.mjs preflight --saida <dir> --modo pre-release   (R156, explicito)
//
// Modo pre-release (R156): estado pos-importacao imediatamente antes do RELEASE. G4 exige o vinculo
// ADMIN ativo da operadora com a empresa INATIVA; G5 exige job unico em CONFERENCIA com cursor completo,
// lote em CONFERENCIA, anexos todos VERIFICADOS e nenhuma intencao F11D pendente. O modo padrao
// (empresa ATIVA e vazia) nao muda.
//
// Garantias: toda consulta remota passa por assertReadOnly (somente SELECT/WITH, um unico
// statement, sem palavras de escrita/DDL/PRAGMA/transacao); nao usa `migrations list`
// (que executa CREATE TABLE IF NOT EXISTS), nao usa `execute --file` (API de importacao);
// nao imprime tokens; IDs reais so vao para arquivos no diretorio privado.
import {spawnSync} from "node:child_process";
import {readFileSync,writeFileSync,existsSync,mkdirSync,statSync,copyFileSync,createReadStream} from "node:fs";
import {join,resolve,basename} from "node:path";
import {createHash} from "node:crypto";
import {rowsSQL,fingerprintRows,isAppTable,EXCLUDED,IDENT} from "./lib/fingerprint.mjs";
import {EMPTY_TABLES} from "./lib/promotion.mjs";

export const PROD_NAME="lunaris-licita-prod",WORKER="lunaris-licita",OPERATOR="lunaris.licitacoes@gmail.com";
const WRITE=/\b(INSERT|UPDATE|DELETE|REPLACE|UPSERT|CREATE|DROP|ALTER|ATTACH|DETACH|VACUUM|REINDEX|ANALYZE|PRAGMA|BEGIN|COMMIT|ROLLBACK|SAVEPOINT|RELEASE|TRANSACTION|TEMP|TEMPORARY)\b/i;
export function assertReadOnly(sql){
 const s=String(sql).trim().replace(/;\s*$/,"");
 const bare=s.replace(/'(?:[^']|'')*'/g,"''").replace(/"(?:[^"]|"")*"/g,'""');
 if(bare.includes(";"))throw Error("F11E_SQL_MULTIPLO_RECUSADO");
 if(!/^(SELECT|WITH)\b/i.test(bare))throw Error("F11E_SQL_NAO_SELECT_RECUSADO");
 if(WRITE.test(bare))throw Error("F11E_SQL_COM_PALAVRA_DE_ESCRITA_RECUSADO");
 return s;
}
const sha=b=>createHash("sha256").update(b).digest("hex");
const fileSha=p=>new Promise((ok,ko)=>{const h=createHash("sha256");createReadStream(p).on("data",d=>h.update(d)).on("end",()=>ok(h.digest("hex"))).on("error",ko);});
const lit=v=>{if(!IDENT.test(v)&&!/^[A-Za-z0-9_.@-]{1,128}$/.test(v))throw Error("F11E_LITERAL_INVALIDO");return "'"+v+"'";};
const WR=resolve("node_modules/wrangler/bin/wrangler.js");
function wrangler(args,{json=true}={}){
 const r=spawnSync(process.execPath,[WR,...args],{encoding:"utf8",maxBuffer:256*1024*1024,
  env:{...process.env,WRANGLER_SEND_METRICS:"false",CI:"1"}});
 if(r.status!==0){
  const notes=[...String(r.stdout||"").matchAll(/"text":\s*"([^"]*(?:SQLITE|D1_|error|limit|too)[^"]*)"/gi)].map(m=>m[1]).slice(0,2);
  throw Error("F11E_WRANGLER_FALHOU "+args.slice(0,2).join(" ")+" exit "+r.status+" "+notes.join(" | ").slice(0,200)+
   (args[1]==="execute"?" sql="+String(args.at(-1)).slice(0,90)+"… ("+String(args.at(-1)).length+" chars)":""));
 }
 if(!json)return r.stdout;
 const t=r.stdout.slice(r.stdout.search(/[\[{]/));
 return JSON.parse(t);
}
export function query(sql){
 const s=assertReadOnly(sql);
 const out=wrangler(["d1","execute",PROD_NAME,"--remote","--json","--command",s]);
 const res=Array.isArray(out)?out[0]:out;
 if(!res||res.success===false)throw Error("F11E_CONSULTA_FALHOU");
 return res.results||[];
}
function wranglerConfig(){
 const t=readFileSync("wrangler.jsonc","utf8");
 const name=/"name"\s*:\s*"([^"]+)"/.exec(t)?.[1];
 const m=/"database_name"\s*:\s*"([^"]+)"[\s\S]*?"database_id"\s*:\s*"([^"]+)"/.exec(t);
 return {worker:name,d1Nome:m?.[1],d1Id:m?.[2]};
}
// Inventario integral: esquema remoto, colunas, contagens e impressao digital por tabela.
export function snapshot(){
 const master=query("SELECT type,name,tbl_name,sql FROM sqlite_master ORDER BY type,name");
 const tables=master.filter(o=>o.type==="table"&&isAppTable(o.name)).map(o=>o.name).sort();
 // JOIN com sqlite_master toca tabelas _cf_* (SQLITE_AUTH no D1): colunas por tabela nominal.
 const byTable={};
 for(let i=0;i<tables.length;i+=5){ // D1: limite de 5 termos em SELECT composto
  const part=tables.slice(i,i+5);
  const cols=query(part.map(t=>"SELECT "+lit(t)+" AS t,name AS c,cid FROM pragma_table_info("+lit(t)+")").join(" UNION ALL "));
  for(const t of part)byTable[t]=cols.filter(r=>r.t===t).sort((a,b)=>a.cid-b.cid).map(r=>r.c);
 }
 const inv={};
 // Lotes de tabelas por consulta (UNION ALL) para limitar chamadas; cada linha leva o nome da tabela.
 for(let i=0;i<tables.length;i+=5){
  const part=tables.slice(i,i+5);
  const sql=part.map(t=>"SELECT "+lit(t)+" AS t,r FROM ("+rowsSQL(t,byTable[t])+")").join(" UNION ALL ");
  const rows=query(sql);
  for(const t of part)inv[t]=fingerprintRows(rows.filter(r=>r.t===t).map(r=>r.r));
 }
 const esquema=master.filter(o=>isAppTable(o.name)&&!/^sqlite_autoindex/.test(o.name))
  .map(o=>({type:o.type,name:o.name,sqlSha256:sha(String(o.sql||"").replace(/\s+/g," ").trim())}));
 return {coletadoEm:new Date().toISOString(),tabelas:tables.length,inventario:inv,esquema,
  colunas:byTable,internasExcluidas:master.filter(o=>o.type==="table"&&!isAppTable(o.name)).map(o=>o.name)};
}
function writeJson(p,v){writeFileSync(p,JSON.stringify(v,null,1));return p;}
const flags={};for(let i=3;i<process.argv.length;i++){const a=process.argv[i];if(a.startsWith("--")){const n=process.argv[i+1];
 if(n&&!n.startsWith("--")){flags[a.slice(2)]=n;i++;}else flags[a.slice(2)]=true;}}

async function preflight(dir){
 const gates=[],stop=(id,ok,det={})=>{gates.push({id,ok,...det});return ok;};
 const cfg=wranglerConfig();
 const version=String(wrangler(["--version"],{json:false})).trim().split("\n").pop();
 const who=String(wrangler(["whoami"],{json:false}));
 const accounts=[...new Set(who.match(/\b[0-9a-f]{32}\b/g)||[])];
 const list=wrangler(["d1","list","--json"]);
 const info=wrangler(["d1","info",PROD_NAME,"--json"]);
 const sameName=list.filter(d=>d.name===PROD_NAME);
 stop("G1_conta",accounts.length===1&&!/not authenticated/i.test(who),{contas:accounts.length});
 stop("G2_identidade_d1",cfg.d1Nome===PROD_NAME&&cfg.worker===WORKER&&sameName.length===1&&
  sameName[0].uuid===cfg.d1Id&&info.uuid===cfg.d1Id,{confereComWranglerJsonc:info.uuid===cfg.d1Id});
 const outros=list.filter(d=>d.uuid!==cfg.d1Id);
 stop("G3_isolamento",new Set(list.map(d=>d.uuid)).size===list.length&&outros.every(d=>d.name!==PROD_NAME),
  {outrosBancos:outros.map(d=>d.name)});
 const migr=query("SELECT id,name,applied_at FROM d1_migrations ORDER BY id");
 const snap=snapshot();
 const has=t=>snap.tabelas&&snap.inventario[t]!==undefined;
 const op=query("SELECT u.id AS usuario,ue.empresa_id AS empresa,ue.papel AS papel,ue.ativo AS vinculo_ativo,"+
  "e.ativo AS empresa_ativa FROM usuarios u JOIN usuarios_empresas ue ON ue.usuario_id=u.id "+
  "JOIN empresas e ON e.id=ue.empresa_id WHERE u.email_normalizado="+lit(OPERATOR));
 const preRelease=flags.modo==="pre-release";
 if(flags.modo&&!preRelease)throw Error("F11E_MODO_INVALIDO");
 const ativos=op.filter(r=>Number(r.vinculo_ativo)===1&&Number(r.empresa_ativa)===(preRelease?0:1));
 const admin=ativos.filter(r=>String(r.papel).toUpperCase()==="ADMIN");
 stop("G4_empresa_operadora",admin.length===1&&ativos.length===1&&(!preRelease||op.filter(r=>Number(r.vinculo_ativo)===1).length===1),
  {modo:preRelease?"pre-release":"pre-importacao",vinculos:op.length,ativos:ativos.length,admin:admin.length});
 const empresa=admin.length===1?admin[0].empresa:null;
 let ocupacao={},estadoPreRelease=null;
 if(empresa&&preRelease){
  const e=lit(empresa);
  estadoPreRelease=query("SELECT (SELECT COUNT(*) FROM f11_migracao_jobs WHERE empresa_id="+e+") AS jobs,"+
   "(SELECT estado FROM f11_migracao_jobs WHERE empresa_id="+e+") AS estado,"+
   "(SELECT cursor FROM f11_migracao_jobs WHERE empresa_id="+e+") AS cursor,"+
   "(SELECT total_statements FROM f11_migracao_jobs WHERE empresa_id="+e+") AS total,"+
   "(SELECT total_registros FROM f11_migracao_jobs WHERE empresa_id="+e+") AS registros,"+
   "(SELECT fingerprint FROM f11_migracao_jobs WHERE empresa_id="+e+") AS fingerprint,"+
   "(SELECT COUNT(*) FROM f11_migracao_passos WHERE empresa_id="+e+") AS passos,"+
   "(SELECT l.estado FROM lotes_migracao l JOIN f11_migracao_jobs j ON j.id=l.id AND j.empresa_id=l.empresa_id WHERE l.empresa_id="+e+") AS lote,"+
   "(SELECT COUNT(*) FROM legado_anexos_pendentes WHERE empresa_id="+e+") AS anexos,"+
   "(SELECT COUNT(*) FROM legado_anexos_pendentes WHERE empresa_id="+e+" AND estado='VERIFICADO') AS anexosVerificados,"+
   "(SELECT COUNT(*) FROM operacoes WHERE empresa_id="+e+" AND tipo='F11_RECONCILIAR_DOCUMENTO' AND estado<>'CONCLUIDA') AS intencoesAbertas")[0]||{};
  const x=estadoPreRelease;
  const okPR=Number(x.jobs)===1&&x.estado==="CONFERENCIA"&&Number(x.cursor)===Number(x.total)&&Number(x.total)>0&&
   x.lote==="CONFERENCIA"&&Number(x.anexos)>0&&Number(x.anexos)===Number(x.anexosVerificados)&&Number(x.intencoesAbertas)===0;
  stop("G5_estado_pre_release",okPR,{jobs:x.jobs,estado:x.estado,cursor:x.cursor,total:x.total,registros:x.registros,
   passos:x.passos,lote:x.lote,anexos:x.anexos,anexosVerificados:x.anexosVerificados,intencoesAbertas:x.intencoesAbertas,
   fingerprint12:String(x.fingerprint||"").slice(0,12)});
 }
 if(empresa&&!preRelease){
  const parts=EMPTY_TABLES.filter(has).map(t=>"(SELECT COUNT(*) FROM \""+t+"\" WHERE empresa_id="+lit(empresa)+") AS "+t);
  const extra=["eventos_auditoria","operacoes"].filter(has).map(t=>"(SELECT COUNT(*) FROM \""+t+"\" WHERE empresa_id="+lit(empresa)+
   " AND origem_dado='LEGADO') AS "+t+"_legado");
  ocupacao=query("SELECT "+[...parts,...extra].join(",")+"")[0]||{};
 }
 const ocupadas=Object.entries(ocupacao).filter(([,v])=>Number(v)!==0).map(([k])=>k);
 if(!preRelease)stop("G5_ocupacao",!!empresa&&ocupadas.length===0,{tabelasVerificadas:Object.keys(ocupacao).length,ocupadas,
  tabelasDoBeginAusentesEmProd:EMPTY_TABLES.filter(t=>!has(t))});
 else if(!empresa)stop("G5_estado_pre_release",false,{});
 let worker={};
 try{worker.deployments=wrangler(["deployments","list","--name",WORKER,"--json"]);}catch(e){worker.erroDeployments=e.message.slice(0,160);}
 try{worker.versions=wrangler(["versions","list","--name",WORKER,"--json"]);}catch(e){worker.erroVersions=e.message.slice(0,160);}
 const deps=Array.isArray(worker.deployments)?worker.deployments:[];
 const ativo=deps.slice().sort((a,b)=>String(b.created_on).localeCompare(String(a.created_on)))[0];
 worker.ativa=ativo?{deploymentId:ativo.id,criadoEm:ativo.created_on,versoes:(ativo.versions||[]).map(v=>({id:v.version_id,percentual:v.percentage}))}:null;
 stop("G6_worker_versao_ativa",!!worker.ativa,{});
 const r={formato:"f11e-preflight-prod-1",executadoEm:new Date().toISOString(),wranglerVersao:version,
  d1:{nome:PROD_NAME,id:cfg.d1Id,tamanho:info.database_size,tabelasInfo:info.num_tables,regiao:info.running_in_region},
  worker:{nome:WORKER,ativa:worker.ativa,erro:worker.erroDeployments||null},
  modo:preRelease?"pre-release":"pre-importacao",estadoPreRelease,
  migrations:migr,empresa,operadora:OPERATOR,vinculos:op,ocupacao,snapshotPre:snap,gates,
  aprovado:gates.every(g=>g.ok)};
 writeJson(join(dir,"preflight.json"),r);
 if(worker.deployments)writeJson(join(dir,"worker-deployments.json"),worker.deployments);
 if(worker.versions)writeJson(join(dir,"worker-versions.json"),worker.versions);
 console.log(JSON.stringify({F11E_PREFLIGHT:r.aprovado?"APROVADO":"INTERROMPIDO",wrangler:version,
  migrations:migr.length,ultimaMigration:migr.at(-1)?.name||null,tabelasAplicacao:snap.tabelas,
  internasExcluidas:snap.internasExcluidas,gates:gates.map(g=>g.id+":"+(g.ok?"OK":"FALHA")),
  ocupadas,workerVersaoAtiva:worker.ativa?.versoes?.[0]?.id||null,workerDeployEm:worker.ativa?.criadoEm||null}));
 process.exitCode=r.aprovado?0:3;
}
async function exportar(dir,copia){
 const pf=JSON.parse(readFileSync(join(dir,"preflight.json"),"utf8"));
 if(!pf.aprovado)throw Error("F11E_PREFLIGHT_NAO_APROVADO");
 if(Date.now()-Date.parse(pf.executadoEm)>3600e3)throw Error("F11E_PREFLIGHT_EXPIRADO_REPITA");
 const stamp=new Date().toISOString().replace(/[-:]/g,"").replace(/\..*/,"Z");
 const out=join(dir,"..","lunaris-licita-prod-"+stamp+".sql");
 if(existsSync(out))throw Error("F11E_ARQUIVO_JA_EXISTE");
 const cmd="wrangler d1 export "+PROD_NAME+" --remote --output "+basename(out);
 const t0=new Date();
 const r=spawnSync(process.execPath,[WR,"d1","export",PROD_NAME,"--remote","--output",out],
  {encoding:"utf8",maxBuffer:64*1024*1024,env:{...process.env,WRANGLER_SEND_METRICS:"false",CI:"1"}});
 const t1=new Date();
 const ok=r.status===0&&existsSync(out)&&statSync(out).size>0;
 const bytes=existsSync(out)?statSync(out).size:0;
 const digest=ok?await fileSha(out):null;
 let copiaOk=false,copiaPath=null;
 if(ok){mkdirSync(copia,{recursive:true});copiaPath=join(copia,basename(out));copyFileSync(out,copiaPath);
  copiaOk=(await fileSha(copiaPath))===digest;}
 const e={formato:"f11e-export-prod-1",arquivo:basename(out),caminho:resolve(out),copia:copiaPath,
  inicio:t0.toISOString(),fim:t1.toISOString(),duracaoMs:t1-t0,comando:cmd,wranglerVersao:pf.wranglerVersao,
  codigoSaida:r.status,bytes,arquivoSha256:digest,copiaShaConfere:copiaOk,
  erro:ok?null:String(r.stderr||"").split("\n").filter(l=>/error|✘/i.test(l)).slice(0,3).join(" | ").slice(0,300)};
 writeJson(join(dir,"export.json"),e);
 console.log(JSON.stringify({F11E_EXPORT:ok&&copiaOk?"OK":"FALHOU",bytes,duracaoMs:e.duracaoMs,codigoSaida:r.status,
  sha12:digest?.slice(0,12)||null,copiaShaConfere:copiaOk,erro:e.erro}));
 process.exitCode=ok&&copiaOk?0:4;
}
async function pos(dir){
 const pf=JSON.parse(readFileSync(join(dir,"preflight.json"),"utf8"));
 const ex=JSON.parse(readFileSync(join(dir,"export.json"),"utf8"));
 if(ex.codigoSaida!==0)throw Error("F11E_EXPORT_FALHOU");
 const migr=query("SELECT id,name,applied_at FROM d1_migrations ORDER BY id");
 const snap=snapshot();
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const diffs=Object.keys({...pf.snapshotPre.inventario,...snap.inventario}).filter(t=>
  !same(pf.snapshotPre.inventario[t],snap.inventario[t]));
 const meta={formato:"f11e-backup-d1-2",
  origem:"consultas remotas SOMENTE LEITURA (wrangler d1 execute --remote, SELECT) antes e depois do export",
  d1Nome:PROD_NAME,d1Id:pf.d1.id,comando:ex.comando,wranglerVersao:ex.wranglerVersao,codigoSaida:ex.codigoSaida,
  exportadoEm:ex.inicio,exportFim:ex.fim,duracaoMs:ex.duracaoMs,bytes:ex.bytes,arquivo:ex.arquivo,
  arquivoSha256:ex.arquivoSha256,copiaShaConfere:ex.copiaShaConfere,
  migrations:migr.map(m=>m.name),migrationsPre:pf.migrations.map(m=>m.name),
  empresa:pf.empresa,operadora:pf.operadora,workerVersaoAtiva:pf.worker.ativa,
  modoBk9:pf.modo||"pre-importacao",estadoPreRelease:pf.estadoPreRelease||null,
  tabelasExcluidas:EXCLUDED,internasObservadas:snap.internasExcluidas,
  esquemaRemoto:snap.esquema,esquemaRemotoPre:pf.snapshotPre.esquema,
  inventario:{pre:{coletadoEm:pf.snapshotPre.coletadoEm,tabelas:pf.snapshotPre.inventario},
   pos:{coletadoEm:snap.coletadoEm,tabelas:snap.inventario}},
  contagens:Object.fromEntries(Object.entries(snap.inventario).map(([t,v])=>[t,v.linhas])),
  consistenciaRemota:{preIgualPos:diffs.length===0&&same(pf.migrations.map(m=>m.name),migr.map(m=>m.name))&&
   same(pf.snapshotPre.esquema,snap.esquema),tabelasAlteradasDurantejanela:diffs}};
 writeJson(join(dir,"..","backup-metadados.json"),meta);
 console.log(JSON.stringify({F11E_POS_EXPORT:"OK",tabelas:snap.tabelas,preIgualPos:meta.consistenciaRemota.preIgualPos,
  tabelasAlteradas:diffs.length,migrations:migr.length}));
}
const fase=process.argv[2];
if(/prod-readonly\.mjs$/.test(process.argv[1]||"")){
 const dir=flags.saida&&resolve(flags.saida);
 const run={preflight:()=>preflight(dir),export:()=>exportar(dir,resolve(flags.copia||join(dir,"..","copia-privada"))),pos:()=>pos(dir)}[fase];
 if(!run||!dir)console.log("uso: preflight|export|pos --saida <dir>");
 else{mkdirSync(dir,{recursive:true});run().catch(e=>{console.error(String(e.message).slice(0,400));process.exitCode=1;});}
}
