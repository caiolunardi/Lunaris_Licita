import {evidence} from "./evidence.mjs";
import {pinnedVersion,resumeAccess} from "./access-resume.mjs";
import {connectedProbe} from "./connection.mjs";
import {execFileSync} from "node:child_process";
import {randomBytes} from "node:crypto";
import {existsSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve,delimiter} from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {check,plan,verify,root,hash} from "../h0/plan.mjs";
import {pinned,identify,destination,config,membership,probeWait,smoke,checkAccess,sample,
 singleVersion,networkFailure,checkEdge} from "./plan.mjs";

const [mode="ensaio",input,...extra]=process.argv.slice(2);
const local=mode==="ensaio";
const fix=mode==="corrigir-origem",auditFix=mode==="resultado-origem";
const fromAccess=fix||auditFix||["retomar-access","conferir-access","apos-vinculo","resultado"].includes(mode);
const resume=mode==="retomar"||mode==="conferir-borda";
const tmp=mkdtempSync(join(tmpdir(),"licita-h1-"));
const emit=(etapa,info={})=>console.log(JSON.stringify({etapa,...info}));
const write=(name,value)=>writeFileSync(join(tmp,name),typeof value==="string"?value:JSON.stringify(value),{mode:0o600});
const read=path=>JSON.parse(readFileSync(path,"utf8"));
let phase="INICIO",changed=false;
function executable(){
 for(const bin of [join(root,"node_modules",".bin"),...process.env.PATH.split(delimiter)]){
  const pkg=resolve(bin,"..","wrangler"),manifest=join(pkg,"package.json");
  if(existsSync(manifest)&&read(manifest).name==="wrangler"&&read(manifest).version==="4.135.0")
   return join(pkg,"bin","wrangler.js");
 }
 throw Error("WRANGLER_4_135_0_AUSENTE");
}
function runner(getAccount){
 const exe=executable();
 const env={...process.env,NO_COLOR:"1",WRANGLER_SEND_METRICS:"false",
  WRANGLER_LOG_PATH:join(tmp,"wrangler.log"),CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV:"false"};
 check(!env.CLOUDFLARE_API_BASE_URL&&!env.CF_API_BASE_URL&&!env.WRANGLER_CONFIG_PATH,"ENDERECO_INVALIDO");
 if(local)for(const k of Object.keys(env))if(/^(CF_|CLOUDFLARE_)/.test(k))delete env[k];
 return (label,...args)=>{
  phase=label;
  if(!local&&label!=="SESSAO"){
   const target=read(join(tmp,"wrangler.json")).account_id;
   check(target&&target===getAccount(),"CONTA_NAO_FIXADA");
   env.CLOUDFLARE_ACCOUNT_ID=target;
  }
  try{
   const result=execFileSync(process.execPath,[exe,...args,"--config","wrangler.json"],{cwd:tmp,env,
    stdio:["ignore","pipe","pipe"],encoding:"utf8",timeout:240000,windowsHide:true,maxBuffer:16*1024*1024});
   return args.includes("--json")?JSON.parse(result):result;
  }catch(e){
   const msg=String(e.stderr||"")+" "+String(e.stdout||"");
   if(label==="AUSENCIA"&&/\b(10007|10090)\b/.test(msg)&&/not found|does not exist|could not be found/i.test(msg))return null;
   if(local&&process.env.GITHUB_ACTIONS)console.error(msg.slice(0,1300));
   const code=msg.match(/code:\s*(\d{4,6})\b/i)?.[1];
   throw Error(code?"CLOUDFLARE_"+code:"WRANGLER_"+label);
  }
 };
}
async function send(url,options){
 try{return await fetch(url,{...options,signal:AbortSignal.timeout(12000)});}
 catch(e){throw Error(networkFailure(e));}
}
async function propagation(label,fn){
 phase=label;
 const until=Date.now()+(fromAccess&&label!=="TESTE_API"?30000:300000);
 for(let i=1;;i++){
  try{return await fn();}catch(e){
   if(Date.now()>=until)throw e;
   if(i===1||i%6===0)emit("H1_AGUARDANDO",{fase:label,tentativa:i,
    motivo:/^[A-Z0-9_]+$/.test(e.message)?e.message:"RESPOSTA_INESPERADA"});
  }
  await delay(5000);
 }
}
async function main(){
 check(!extra.length&&(local?!input:(fromAccess||resume||["verificar","publicar"].includes(mode))&&!!input),"ARGUMENTOS_INVALIDOS");
 check(local||!process.env.CI&&!process.env.GITHUB_ACTIONS,"REMOTO_PROIBIDO_NO_CI");
 const p=local?sample:pinned(read(input));
 const contract=plan();
 let id="1".repeat(32),uuid="11111111-1111-4111-8111-111111111111";
 const run=runner(()=>id);
 const set=kind=>write("wrangler.json",config(kind,id,uuid,p));
 write("wrangler.json",{name:"lunaris-licita-ext-api-hml",compatibility_date:"2026-08-06",workers_dev:false,preview_urls:false});
 const list=()=>destination(run("INVENTARIO","d1","list","--json"));
 if(!local){
  id=identify(run("SESSAO","whoami","--json"),process.env.CLOUDFLARE_ACCOUNT_ID);
  set("edge");
  uuid=list();
 }
 if(!fromAccess)write("consent.json",{EXTENSION_CONSENT_SECRET:randomBytes(32).toString("base64url")});
 const secret=["--secrets-file","consent.json"];
 const builds=fix||auditFix||mode==="resultado"?[]:fromAccess?["api"]:["edge","auth","api"];
 for(const kind of builds){
  set(kind);
  run("BUILD_"+kind.toUpperCase(),"deploy","--dry-run","--outdir",kind,...(kind==="auth"?secret:[]));
 }
 if(builds.length)emit("H1_BUILD_OK");
 if(local)return;
 const absent=kind=>{
  set(kind);
  const versions=run("AUSENCIA","deployments","list","--json");
  check(versions===null,"WORKER_EXISTENTE");
 };
 const query=sql=>{
  set("api");
  const result=run("LEITURA","d1","execute","HML_DB","--remote","--json","--command",sql);
  check(result.length===1&&result[0].success===true,"D1_SEM_CONFIRMACAO");
  return result[0].results;
 };
 const current=kind=>{
  set(kind);
  return singleVersion(run("VERSAO","deployments","list","--json"));
 };
 const unchanged=(kind,expected)=>check(current(kind)===expected,"VERSAO_MUDOU");
 const deploy=kind=>{
  set(kind);
  check(list()===uuid,"BANCO_MUDOU");
  changed=true;
  const log=run("DEPLOY_"+kind.toUpperCase(),"deploy",...(kind==="auth"?secret:[]));
  const version=log.match(/Current Version ID:\s*([0-9a-f-]{36})/i)?.[1];
  check(version,"VERSAO_INDETERMINADA");
  emit("H1_PUBLICADO",{componente:kind,versao:version.slice(0,8),sha256:hash(version)});
  return version;
 };
 const link=insert=>{
  changed=true;
  write("vinculo.sql",insert);
  run("VINCULO","d1","execute","HML_DB","--remote","--yes","--file","vinculo.sql");
 };
 const finish=async()=>{
  await propagation("TESTE_API",()=>smoke(send));
  emit("H1_AGUARDA_LOGIN_CHROME",{empresa:"h0-a",esperaSegundos:65});
 };
 // Targeted follow-up to the first H1 deployment. No API deployment,
 // secret rotation, setup, membership changes or SQL writes on either path.
 if(fix||auditFix){
  const history=()=>{
   set("auth");
   const items=run("HISTORICO_AUTH","deployments","list","--json");
   check(Array.isArray(items)&&items.length>=1&&items.length<=2,"HISTORICO_AUTH_DIVERGENTE");
   if(items.length===2){
    items.sort((a,b)=>Date.parse(a.created_on)-Date.parse(b.created_on));
    check(Date.parse(items[0].created_on)<Date.parse(items[1].created_on),"HISTORICO_AUTH_DIVERGENTE");
   }
   pinnedVersion("auth",singleVersion([items[0]]));
   return items;
  };
  const binding=version=>{
   const data=run("VINCULOS_AUTH","versions","view",version,"--json");
   const bindings=data?.resources?.bindings;
   check(Array.isArray(bindings)&&bindings.some(b=>b.name==="EXTENSION_CONSENT_SECRET"&&b.type==="secret_text")&&
    bindings.some(b=>b.name==="HML_DB"&&b.type==="d1"&&
     (b.database_id??b.id)===uuid&&(b.id===undefined||b.id===uuid)),"VINCULOS_AUTH_DIVERGENTES");
  };
  const original=()=>{
   const id=singleVersion(history());
   binding(id);
   return id;
  };
  const repaired=digest=>{
   const items=history();
   check(items.length===2,"HISTORICO_AUTH_DIVERGENTE");
   const active=singleVersion([items[1]]);
   check(hash(active)===digest&&active!==singleVersion([items[0]]),"AUTH_DIVERGENTE");
   binding(active);
  };
  const inspect=async()=>{
   await propagation("ACCESS",()=>checkAccess(send,p));
   await propagation("API_ATIVA",()=>smoke(send));
   check(list()===uuid,"BANCO_MUDOU");
   return evidence(query,contract.ready,p);
  };
  if(auditFix){
   const expected=read("origem.json").sha256;
   check(/^[a-f0-9]{64}$/.test(expected),"RECIBO_INVALIDO");
   repaired(expected);
   const result=await inspect();
   repaired(expected);
   emit("H1_RESULTADO",result);
   return;
  }
  original();
  const initial=await inspect();
  check(initial.estado==="SEM_CONSENTIMENTO"&&initial.eventos===0,"JA_EXISTE_CONSENTIMENTO");
  set("auth");
  run("BUILD_AUTH","deploy","--dry-run","--outdir","auth","--keep-vars");
  emit("H1_ORIGEM_PREVIA_OK");
  check(list()===uuid,"BANCO_MUDOU");
  original();
  // original() selects the auth config. Preserve the installed secret.
  changed=true;
  const log=run("DEPLOY_AUTH","deploy","--keep-vars");
  const version=log.match(/Current Version ID:\s*([0-9a-f-]{36})/i)?.[1];
  check(version,"VERSAO_INDETERMINADA");
  const sha256=hash(version);
  emit("H1_PUBLICADO",{componente:"auth",versao:version.slice(0,8),sha256});
  repaired(sha256);
  await propagation("ACCESS",()=>checkAccess(send,p));
  emit("H1_ORIGEM_PRONTA",{sha256});
  return;
 }
 if(fromAccess){
  const checkVersions=()=>{
   check(list()===uuid,"BANCO_MUDOU");
   for(const kind of ["edge","auth"])pinnedVersion(kind,current(kind));
  };
  if(mode==="resultado"){
   pinnedVersion("auth",current("auth"));
   await propagation("ACCESS",()=>checkAccess(send,p));
   await propagation("API_ATIVA",()=>smoke(send));
   check(list()===uuid,"BANCO_MUDOU");
   const result=evidence(query,contract.ready,p);
   emit("H1_RESULTADO",result);
   return;
  }
  await resumeAccess({readOnly:mode==="conferir-access",linked:mode==="apos-vinculo",p,ready:contract.ready,
   checkVersions,query,send,observe:propagation,link,activate:()=>deploy("api"),emit});
  if(mode!=="conferir-access")await finish();
  return;
 }
 absent("auth");
 let version;
 if(resume){
  version=current("edge");
  pinnedVersion("edge",version);
  emit("H1_BORDA_EXISTENTE",{versao:version.slice(0,8)});
 }else absent("edge");
 verify(query,contract.ready);
 emit("H1_INVENTARIO_OK",{migracoes:23,tabelas:75});
 if(mode==="verificar")return;
 if(!resume){
  absent("edge");
  version=deploy("edge");
 }
 await propagation("PROPAGACAO_DA_BORDA",()=>checkEdge(send));
 unchanged("edge",version);
 if(mode==="conferir-borda")return emit("H1_BORDA_VERIFICADA");
 const pause=probeWait(Date.now());
 if(pause){
  emit("H1_AGUARDANDO",{fase:"LIMITADOR",esperaSegundos:Math.ceil(pause/1000)});
  await delay(pause);
  unchanged("edge",version);
 }
 phase="LIMITADOR";
 emit("H1_BORDA_429",{tentativa:await connectedProbe(info=>emit("H1_CONEXAO",info))});
 unchanged("edge",version);
 absent("auth");
 const auth=deploy("auth");
 await propagation("ACCESS",()=>checkAccess(send,p));
 emit("H1_ACCESS_REDIRECT_OK");
 check(list()===uuid,"BANCO_MUDOU");
 unchanged("auth",auth);
 unchanged("edge",version);
 verify(query,contract.ready);
 const {insert,confirm}=membership(p);
 link(insert);
 verify(query,[[confirm,[{total:1}],"VINCULO"],["PRAGMA foreign_key_check",[],"FK"]]);
 emit("H1_CONSULTA_OK");
 unchanged("auth",auth);
 unchanged("edge",version);
 await checkAccess(send,p);
 deploy("api");
 await finish();
}
try{await main();}
catch(e){
 const motivo=/^[A-Z0-9_]+$/.test(e.message)?e.message:"FALHA_LOCAL_OU_REDE";
 emit("H1_INTERROMPIDA",{fase:phase,motivo,possivelAlteracao:changed});
 process.exitCode=1;
}finally{rmSync(tmp,{recursive:true,force:true});}
