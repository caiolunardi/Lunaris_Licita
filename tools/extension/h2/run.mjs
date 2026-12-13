import {execFileSync} from "node:child_process";
import {randomBytes} from "node:crypto";
import {existsSync,readFileSync,readdirSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve,delimiter} from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {check,hash,plan,root} from "../h0/plan.mjs";
import {identify,pinned,destination,checkAccess,smoke,networkFailure} from "../h1/plan.mjs";
import {evidence} from "../h1/evidence.mjs";
import {previousH2,previewCount,validatePreview,freshPreview,attempts,digest,settings,history,bindings,closed,proof,smokeH2} from "./plan.mjs";

const [mode,...extra]=process.argv.slice(2),folder=process.env.LICITA_RECEIPTS;
const tmp=mkdtempSync(join(tmpdir(),"licita-h2-"));
const read=f=>JSON.parse(readFileSync(f,"utf8"));
const emit=(etapa,info={})=>console.log(JSON.stringify({etapa,...info}));
let phase="INICIO",changed=false;
const receipt=name=>join(folder,"H2-"+name+".json");
function record(name,data){
 writeFileSync(receipt(name),JSON.stringify(data),{mode:0o600,flag:"wx"});
}
function findCli(){
 for(const bin of process.env.PATH.split(delimiter)){
  if(!bin)continue;
  const pkg=resolve(bin,"..","wrangler"),file=join(pkg,"package.json");
  if(existsSync(file)&&read(file).name==="wrangler"&&read(file).version==="4.135.0")return join(pkg,"bin","wrangler.js");
 }
 throw Error("WRANGLER_AUSENTE");
}
async function send(url,opts){
 try{return await fetch(url,{...opts,signal:AbortSignal.timeout(12000)});}
 catch(e){throw Error(networkFailure(e));}
}
async function observe(label,fn){
 phase=label;
 for(let i=1;;i++){
  try{return await fn();}catch(e){
   if(i>=12||e.message==="AUTOTESTE_RECUSADO")throw e;
   if(i===1||i===6)emit("H2_AGUARDANDO",{fase:label,tentativa:i});
   await delay(5000);
  }
 }
}
async function main(){
 check(["ativar","resultado","retomar","verificar","ampliar"].includes(mode)&&!extra.length&&folder,"MODO_INVALIDO");
 check(!process.env.CI&&!process.env.GITHUB_ACTIONS,"CI_BLOQUEADO");
 const p=pinned(read(join(folder,"h1-local.json"))),ready=plan().ready;
 const auth=read(join(folder,"H1-origem-recibo.json")).sha256;
 const events=readdirSync(folder).filter(f=>/^H1-(continuar|apos-vinculo)-[0-9]+\.json$/.test(f))
  .flatMap(f=>read(join(folder,f))).filter(e=>e.etapa==="H1_PUBLICADO"&&e.componente==="api");
 check(events.length===1&&digest(events[0].sha256)&&digest(auth),"RECIBOS_H1");
 const pins=[events[0].sha256];
 const done=existsSync(receipt("api")),started=existsSync(receipt("prova"));
 check(!done||started,"RECIBOS_H2");
 if(mode==="ativar")check(!started&&!existsSync(receipt("local")),"JA_INICIADO");
 if(mode==="retomar")check(started&&!done,"SEM_RETOMADA");
 if(mode==="resultado")check(done,"H2_NAO_PUBLICADA");
 if(started)pins.push(read(receipt("prova")).sha256);
 if(done)pins.push(read(receipt("api")).sha256);
 const hasExpansion=existsSync(receipt("pncp"));
 const expanded=hasExpansion?read(receipt("pncp")):null;
 check(!hasExpansion||expanded&&typeof expanded==="object","RECIBO_PNCP");
 if(mode==="ampliar"||expanded){
  check(done&&pins[2]===previousH2,"BASE_H2_DIVERGENTE");
  if(expanded){
   check(digest(expanded.sha256)&&Number.isSafeInteger(expanded.antes)&&expanded.antes>=2,"RECIBO_PNCP");
   validatePreview(expanded.previa);
   pins.push(expanded.sha256);
  }
 }
 const env={...process.env,NO_COLOR:"1",WRANGLER_SEND_METRICS:"false",WRANGLER_LOG_PATH:join(tmp,"wrangler.log"),
  CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV:"false"};
 check(!env.CLOUDFLARE_API_BASE_URL&&!env.CF_API_BASE_URL&&!env.WRANGLER_CONFIG_PATH,"ENDERECO_INVALIDO");
 const exe=findCli(),file=join(tmp,"wrangler.json");
 let id,uuid;
 const set=kind=>writeFileSync(file,JSON.stringify(settings(kind,id,uuid,p)),{mode:0o600});
 function run(label,...args){
  phase=label;
  if(label!=="SESSAO")check(id&&read(file).account_id===id&&env.CLOUDFLARE_ACCOUNT_ID===id,"CONTA_NAO_FIXADA");
  try{
   const raw=execFileSync(process.execPath,[exe,...args,"--config","wrangler.json"],{cwd:tmp,env,windowsHide:true,
    stdio:["ignore","pipe","pipe"],encoding:"utf8",timeout:240000,maxBuffer:16*1024*1024});
   return args.includes("--json")?JSON.parse(raw):raw;
  }catch(e){
   const code=(String(e.stderr)+String(e.stdout)).match(/code:\s*(\d{4,6})\b/i)?.[1];
   throw Error(code?"CLOUDFLARE_"+code:"WRANGLER_"+label);
  }
 }
 writeFileSync(file,JSON.stringify({name:"lunaris-licita-ext-api-hml",compatibility_date:"2026-08-06",workers_dev:false,preview_urls:false}));
 id=identify(run("SESSAO","whoami","--json"),env.CLOUDFLARE_ACCOUNT_ID);
 env.CLOUDFLARE_ACCOUNT_ID=id;
 writeFileSync(file,JSON.stringify({...read(file),account_id:id}));
 const list=()=>destination(run("INVENTARIO","d1","list","--json"));
 uuid=list();
 function versions(){
  for(const kind of ["auth","api"]){
   set(kind);
   const active=history(kind,run("HISTORICO_"+kind.toUpperCase(),"deployments","list","--json"),kind==="auth"?[auth]:pins);
   bindings(kind,run("BINDINGS_"+kind.toUpperCase(),"versions","view",active,"--json"),uuid);
  }
 }
 const query=sql=>{
  check(/^(SELECT\s|PRAGMA foreign_key_check$)/.test(sql)&&!sql.includes(";"),"CONSULTA_INVALIDA");
  set("api");
  const result=run("LEITURA","d1","execute","HML_DB","--remote","--json","--command",sql);
  check(result?.length===1&&result[0].success===true,"D1_SEM_CONFIRMACAO");
  return result[0].results;
 };
 const inspect=()=>evidence(query,ready,p);
 async function publish(kind,name,meta={}){
  await observe("ACCESS",()=>checkAccess(send,p));
  check(list()===uuid,"BANCO_MUDOU");
  versions();
  set(kind);
  check(read(file).name==="lunaris-licita-ext-api-hml","ALVO_INVALIDO");
  changed=true;
  const log=run("DEPLOY_"+kind.toUpperCase(),"deploy");
  const v=log.match(/Current Version ID:\s*([0-9a-f-]{36})/i)?.[1];
  check(v,"VERSAO_INDETERMINADA");
  const item={versao:v.slice(0,8),sha256:hash(v)};
  record(name,{...item,...meta});
  emit("H2_PUBLICADO",{componente:name,...item});
  pins.push(item.sha256);
  versions();
 }
 versions();
 await observe("ACCESS",()=>checkAccess(send,p));
 await observe("API",()=>done?smokeH2(send):smoke(send));
 const baseline=inspect();
 emit(done?"H2_INVENTARIO":"H1_INVENTARIO",baseline);
 if(mode==="verificar")return emit("H2_VERIFICACAO_OK");
 if(mode==="ampliar"){
  if(baseline.emPrazo)throw Error("DESCONECTAR_ANTES");
  closed(baseline,false);
  if(!expanded){
   set("h2");
   run("BUILD_H2","deploy","--dry-run","--outdir","h2");
   emit("H2_BUILD_OK");
   const confirmed=inspect();
   closed(confirmed,false);
   await publish("h2","pncp",{antes:confirmed.emitidas,previa:previewCount(query)});
   await observe("H2",()=>smokeH2(send));
   versions();
  }
  return emit("H2_PNCP_LIVRE",{empresa:"h0-a",publicadoAgora:!expanded});
 }
 if(done){
  versions();
  const seen=attempts(query);
  if(expanded)seen.anexos=freshPreview(previewCount(query),expanded.previa);
  emit("H2_TENTATIVAS",seen);
  closed(baseline,false);
  check(baseline.emitidas>(expanded?.antes??2),"FALTA_NOVO_CICLO");
  check(Object.values(seen).every(Boolean),"FALTAM_CONSULTAS");
  return emit("H2_CICLO_ENCERRADO",baseline);
 }
 closed(baseline,true);
 check(!Object.values(attempts(query)).some(Boolean),"CONTADORES_PREEXISTENTES");
 const key=started?read(receipt("local")).key:randomBytes(32).toString("hex");
 check(digest(key),"RECIBO_LOCAL");
 if(!started){
  const entry=settings("check",id,uuid,p).main;
  const source=readFileSync(entry,"utf8");
  check(source.split("__H1_CHECK_DIGEST__").length===2,"MARCADOR_INVALIDO");
  writeFileSync(entry,source.replace("__H1_CHECK_DIGEST__",hash(key)));
 }
 for(const kind of started?["h2"]:["check","h2"]){
  set(kind);
  run("BUILD_"+kind.toUpperCase(),"deploy","--dry-run","--outdir",kind);
 }
 emit("H2_BUILD_OK");
 if(!started){
  record("local",{key});
  await publish("check","prova");
 }
 await observe("PROVA",()=>proof(send,key));
 await observe("H1",()=>smoke(send));
 closed(inspect(),true);
 emit("H1_RECUSAS_OK",{jwt:true,pkce:true,consumido:true});
 await publish("h2","api");
 await observe("H2",()=>smokeH2(send));
 closed(inspect(),true);
 versions();
 emit("H2_PRONTA_BRAVE",{empresa:"h0-a"});
}
try{await main();writeFileSync(join(root,"concluido.txt"),mode,{flag:"wx"});}
catch(e){
 emit("H2_INTERROMPIDA",{fase:phase,motivo:/^[A-Z0-9_]+$/.test(e.message)?e.message:"FALHA_LOCAL_OU_REDE",possivelAlteracao:changed});
 process.exitCode=1;
}finally{rmSync(tmp,{recursive:true,force:true});}
