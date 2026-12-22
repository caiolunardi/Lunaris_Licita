// Specific C1A gate. Operator attestations are not digital signatures.
import {readFileSync} from "node:fs";
import {isAbsolute} from "node:path";
import {createHash} from "node:crypto";
import {check} from "../h0/plan.mjs";
import {checkBindings,checkConfig} from "../../deploy/prod-validation.mjs";
import {verifyGitIntegrity} from "../../deploy/git-integrity.mjs";
export const sha=b=>createHash("sha256").update(b).digest("hex");
const hex=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
export const baseline="245f9a3041a283a2f439b6f99861d6d3e0dee500",branch="main";
export const required=["0c3e50f453edd399a720401bccfbe35055621ba447b9c4e31fa05c56f78fbdb6","afc53962bba57d1033de2213e3a47f5369818ec010ba8ec68a7c0997c0eb7c5d","939386fe28b5b38f573fd02101c1dfdbf8a9693e7805d952a9314c87cb87dce2"];
// C1A-R3 (C1AR2-04): `repo` obrigatório; além do status, índice sem skip-worktree/assume-unchanged
// e bytes do disco iguais à árvore do SHA (git-integrity.mjs), também na reconferência.
export function checkout(commit,git,env,repo){
 check(/^[a-f0-9]{40}$/.test(commit)&&typeof repo==="string"&&repo.length>0&&git("rev-parse","HEAD")===commit&&git("rev-parse","--abbrev-ref","HEAD")===branch&&git("merge-base",baseline,commit)===baseline&&!git("status","--porcelain","--untracked-files=no"),"C1A_CHECKOUT");
 let integ;
 try{integ=verifyGitIntegrity({repo,git,commit});}catch(e){throw new Error("C1A_INTEGRIDADE_GIT_ILEGIVEL",{cause:e});}
 check(!integ,"C1A_"+(integ?.codigo||"INTEGRIDADE_GIT"));
 check(/^(?:https:\/\/github\.com\/|git@github\.com:)caiolunardi\/Lunaris_Licita(?:\.git)?$/i.test(git("remote","get-url","origin")),"C1A_REPOSITORIO");
 check(git("ls-remote","--exit-code","origin","refs/heads/main").split(/\s+/)[0]===commit,"C1A_MAIN_REMOTA");
 check(env.LICITA_C1A_CONFIRM==="PUBLICAR lunaris-licita "+commit,"C1A_AUTORIZACAO");
}
export function probeGate(p,commit){
 check(p?.format==="LICITA-C1A-PNCP-1"&&p.commit===commit&&p.intervalMs===3000&&p.maxAttempts===1&&p.complete===true&&Array.isArray(p.records)&&p.records.length<=90,"C1A_SONDA");
 const keys=new Set(),hashes=new Set(),contracts=new Set();
 for(const x of p.records){
  check(/^\d{14}-1-\d{6}\/\d{4}$/.test(x.id)&&Number.isSafeInteger(x.n)&&x.n>0,"C1A_IDENTIDADE");
  const k=x.id+":"+x.n;check(!keys.has(k),"C1A_DUPLICADO");keys.add(k);
  check(["PDF","NON_PDF","UNAVAILABLE","TOO_LARGE"].includes(x.result)&&!x.integrityConflict,"C1A_INTEGRIDADE");
  if(x.result==="PDF"){
   check(x.status===200&&["application/pdf","application/octet-stream"].includes(x.mime)&&x.magic==="%PDF-"&&x.eof===true&&x.lengthOk===true&&Number.isSafeInteger(x.size)&&x.size>=5&&x.size<=8388608&&hex(x.sha256),"C1A_PDF_INCOMPATIVEL");
   hashes.add(x.sha256);contracts.add(x.id);
  }else if(x.result==="NON_PDF")check(x.magic!=="%PDF-","C1A_PDF_OCULTO");
 }
 check(hashes.size>=30&&contracts.size>=8,"C1A_AMOSTRA");
 for(let i=0;i<3;i++)check(p.records.some(x=>x.id==="00394452000103-1-026170/2026"&&x.n===i+1&&x.result==="PDF"&&x.sha256===required[i]),"C1A_DISPENSA_224");
 return {pdfs:hashes.size,contracts:contracts.size};
}
export function approval(commit,pb,rb,ab){
 const p=JSON.parse(pb),r=JSON.parse(rb),a=JSON.parse(ab),stats=probeGate(p,commit);
 check(r.format==="LICITA-C1A-REVIEW-1"&&r.commit===commit&&r.probeSha256===sha(pb)&&r.verdict==="APTO"&&r.blockers===0&&r.ciConclusion==="success"&&/^\d+$/.test(String(r.ciRunId))&&hex(r.reportSha256),"C1A_REVISAO");
 check(a.format==="LICITA-C1A-APPROVAL-1"&&a.commit===commit&&a.probeSha256===sha(pb)&&a.reviewSha256===sha(rb)&&a.confirmation==="PUBLICAR lunaris-licita "+commit,"C1A_AUTORIZACAO");
 return {...stats,ciRunId:String(r.ciRunId),probeSha256:sha(pb),reviewSha256:sha(rb)};
}
export const evidenceKeys=["LICITA_C1A_PROBE","LICITA_C1A_REVIEW","LICITA_C1A_APPROVAL","LICITA_C1A_CONFIRM","LICITA_C1A_REPORT"];
export function readApproval(env,commit){
 const paths=evidenceKeys.slice(0,3);
 check(paths.every(k=>typeof env[k]==="string"&&isAbsolute(env[k])),"C1A_EVIDENCIAS");
 const bytes=paths.map(k=>readFileSync(env[k]));
 check(typeof env.LICITA_C1A_REPORT==="string"&&isAbsolute(env.LICITA_C1A_REPORT)&&sha(readFileSync(env.LICITA_C1A_REPORT))===JSON.parse(bytes[1]).reportSha256,"C1A_RELATORIO");
 return approval(commit,...bytes);
}
export function generalConfig(cfg,policy,gate){
 check(!checkConfig(cfg,policy).length,"C1A_CONFIG_GERAL");
 const modes=[...gate.matchAll(/const F11_GATE_MODE="([A-Z0-9_]+)";/g)].map(m=>m[1]);
 check(modes.length===1&&modes[0]===policy.modoF11,"C1A_F11");
}
export function generalVersion(d,policy){
 check(d.resources?.script_runtime?.limits?.cpu_ms===policy.cpuMs,"C1A_CPU");
 check(!checkBindings(d.resources?.bindings||[],policy,{exigirFlagsDeDeploy:true}).length,"C1A_BINDINGS_GERAIS");
}
export function published(old,active,output){
 const ids=[...output.matchAll(/Current Version ID:\s*([0-9a-f-]{36})/g)].map(m=>m[1]);
 check(ids.length===1&&ids[0]===active&&active!==old,"C1A_VERSAO_PUBLICADA");
}

