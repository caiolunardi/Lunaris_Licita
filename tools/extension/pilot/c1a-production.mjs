// C1A-specific checks called exclusively inside the official runGuard; no deploy command here.
import {readFileSync,writeFileSync,mkdtempSync} from "node:fs";
import {join,relative,isAbsolute} from "node:path";
import {homedir} from "node:os";
import {checkout,readApproval,verifyOfficialCI,verifyMainCI,generalVersion,sha} from "./c1a-gate.mjs";
import {verifyGitIntegrity} from "../../deploy/git-integrity.mjs";
import {check} from "../h0/plan.mjs";
import {validatePrior,checkAccess,checkPolicy} from "./preflight.mjs";
import {restore,validate,verifyRemote,verifyContents,pins} from "./rehearsal.mjs";
// Impressão da lista de testadores do piloto (dois e-mails, ordem original). Literal único: o sandbox
// dos testes troca só esta linha por uma impressão sintética.
const TESTERS_SHA256="dbcb11fc15a9fb22349539802b7238f95c46401fd716f833bcb28f65377661c2";
export function prepareC1a({commit,git,env,api,repo}){
 checkout(commit,git,env,repo);
 const evidence=readApproval(env,commit);
 verifyOfficialCI(commit,evidence.ciRunId,api);
 const emails=JSON.parse(env.LICITA_TESTERS||"null");
 check(Array.isArray(emails)&&emails.length===2&&sha(emails.join("\n"))===TESTERS_SHA256,"C1A_TESTADORES");
 return {evidence,emails,recheck:()=>{checkout(commit,git,env,repo);check(JSON.stringify(readApproval(env,commit))===JSON.stringify(evidence),"C1A_EVIDENCIA_ALTERADA");}};
}
// Perfil atualizar-piloto: publicacao da main com o piloto ja ativo, inclusive mudancas da extensao
// e do servidor dela. Sem migration e sem mudar os parametros do piloto ou os destinos. Exige as
// duas CIs aprovadas na main no SHA exato e a versao ativa informada por inteiro pelo operador.
export function preparePilotUpdate({commit,git,env,repo,api}){
 const conferir=()=>{
  check(/^[a-f0-9]{40}$/.test(commit)&&typeof repo==="string"&&repo.length>0&&git("rev-parse","HEAD")===commit&&
   git("rev-parse","--abbrev-ref","HEAD")==="main"&&!git("status","--porcelain","--untracked-files=no"),"PILOTO_CHECKOUT");
  let integ;
  try{integ=verifyGitIntegrity({repo,git,commit});}catch(e){throw new Error("PILOTO_INTEGRIDADE_GIT_ILEGIVEL",{cause:e});}
  check(!integ,"PILOTO_"+(integ?.codigo||"INTEGRIDADE_GIT"));
  check(/^(?:https:\/\/github\.com\/|git@github\.com:)caiolunardi\/Lunaris_Licita(?:\.git)?$/i.test(git("remote","get-url","origin")),"PILOTO_REPOSITORIO");
  check(git("ls-remote","--exit-code","origin","refs/heads/main").split(/\s+/)[0]===commit,"PILOTO_MAIN_REMOTA");
  // Codigo que espera uma migration nova nao pode ir ao ar antes dela.
  const migrations=git("ls-files","--","migrations").split("\n").filter(f=>/^migrations\/\d{4}_[^/]+\.sql$/.test(f));
  check(migrations.length===23,"PILOTO_MIGRACAO_NOVA");
 };
 conferir();
 let emails=null;
 try{emails=JSON.parse(env.LICITA_TESTERS||"null");}catch{emails=null;}
 check(Array.isArray(emails)&&emails.length===2&&sha(emails.join("\n"))===TESTERS_SHA256,"PILOTO_TESTADORES");
 return {emails,ci:verifyMainCI(commit,api),recheck:conferir};
}
export async function preparePilot({wr,policy,prior,active,deployments,ctx,send,repo,env,mode="corrigir-c1a",expectedActive=null}){
 const c1a=mode==="corrigir-c1a",P=c1a?"C1A_":"PILOTO_";
 check(c1a||mode==="atualizar-piloto","PILOTO_MODO");
 const versions=deployments.flatMap(d=>d.versions||[]).map(v=>v.version_id);
 if(c1a){
  const matching=versions.filter(v=>v?.startsWith("61c98a91"));
  check(active.startsWith("61c98a91")&&new Set(matching).size===1&&matching[0]===active,"C1A_VERSAO_ANTERIOR");
 }else{
  const last=deployments.at(-1)?.versions||[];
  check(typeof expectedActive==="string"&&active===expectedActive&&last.length===1&&last[0].version_id===active&&last[0].percentage===100,"PILOTO_VERSAO_ANTERIOR");
 }
 generalVersion(prior,policy);
 await checkAccess(policy.dominio,send);
 await checkPolicy(policy.dominio,send);
 const base=env.LOCALAPPDATA||homedir();
 const rel=relative(repo,base);check(rel===".."||rel.startsWith(".."+(process.platform==="win32"?"\\":"/"))||isAbsolute(rel),P+"BACKUP_FORA_REPO");
 const dir=mkdtempSync(join(base,c1a?"Licita-C1A-Backup-":"Licita-Piloto-Backup-"));
 const query=sql=>{const r=JSON.parse(wr("d1","execute",policy.d1.nome,"--remote","--json","--command",sql));check(r.length===1&&r[0].success&&Array.isArray(r[0].results),P+"LEITURA");return r[0].results;};
 function exportDb(name){
  const path=join(dir,name+".sql");wr("d1","export",policy.d1.nome,"--remote","--output",path);
  const bytes=readFileSync(path),digest=sha(bytes);writeFileSync(join(dir,name+".sha256"),digest+"  "+name+".sql\n");
  const db=restore(bytes.toString("utf8"));
  try{const expected=db.prepare("SELECT name FROM d1_migrations ORDER BY id").all();
   for(let i=1;i<=23;i++){const n=String(i).padStart(4,"0");check(expected.some(x=>x.name.startsWith(n+"_")),P+"MIGRACAO_AUSENTE_"+n);}
   check(expected.length===23,P+"MIGRACOES_QUANTIDADE");
   check(expected.at(-1)?.name==="0023_extensao_documental.sql",P+"M023_AUSENTE");
   validate(db,23);verifyRemote(db,query);const fingerprint=pins(db,ctx.emails);return {path,digest,db,fingerprint};}catch(e){db.close();throw e;}
 }
 const before=exportDb("antes");
 try{validatePrior(mode,prior.resources.bindings,23,before.fingerprint);}finally{before.db.close();}
 writeFileSync(join(dir,"anterior.txt"),active);
 const verify=async()=>{
  ctx.recheck();
  await checkAccess(policy.dominio,send);
  const after=exportDb("apos");
  try{
   check(sha(readFileSync(before.path))===before.digest&&sha(readFileSync(after.path))===after.digest,P+"BACKUP_ALTERADO");
   const original=restore(readFileSync(before.path,"utf8"));
   try{check(verifyContents(original,after.db)===73,P+"TABELAS");check(after.fingerprint===before.fingerprint,P+"DESTINOS");}finally{original.close();}
  }finally{after.db.close();}
  const d=JSON.parse(wr("deployments","list","--name",policy.worker,"--json")).at(-1)?.versions;
  check(d?.length===1&&d[0].percentage===100&&d[0].version_id===active,P+"VERSAO_ALTERADA");
  const v=JSON.parse(wr("versions","view",active,"--name",policy.worker,"--json"));generalVersion(v,policy);validatePrior(mode,v.resources.bindings,23,before.fingerprint);
  ctx.recheck();
  return {backupSha256:before.digest,secondBackupSha256:after.digest,tables:73};
 };
 const post=async(v,id)=>{generalVersion(v,policy);validatePrior(mode,v.resources.bindings,23,before.fingerprint);await checkAccess(policy.dominio,send);await checkPolicy(policy.dominio,send);writeFileSync(join(dir,"publicada.txt"),id);};
 return {verify,post};
}
