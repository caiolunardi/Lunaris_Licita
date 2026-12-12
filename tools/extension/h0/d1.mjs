// No credentials in arguments or output. No deployment, deletion, resume or user-supplied D1.
import {execFileSync} from "node:child_process";
import {existsSync,mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync,copyFileSync} from "node:fs";
import {homedir,tmpdir} from "node:os";
import {join,resolve,delimiter} from "node:path";
import {pathToFileURL} from "node:url";
import {root,check,hash,target,inventory,fresh,verify,plan} from "./plan.mjs";

const version="4.135.0";
const uuid=/\b[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\b/g;
const write=(file,value)=>writeFileSync(file,JSON.stringify(value,null,2)+"\n",{mode:0o600});
const output=value=>console.log(JSON.stringify(value));
function executable(){
 for(const bin of [join(root,"node_modules",".bin"),...process.env.PATH.split(delimiter)]){
  const pkg=resolve(bin,"..","wrangler");
  if(existsSync(join(pkg,"package.json"))){
   const m=JSON.parse(readFileSync(join(pkg,"package.json"),"utf8"));
   if(m.name==="wrangler"&&m.version===version)return join(pkg,"bin","wrangler.js");
  }
 }
 throw Error("WRANGLER_4_135_0_AUSENTE");
}
function cli(dir,local){
 const bin=executable();
 const env={...process.env,WRANGLER_SEND_METRICS:"false",NO_COLOR:"1",
  WRANGLER_LOG_PATH:join(dir,"wrangler.log"),CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV:"false"};
 check(!env.CLOUDFLARE_API_BASE_URL&&!env.CF_API_BASE_URL,"API_ALTERNATIVA");
 if(local)for(const k of Object.keys(env))if(/^(CF_|CLOUDFLARE_)/.test(k))delete env[k];
 return (label,...args)=>{
  if(local)output({wranglerLocal:label,consulta:label==="LEITURA"?args.at(-1).slice(0,44):undefined});
  try{
   const text=execFileSync(process.execPath,[bin,...args,"--config","wrangler.json"],{
    cwd:dir,env,stdio:["ignore","pipe","pipe"],encoding:"utf8",maxBuffer:16*1024*1024,
    timeout:300000,windowsHide:true
   });
   return args.includes("--json")?JSON.parse(text):text;
  }catch(e){
   if(local&&process.env.GITHUB_ACTIONS==="true"){
    // Only the synthetic local CI receives CLI diagnostics. Never print online output.
    console.error("Wrangler local",e.status,String(e.stderr||e.message).slice(0,550),String(e.stdout||"").slice(0,330));
   }
   const code=String(e.stderr||"").match(/\b(?:SQLITE_[A-Z_]+|D1_ERROR|AUTHENTICATION_ERROR)\b/)?.[0];
   throw Error("WRANGLER_"+label+(code?"_"+code:""));
  }
 };
}
export function account(response,explicit){
 const ids=response?.accounts?.map(a=>a.id)||[];
 const id=explicit||(ids.length===1?ids[0]:null);
 check(typeof id==="string"&&/^[a-f0-9]{32}$/.test(id)&&ids.includes(id),"CONTA_NAO_DETERMINADA");
 return id;
}
export function setup({dir,run,mode,p,emit=output,explicit,home=homedir()}){
 const local=mode==="ensaio-wrangler";
 check(local||mode==="inventario"||mode==="provisionar","MODO_INVALIDO");
 const model={name:"licita-h0-offline",compatibility_date:"2026-08-06",workers_dev:false,preview_urls:false};
 const config=join(dir,"wrangler.json");
 write(config,model);
 const list=()=>inventory(run("LISTA","d1","list","--json"));
 let before,created,proof;
 const data={alvo:target,...p.summary};
 if(local)created="16400000-0000-4000-8000-0000000000d1";
 else{
  const id=account(run("SESSAO","whoami","--json"),explicit);
  model.account_id=id;
  write(config,model);
  before=list();
  Object.assign(data,{contaHash:hash(id),inventarioAnterior:before.prior,totalAnterior:before.total,alvoExiste:!!before.current});
  emit({etapa:"INVENTARIO_D1",...data});
  if(mode==="inventario")return;
  check(!before.current,"ALVO_EXISTENTE_NAO_REUTILIZAR");
  // Only the CLI-created identity may authorize the subsequent, separately bound operations.
  proof=mkdtempSync(join(home,"licita-h0-"));
  write(join(proof,"antes.json"),data);
  const raw=run("CRIACAO","d1","create",target,"--update-config","--binding","HML_DB");
  const configText=readFileSync(config,"utf8");
  const ids=new Set(configText.match(uuid)||[]);
  if(!ids.size)for(const value of raw.match(uuid)||[])ids.add(value);
  check(ids.size===1,"RESPOSTA_CRIACAO_AMBIGUA");
  [created]=ids;
  fresh(before,list(),created);
  data.alvoHash=hash(created);
  write(join(proof,"criado.json"),data);
  emit({etapa:"D1_NOVO_CONFIRMADO",alvoHash:data.alvoHash});
 }
 const bind={...model,d1_databases:[{binding:"HML_DB",database_name:target,database_id:created,migrations_dir:"migrations"}]};
 write(config,bind);
 const assertTarget=()=>{
  check(JSON.stringify(JSON.parse(readFileSync(config,"utf8")))===JSON.stringify(bind),"BINDING_ALTERADO");
  if(!local)fresh(before,list(),created);
 };
 const scope=local?"--local":"--remote";
 const read=sql=>{
  const response=run("LEITURA","d1","execute","HML_DB",scope,"--json","--command",sql);
  check(Array.isArray(response)&&response.length===1&&response[0].success===true,"LEITURA_INCOMPLETA");
  return response[0].results;
 };
 assertTarget();
 verify(read,[[p.schema,[],"BANCO_NAO_VAZIO"]]);
 mkdirSync(join(dir,"migrations"));
 for(const file of p.migrations)writeFileSync(join(dir,"migrations",file.name),file.sql,{flag:"wx"});
 assertTarget();
 run("MIGRACOES","d1","migrations","apply","HML_DB",scope);
 verify(read,p.migrated);
 emit({etapa:"M001_M023_VERIFICADAS",local});
 assertTarget();
 writeFileSync(join(dir,"h0.sql"),p.setup,{flag:"wx"});
 run("CARGA","d1","execute","HML_DB",scope,"--yes","--file","h0.sql");
 verify(read,p.ready);
 assertTarget();
 run("BACKUP","d1","export","HML_DB",scope,"--output","backup.sql");
 const backup=readFileSync(join(dir,"backup.sql"));
 check(backup.includes("hml_extension_guard")&&backup.includes("h0-leitor")&&backup.includes("0023_extensao_documental.sql"),"BACKUP_INCOMPLETO");
 data.backupSha256=hash(backup);
 if(!local){
  const after=list();
  fresh(before,after,created);
  Object.assign(data,{totalDepois:after.total,anterioresPreservados:true});
  copyFileSync(join(dir,"backup.sql"),join(proof,"backup.sql"));
  write(join(proof,"resultado.json"),data);
 }
 emit({etapa:local?"ENSAIO_WRANGLER_PASS":"H0_D1_VERIFICADO",...data});
}
function main(args){
 check(args.length<=1,"ARGUMENTOS_INVALIDOS");
 const mode=args[0]||"ensaio";
 const p=plan();
 if(mode==="ensaio")return output({etapa:"ENSAIO_SQLITE_PASS",...p.summary});
 const local=mode==="ensaio-wrangler";
 check(["inventario","provisionar","ensaio-wrangler"].includes(mode),"MODO_INVALIDO");
 check(local||!process.env.GITHUB_ACTIONS,"REMOTO_DESATIVADO_NO_CI");
 const dir=mkdtempSync(join(tmpdir(),"licita-h0-d1-"));
 try{setup({dir,run:cli(dir,local),mode,p,explicit:process.env.CLOUDFLARE_ACCOUNT_ID});}
 finally{rmSync(dir,{recursive:true,force:true});}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{main(process.argv.slice(2));}
 catch(e){
  output({etapa:"H0_INTERROMPIDO",motivo:/^[A-Z][A-Z0-9_]+$/.test(e.message)?e.message:"FALHA_LOCAL",
   instrucao:"Não repetir a criação. Conferir o inventário antes de retomar."});
  process.exitCode=1;
 }
}