export function verifyOfficialCI(commit,id,api){
 const base="repos/caiolunardi/Lunaris_Licita/actions/runs/"+id;
 const run=api(base);
 check(String(run.id)===String(id)&&run.head_sha===commit&&run.status==="completed"&&run.conclusion==="success"&&run.event==="push"&&["fix/aud03-c1a-documentos","main"].includes(run.head_branch)&&run.path===".github/workflows/aud03-c1a.yml"&&run.repository?.full_name==="caiolunardi/Lunaris_Licita","C1A_CI_OFICIAL");
 const jobs=api(base+"/jobs?filter=latest&per_page=100");
 const j=jobs.jobs?.find(x=>x.name==="contract");
 check(jobs.total_count===1&&j?.conclusion==="success"&&j.status==="completed"&&j.head_sha===commit&&Array.isArray(j.steps)&&j.steps.filter(x=>x.name.startsWith("Post ")===false).every(x=>x.conclusion==="success")&&["Regressões com jornada obrigatória do painel e consentimento","Chromium MV3 real em laboratório isolado (contrato anterior)"].every(n=>j.steps.some(s=>s.name===n&&s.conclusion==="success")),"C1A_CI_JOBS");
}

// Perfil atualizar-piloto: as duas CIs da main no SHA exato que vai ao ar. Vale a execução mais
// recente de cada uma: uma aprovação antiga não encobre uma reprovação ou repetição posterior.
export const mainCI=Object.freeze([
 {file:"aud03-c1a.yml",job:"contract",steps:["Reconstruir e verificar pacote da extensão","Regressões com jornada obrigatória do painel e consentimento","Chromium MV3 real em laboratório isolado (contrato anterior)"]},
 {file:"f0-ui.yml",job:"frontend-f0",steps:["TypeScript, testes, build Cloudflare/Vite e budgets gzip","Navegação real Chromium 390/768/1280, rotas e API fechada","Verificar configuração isolada e ausência de bindings reais"]}
]);
export function verifyMainCI(commit,api){
 check(/^[a-f0-9]{40}$/.test(commit),"PILOTO_CI_SHA");
 const base="repos/caiolunardi/Lunaris_Licita/actions/";
 return mainCI.map(({file,job,steps})=>{
  const list=api(base+"workflows/"+file+"/runs?branch=main&head_sha="+commit+"&per_page=100")?.workflow_runs;
  check(Array.isArray(list),"PILOTO_CI_ILEGIVEL");
  const run=list.filter(r=>r.head_sha===commit&&r.head_branch==="main"&&["push","workflow_dispatch"].includes(r.event)&&
   r.path===".github/workflows/"+file&&r.repository?.full_name==="caiolunardi/Lunaris_Licita"&&r.head_repository?.full_name==="caiolunardi/Lunaris_Licita")
   .sort((a,b)=>b.run_number-a.run_number)[0];
  check(run,"PILOTO_CI_AUSENTE");
  check(run.status==="completed","PILOTO_CI_EM_ANDAMENTO");
  check(run.conclusion==="success","PILOTO_CI_REPROVADA");
  const jobs=api(base+"runs/"+run.id+"/jobs?filter=latest&per_page=100"),j=jobs?.jobs?.[0];
  check(jobs?.total_count===1&&jobs.jobs.length===1&&j.name===job&&j.head_sha===commit&&j.status==="completed"&&j.conclusion==="success"&&
   Array.isArray(j.steps)&&j.steps.every(s=>s.conclusion==="success")&&steps.every(n=>j.steps.some(s=>s.name===n)),"PILOTO_CI_JOBS");
  return {workflow:file,runId:String(run.id)};
 });
}
