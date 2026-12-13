// Offline H2 repair. Run from the existing LICITA_H1_DEPLOY folder.
import {createHash,randomUUID} from "node:crypto";
import {mkdirSync,readFileSync,writeFileSync,renameSync,lstatSync,readdirSync,existsSync,unlinkSync} from "node:fs";
import {join,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {gunzipSync} from "node:zlib";
import {execFileSync} from "node:child_process";
const kit=dirname(fileURLToPath(import.meta.url)),folder=process.cwd(),ext=join(folder,"extensao");
// Pinned files from H2 with the Compras repair already applied.
const prior={
 "document-actions.mjs": "2bf37abc088f5cf01a3f6543ee593d8811ba420c1a4c5aeeed7faedc64d5f726",
 "documents.mjs": "09cbff83e0b9c495163f75cd598f7d4885498e6a832cfd20b0389b2069f90aed",
 "review.mjs": "ef1986fcb7931971933930928b91ff8cd172ffa56a0bad8cbb2ac37087309244",
 "session.mjs": "3a8bacb4de2950567f080d9751e88933d2b6bfbe33b2740545e65abe2c9f0984"
};
const backup=join(folder,"H2-pncp-original");
const sha=b=>createHash("sha256").update(b).digest("hex");
function check(ok,msg){if(!ok)throw Error(msg);}
function read(path){
 check(lstatSync(path).isFile(),"ARQUIVO_INVALIDO");
 return readFileSync(path);
}
function replace(live,bytes,expected){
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
 const changes=[];
 check(lstatSync(ext).isDirectory()&&readdirSync(ext).length===16&&Object.keys(extension).length===16,"PASTA_H1");
 if(existsSync(backup))check(lstatSync(backup).isDirectory(),"BACKUP_INVALIDO");
 for(const [n,d] of Object.entries(extension)){
  const live=join(ext,n),original=read(live),before=sha(original);
  if(!Object.hasOwn(prior,n)){
   check(before===d,"EXTENSAO_DIVERGENTE");
   continue;
  }
  const incoming=read(join(kit,n)),safe=join(backup,n);
  check(sha(incoming)===d&&[prior[n],d].includes(before),"CORRECAO_DIVERGENTE");
  if(existsSync(safe))check(sha(read(safe))===prior[n],"BACKUP_DIVERGENTE");
  else check(before===prior[n]&&mode==="corrigir","SEM_BACKUP");
  changes.push({live,original,before,incoming,safe,n});
 }
 check(changes.length===Object.keys(prior).length,"INVENTARIO_INVALIDO");
 if(mode==="corrigir"){
  if(!existsSync(backup))mkdirSync(backup,{mode:0o700});
  for(const {safe,original,n} of changes){
   if(!existsSync(safe))writeFileSync(safe,original,{flag:"wx",mode:0o600});
   check(sha(read(safe))===prior[n],"BACKUP_DIVERGENTE");
  }
 }
 const applied=[];
 try{
  for(const item of changes){
   const {live,before,safe,incoming,n}=item;
   const next=mode==="corrigir"?incoming:read(safe);
   check(sha(next)===(mode==="corrigir"?extension[n]:prior[n]),"ARQUIVO_MUDOU");
   if(before===sha(next))continue;
   replace(live,next,before);
   applied.push({...item,after:sha(next)});
  }
  if(mode==="corrigir")execFileSync(process.execPath,[join(kit,"Resultado.mjs"),"local"],{stdio:"inherit"});
 }catch(e){
  for(const {live,original,after} of applied.reverse())replace(live,original,after);
  throw e;
 }
 console.log(mode==="corrigir"?"H2_PNCP_OK | Recarregue Lunaris Licita em brave://extensions/ e feche as abas antigas.":"H2_ORIGINAL_RESTAURADO");
}catch(e){
 console.error("H2_CORRECAO_INTERROMPIDA",/^[A-Z0-9_]+$/.test(e.message)?e.message:"CONFIRA_PASTA_E_ARQUIVOS");
 process.exitCode=1;
}
