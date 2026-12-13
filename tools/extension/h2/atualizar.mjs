// Offline H2 repair. Run from the existing LICITA_H1_DEPLOY folder.
import {createHash,randomUUID} from "node:crypto";
import {readFileSync,writeFileSync,renameSync,lstatSync,readdirSync,existsSync,unlinkSync} from "node:fs";
import {join,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {gunzipSync} from "node:zlib";
import {execFileSync} from "node:child_process";
const kit=dirname(fileURLToPath(import.meta.url)),folder=process.cwd(),ext=join(folder,"extensao");
const name="compras-content.js",live=join(ext,name),backup=join(folder,"H2-compras-original.bak");
const legacy="dfe8fd31b32f1ca0309b02cc9eab5fbf2e769227da3ccb10a14dc7efca94f822";
const sha=b=>createHash("sha256").update(b).digest("hex");
function check(ok,msg){if(!ok)throw Error(msg);}
function read(path){
 check(lstatSync(path).isFile(),"ARQUIVO_INVALIDO");
 return readFileSync(path);
}
function replace(bytes,expected){
 const tmp=join(folder,"H2-"+randomUUID()+".tmp");
 writeFileSync(tmp,bytes,{flag:"wx",mode:0o600});
 try{
  check(sha(read(live))===expected,"ARQUIVO_MUDOU");
  renameSync(tmp,live);
 }finally{if(existsSync(tmp))unlinkSync(tmp);}
}
try{
 const [mode,...extra]=process.argv.slice(2);
 check(!extra.length&&["corrigir","restaurar"].includes(mode),"MODO_INVALIDO");
 const data=read(join(kit,"h2.gz"));
 check(sha(data)==="__SHA__"&&sha(read(join(kit,"Resultado.mjs")))==="__RESULT__","PACOTE_DIVERGENTE");
 const {extension}=JSON.parse(gunzipSync(data));
 const incoming=read(join(kit,name)),fresh=sha(incoming);
 check(fresh===extension[name]&&fresh!==legacy,"CORRECAO_DIVERGENTE");
 check(lstatSync(ext).isDirectory()&&readdirSync(ext).length===16&&Object.keys(extension).length===16,"PASTA_H1");
 for(const [n,d] of Object.entries(extension)){
  if(n!==name)check(sha(read(join(ext,n)))===d,"EXTENSAO_DIVERGENTE");
 }
 const original=read(live),before=sha(original);
 check(before===legacy||before===fresh,"COMPRAS_DIVERGENTE");
 if(existsSync(backup))check(sha(read(backup))===legacy,"BACKUP_DIVERGENTE");
 if(mode==="restaurar"){
  check(existsSync(backup),"SEM_BACKUP");
  if(before===fresh)replace(read(backup),fresh);
  console.log("H2_ORIGINAL_RESTAURADO");
 }else{
  if(before===legacy){
   if(!existsSync(backup))writeFileSync(backup,original,{flag:"wx",mode:0o600});
   check(sha(read(backup))===legacy,"BACKUP_DIVERGENTE");
   replace(incoming,legacy);
  }
  try{
   execFileSync(process.execPath,[join(kit,"Resultado.mjs"),"local"],{stdio:"inherit"});
   check(sha(read(live))===fresh,"ARQUIVO_MUDOU");
  }catch{
   if(before===legacy)replace(original,fresh);
   throw Error("FALHA_TESTES_LOCAIS");
  }
  console.log("H2_COMPRAS_OK | Recarregue Lunaris Licita em brave://extensions/ e atualize a pagina do Compras.");
 }
}catch(e){
 console.error("H2_CORRECAO_INTERROMPIDA",/^[A-Z0-9_]+$/.test(e.message)?e.message:"CONFIRA_PASTA_E_ARQUIVOS");
 process.exitCode=1;
}
