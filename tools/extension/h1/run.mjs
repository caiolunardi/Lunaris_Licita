import {execFileSync} from "node:child_process";
import {randomBytes} from "node:crypto";
import {existsSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve,delimiter} from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {check,plan,verify,root} from "../h0/plan.mjs";
import {pinned,identify,destination,config,membership,probe,smoke,checkAccess,sample} from "./plan.mjs";

const [mode="ensaio",input,...extra]=process.argv.slice(2);
const local=mode==="ensaio";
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
function runner(){
 const exe=executable();
 const env={...process.env,NO_COLOR:"1",WRANGLER_SEND_METRICS:"false",
  WRANGLER_LOG_PATH:join(tmp,"wrangler.log"),CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV:"false"};
 check(!env.CLOUDFLARE_API_BASE_URL&&!env.CF_API_BASE_URL&&!env.WRANGLER_CONFIG_PATH,"ENDERECO_INVALIDO");
 if(local)for(const k of Object.keys(env))if(/^(CF_|CLOUDFLARE_)/.test(k))delete env[k];
 return (label,...args)=>{
  phase=label;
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
 return fetch(url,{...options,signal:AbortSignal.timeout(12000)});
}
async function propagation(label,fn){
 phase=label;
 for(let i=0;i<24;i++){
  try{return await fn();}catch(e){if(i===23)throw e;}
  await delay(5000);
 }
}
async function main(){
 check(!extra.length&&(local?!input:["verificar","publicar"].includes(mode)&&!!input),"ARGUMENTOS_INVALIDOS");
 check(local||!process.env.CI&&!process.env.GITHUB_ACTIONS,"REMOTO_PROIBIDO_NO_CI");
 const p=local?sample:pinned(read(input));
 const contract=plan(),run=runner();
 let id="1".repeat(32),uuid="11111111-1111-4111-8111-111111111111";
 const set=kind=>write("wrangler.json",config(kind,id,uuid,p));
 write("wrangler.json",{name:"lunaris-licita-ext-api-hml",compatibility_date:"2026-08-06",workers_dev:false,preview_urls:false});
 const list=()=>destination(run("INVENTARIO","d1","list","--json"));
 if(!local){
  id=identify(run("SESSAO","whoami","--json"),process.env.CLOUDFLARE_ACCOUNT_ID);
  set("edge");
  uuid=list();
 }
 const secret=["--secrets-file","consent.json"];
 write("consent.json",{EXTENSION_CONSENT_SECRET:randomBytes(32).toString("base64url")});
 for(const kind of ["edge","auth","api"]){
  set(kind);
  run("BUILD_"+kind.toUpperCase(),"deploy","--dry-run","--outdir",kind,...(kind==="auth"?secret:[]));
 }
 emit("H1_BUILD_OK");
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
 absent("auth");absent("edge");
 verify(query,contract.ready);
 emit("H1_INVENTARIO_OK",{migracoes:23,tabelas:75});
 if(mode==="verificar")return;
 const deploy=kind=>{
  set(kind);
  check(list()===uuid,"BANCO_MUDOU");
  changed=true;
  const log=run("DEPLOY_"+kind.toUpperCase(),"deploy",...(kind==="auth"?secret:[]));
  const version=log.match(/Current Version ID:\s*([0-9a-f-]{36})/i)?.[1];
  check(version,"VERSAO_INDETERMINADA");
  emit("H1_PUBLICADO",{componente:kind,versao:version.slice(0,8)});
  return version;
 };
 absent("edge");
 const version=deploy("edge");
 await propagation("PROPAGACAO_DA_BORDA",async()=>{
  const r=await send("https://licita-ext-api-hml.lunaris.dev.br/api/v1/extension/me",{redirect:"manual"});
  check(r.status===404&&(await r.json()).error==="unknown_route","AGUARDANDO_BORDA");
 });
 phase="LIMITADOR";
 emit("H1_BORDA_429",{tentativa:await probe(send)});
 absent("auth");
 deploy("auth");
 await propagation("ACCESS",()=>checkAccess(send,p));
 emit("H1_ACCESS_REDIRECT_OK");
 check(list()===uuid,"BANCO_MUDOU");
 verify(query,contract.ready);
 const {insert,confirm}=membership(p);
 write("vinculo.sql",insert);
 run("VINCULO","d1","execute","HML_DB","--remote","--yes","--file","vinculo.sql");
 verify(query,[[confirm,[{total:1}],"VINCULO"],["PRAGMA foreign_key_check",[],"FK"]]);
 emit("H1_CONSULTA_OK");
 set("edge");
 const history=run("VERSAO","deployments","list","--json");
 check(Array.isArray(history)&&history.length===1&&history[0].versions?.length===1&&
  history[0].versions[0].version_id===version,"VERSAO_MUDOU");
 await checkAccess(send,p);
 deploy("api");
 await propagation("TESTE_API",()=>smoke(send));
 emit("H1_AGUARDA_LOGIN_CHROME",{empresa:"h0-a",esperaSegundos:65});
}
try{await main();}
catch(e){
 const motivo=/^[A-Z0-9_]+$/.test(e.message)?e.message:"FALHA_LOCAL_OU_REDE";
 emit("H1_INTERROMPIDA",{fase:phase,motivo,possivelAlteracao:changed});
 process.exitCode=1;
}finally{rmSync(tmp,{recursive:true,force:true});}
