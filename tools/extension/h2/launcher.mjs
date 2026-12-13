import {readFileSync,writeFileSync,mkdtempSync,rmSync,lstatSync,mkdirSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,dirname} from "node:path";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
import {gunzipSync} from "node:zlib";
import {execFileSync,spawnSync} from "node:child_process";

const folder=process.cwd(),tmp=mkdtempSync(join(tmpdir(),"licita-h2-"));
const sha=b=>createHash("sha256").update(b).digest("hex");
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
let reason="INICIO";
try{
 const [major,minor]=process.versions.node.split(".").map(Number);
 check(major>22||major===22&&minor>=16,"USE_NODE_22_16_OU_24");
 const [mode="local",...extra]=process.argv.slice(2);
 const success={ampliar:"H2_PNCP_LIVRE",ativar:"H2_PRONTA_BRAVE",retomar:"H2_PRONTA_BRAVE",verificar:"H2_VERIFICACAO_OK",resultado:"H2_CICLO_ENCERRADO"};
 check(!extra.length&&(mode==="local"||Object.hasOwn(success,mode)),"MODO_INVALIDO");
 const data=readFileSync(join(dirname(fileURLToPath(import.meta.url)),"h2.gz"));
 check(sha(data)==="__SHA__","PACOTE_DIVERGENTE");
 const {files,extension}=JSON.parse(gunzipSync(data));
 const ext=join(folder,"extensao");
 reason="PASTA_H1";
 check(lstatSync(ext).isDirectory()&&readdirSync(ext).length===Object.keys(extension).length,"EXTENSAO_DIVERGENTE");
 for(const [name,digest] of Object.entries(extension)){
  const f=join(ext,name),b=readFileSync(f);
  check(lstatSync(f).isFile()&&sha(b)===digest,"EXTENSAO_DIVERGENTE");
  files["extensao/"+name]=b;
 }
 for(const [name,b] of Object.entries(files)){
  check(/^[a-zA-Z0-9_.\/-]+$/.test(name)&&!name.startsWith("/")&&!name.includes(".."),"CAMINHO");
  const f=join(tmp,name);
  mkdirSync(dirname(f),{recursive:true});
  writeFileSync(f,b,{flag:"wx"});
 }
 const env={...process.env,H1_CLIENT_DIR:join(tmp,"extensao"),LICITA_RECEIPTS:folder};
 reason="TESTES_LOCAIS";
 execFileSync(process.execPath,["--test","tools/extension/h1/h1.test.mjs","tools/extension/h1/flow.test.mjs",
  "tools/extension/h2/h2.test.mjs"],{cwd:tmp,env,stdio:"inherit"});
 if(mode!=="local"){
  reason="NPM_OU_WRANGLER";
  const args=["exec","--yes","--package=wrangler@4.135.0","--","node","tools/extension/h2/run.mjs",mode];
  const win=process.platform==="win32";
  // The receipt directory never appears in a shell command.
  const child=spawnSync(win?process.env.ComSpec:"npm",win?["/d","/c","npm.cmd",...args]:args,
   {cwd:tmp,env,stdio:"inherit"});
  if(child.status!==0)process.exitCode=1;
  else check(readFileSync(join(tmp,"concluido.txt"),"utf8")===mode,"SEM_CONFIRMACAO");
 }
}catch(e){
 console.error(JSON.stringify({etapa:"H2_INTERROMPIDA",motivo:/^[A-Z0-9_]+$/.test(e.message)?e.message:reason}));
 process.exitCode=1;
}finally{rmSync(tmp,{recursive:true,force:true});}
