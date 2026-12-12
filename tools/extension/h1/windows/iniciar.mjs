// Build with package.py. Do not add a Cloudflare session or secret to this file.
import {execFileSync,spawn} from "node:child_process";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,rmSync,readdirSync,lstatSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {gunzipSync} from "node:zlib";
import {createInterface} from "node:readline";

const mode=process.argv[2]||"local";
const modes={local:"local",verificar:"conferir-access",continuar:"retomar-access",resultado:"resultado","apos-vinculo":"apos-vinculo"};
const sha=b=>createHash("sha256").update(b).digest("hex");
const folder=dirname(fileURLToPath(import.meta.url));
const tmp=mkdtempSync(join(tmpdir(),"licita-h1-"));
const read=name=>readFileSync(join(folder,name));
const env={...process.env,H1_CLIENT_DIR:join(tmp,"extensao")};
const allowed=new Set(["etapa","fase","motivo","versao","sha256","componente","edge","auth","empresa","estado","emitidas","autorizacoes","revogadas","emPrazo","eventos","possivelAlteracao","migracoes","tabelas","tentativa","esperaSegundos"]);
async function remote(){
 const args=["exec","--yes","--package=wrangler@4.135.0","--","node","tools/extension/h1/run.mjs",modes[mode],"perfil.json"];
 const win=process.platform==="win32";
 const child=spawn(win?process.env.ComSpec:"npm",win?["/d","/c","npm.cmd",...args]:args,
  {cwd:tmp,env,stdio:["ignore","pipe","inherit"]});
 const done=new Promise(resolve=>{
  child.once("error",()=>resolve(-1));child.once("close",resolve);
 });
 const events=[];
 for await(const line of createInterface({input:child.stdout,crlfDelay:Infinity})){
  let record;
  try{record=JSON.parse(line);}catch{continue;}
  if(!/^H1_[A-Z0-9_]+$/.test(record?.etapa))continue;
  const clean=Object.fromEntries(Object.entries(record).filter(([k,v])=>allowed.has(k)&&
   (typeof v==="boolean"||Number.isSafeInteger(v)||typeof v==="string"&&/^[a-zA-Z0-9_-]{1,80}$/.test(v))));
  events.push(clean);
  console.log(JSON.stringify(clean));
 }
 const code=await done;
 const last=events.at(-1);
 const success={verificar:"H1_ACCESS_VERIFICADO",continuar:"H1_AGUARDA_LOGIN_CHROME",
  "apos-vinculo":"H1_AGUARDA_LOGIN_CHROME",resultado:"H1_RESULTADO"};
 if(events.length){
  const dest=join(folder,"H1-"+mode+"-"+Date.now()+".json");
  try{writeFileSync(dest,JSON.stringify(events,null,2),{flag:"wx"});}
  catch{console.log("Não foi possível gravar o resumo. Preserve as linhas H1_ do terminal.");}
 }
 if(code!==0||last?.etapa!==success[mode])throw Error("PAROU");
 if(mode==="resultado")writeFileSync(join(folder,"ultimo-resultado.json"),JSON.stringify(last));
}
try{
 const [major,minor]=process.versions.node.split(".").map(Number);
 if(major<22||major===22&&minor<16)throw Error("NODE");
 if(!Object.hasOwn(modes,mode)||process.argv.length>3)throw Error("MODO");
 const data=read("h1.gz");
 if(sha(data)!=="__DIGEST__")throw Error("PACOTE");
 const {files,extension}=JSON.parse(gunzipSync(data).toString());
 const ext=join(folder,"extensao");
 if(lstatSync(ext).isSymbolicLink()||readdirSync(ext).length!==Object.keys(extension).length)throw Error("EXTENSAO");
 for(const [name,digest] of Object.entries(extension)){
  const source=join(ext,name);
  if(!lstatSync(source).isFile())throw Error("EXTENSAO");
  const b=readFileSync(source);
  if(sha(b)!==digest)throw Error("EXTENSAO");
  files["extensao/"+name]=b;
 }
 for(const [name,source] of Object.entries(files)){
  if(!/^[a-zA-Z0-9_.\/-]+$/.test(name)||name.startsWith("/")||name.includes(".."))throw Error("PACOTE");
  const dest=join(tmp,name);
  mkdirSync(dirname(dest),{recursive:true});
  writeFileSync(dest,source,{flag:"wx"});
 }
 console.log("Lunaris Licita H1 | "+mode);
 execFileSync(process.execPath,["--test","tools/extension/h1/h1.test.mjs","tools/extension/h1/flow.test.mjs"],{cwd:tmp,env,stdio:"inherit"});
 if(mode!=="local"){
  const p=JSON.parse(read("h1-local.json"));
  if(sha(JSON.stringify(p))!=="df979fd368940caae198a3eb3bd040af5e669cb814016df3d10061e83af9a56e")throw Error("PERFIL");
  writeFileSync(join(tmp,"perfil.json"),JSON.stringify(p),{mode:0o600});
  await remote();
 }
}catch(e){
 console.error(({MODO:"Modo inválido.",NODE:"Use Node 22.16+ ou 24 LTS.",PACOTE:"Pacote divergente.",EXTENSAO:"Extensão diferente da revisada.",PERFIL:"Perfil de H1 divergente."})[e.message]||"Interrompido. Confira o resultado antes de repetir.");
 process.exitCode=1;
}finally{rmSync(tmp,{recursive:true,force:true});}
