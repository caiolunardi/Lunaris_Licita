import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {blobId} from "../../deploy/git-integrity.mjs";
import {approval,probeGate,checkout,published,sha,required,baseline,branch,generalConfig,generalVersion,verifyOfficialCI,verifyMainCI,mainCI} from "./c1a-gate.mjs";
import {validatePrior} from "./preflight.mjs";
const commit="a".repeat(40),confirmation="PUBLICAR lunaris-licita "+commit;
const sample=()=>({format:"LICITA-C1A-PNCP-1",commit,intervalMs:3000,maxAttempts:1,complete:true,records:Array.from({length:30},(_,i)=>({id:i<3?"00394452000103-1-026170/2026":String(10000000000000+Math.floor(i/3))+"-1-000001/2026",n:i%3+1,result:"PDF",status:200,mime:"application/octet-stream",magic:"%PDF-",eof:true,lengthOk:true,size:100,sha256:i<3?required[i]:sha(String(i))}))});
const encode=x=>Buffer.from(JSON.stringify(x));
test("C1A exige 30 PDFs distintos, diversidade, EOF e hashes do caso real",()=>{
 assert.equal(probeGate(sample(),commit).pdfs,30);
 for(const change of [p=>p.records.pop(),p=>p.records[8].eof=false,p=>p.records[8].sha256=p.records[7].sha256,p=>p.records[8].mime="text/html",p=>p.records[8].id=p.records[5].id,p=>p.records[0].sha256="f".repeat(64),p=>p.commit="b".repeat(40),p=>p.complete=false,p=>p.records[5].integrityConflict=true]){
  const p=sample();change(p);assert.throws(()=>probeGate(p,commit),/C1A_/);
 }
});
test("C1A vincula revisão e autorização à sonda e ao SHA",()=>{
 const pb=encode(sample()),r={format:"LICITA-C1A-REVIEW-1",commit,probeSha256:sha(pb),verdict:"APTO",blockers:0,ciConclusion:"success",ciRunId:"123",reportSha256:"f".repeat(64)},rb=encode(r),a={format:"LICITA-C1A-APPROVAL-1",commit,probeSha256:sha(pb),reviewSha256:sha(rb),confirmation};
 assert.equal(approval(commit,pb,rb,encode(a)).pdfs,30);
 assert.throws(()=>approval(commit,pb,encode({...r,blockers:1}),encode(a)),/C1A_REVISAO/);
 assert.throws(()=>approval(commit,pb,rb,encode({...a,commit:"b".repeat(40)})),/C1A_AUTORIZACAO/);
 assert.throws(()=>approval(commit,pb,rb,encode({})),/C1A_AUTORIZACAO/);
});
test("C1A recusa checkout divergente e exige versão efetivamente ativa",t=>{
 const repo=mkdtempSync(join(tmpdir(),"c1a-gate-"));t.after(()=>rmSync(repo,{recursive:true,force:true}));
 writeFileSync(join(repo,"a.txt"),"conteudo\n");
 const commands={"rev-parse HEAD":commit,"rev-parse --abbrev-ref HEAD":branch,["merge-base "+baseline+" "+commit]:baseline,"status --porcelain --untracked-files=no":"","remote get-url origin":"https://github.com/caiolunardi/Lunaris_Licita.git","ls-remote --exit-code origin refs/heads/main":commit+"\trefs/heads/main",
  "ls-files -v -z":"H a.txt\0",["ls-tree -r -z --full-tree "+commit]:"100644 blob "+blobId(Buffer.from("conteudo\n"))+"\ta.txt\0","-c core.fsmonitor=false -c core.untrackedCache=false ls-files --others --directory --no-empty-directory -z":"node_modules/\0web/ui/dist/\0"};
 const git=(...a)=>commands[a.join(" ")],env={LICITA_C1A_CONFIRM:confirmation};
 checkout(commit,git,env,repo);assert.throws(()=>checkout(commit,git,{},repo),/C1A_/);
 assert.throws(()=>checkout(commit,git,env),/C1A_CHECKOUT/);
 for(const k of Object.keys(commands)){const prev=commands[k];commands[k]="wrong";assert.throws(()=>checkout(commit,git,env,repo),/C1A_/);commands[k]=prev;}
 // Índice manipulado ou bytes divergentes da árvore, mesmo com `git status` limpo.
 for(const [flags,code] of [["S a.txt\0",/C1A_GIT_SKIP_WORKTREE/],["h a.txt\0",/C1A_GIT_ASSUME_UNCHANGED/]]){
  const prev=commands["ls-files -v -z"];commands["ls-files -v -z"]=flags;assert.throws(()=>checkout(commit,git,env,repo),code);commands["ls-files -v -z"]=prev;
 }
 writeFileSync(join(repo,"a.txt"),"alterado\n");assert.throws(()=>checkout(commit,git,env,repo),/C1A_GIT_ARQUIVO_DIVERGENTE/);
 writeFileSync(join(repo,"a.txt"),"conteudo\r\n");checkout(commit,git,env,repo);
 const active="12345678-1234-1234-1234-123456789012",old="87654321-1234-1234-1234-123456789012";
 published(old,active,"Current Version ID: "+active);
 assert.throws(()=>published(old,active,"Current Version ID: "+old),/C1A_/);
});
test("C1A preserva M023, pins, quatro flags, política geral e F11",()=>{
 const pins="a".repeat(64)+","+"b".repeat(64),prior=Object.entries({LICITA_PILOT_ENABLED:"pncp_v1",LICITA_PILOT_CLIENTS:"ogomjlkpncpcecpkpgmkobgaikkflgjp",LICITA_PILOT_PINS:pins,LICITA_PILOT_PANEL:"prospect_v1"}).map(([name,text])=>({name,text}));
 validatePrior("corrigir-c1a",prior,23,pins);
 assert.throws(()=>validatePrior("corrigir-c1a",prior,22,pins),/M023/);
 assert.throws(()=>validatePrior("corrigir-c1a",prior.slice(1),23,pins),/DIVERGENTE/);
 const policy=JSON.parse(readFileSync("tools/deploy/prod-deploy-policy.json")),cfg=JSON.parse(readFileSync("wrangler.jsonc")),gate=readFileSync(policy.arquivoTravaF11,"utf8");
 generalConfig(cfg,policy,gate);
 assert.throws(()=>generalConfig({...cfg,workers_dev:true},policy,gate),/C1A_/);
 assert.throws(()=>generalConfig(cfg,policy,'const F11_GATE_MODE="LAB";'),/C1A_/);
 const names={...policy.bindingsObrigatorios,...policy.emailNotificacoes.bindingsIntroduzidos,...Object.fromEntries(Object.keys(policy.flagsDeDeploy).map(n=>[n,"plain_text"]))};
 const values={...policy.valoresPublicosEsperados,...policy.flagsDeDeploy,...policy.emailNotificacoes.valores};
 const v={resources:{script_runtime:{limits:{cpu_ms:policy.cpuMs}},bindings:Object.entries(names).map(([name,type])=>({name,type,text:values[name],...(type==="d1"?{id:policy.d1.uuid}:{})}))}};
 generalVersion(v,policy);
 assert.throws(()=>generalVersion({resources:{...v.resources,bindings:v.resources.bindings.slice(1)}},policy),/C1A_/);
});

test("C1A-R1: CI oficial exige SHA, repo, workflow, job e jornada exatos",()=>{
 const run={id:123,head_sha:commit,status:"completed",conclusion:"success",event:"push",head_branch:"fix/aud03-c1a-documentos",path:".github/workflows/aud03-c1a.yml",repository:{full_name:"caiolunardi/Lunaris_Licita"}};
 const jobs={total_count:1,jobs:[{name:"contract",head_sha:commit,status:"completed",conclusion:"success",steps:["Regressões com jornada obrigatória do painel e consentimento","Chromium MV3 real em laboratório isolado (contrato anterior)"].map(name=>({name,conclusion:"success"}))}]};
 const api=p=>p.includes("/jobs?")?jobs:run;
 verifyOfficialCI(commit,"123",api);
 for(const patch of [{head_sha:"b".repeat(40)},{id:1},{conclusion:"failure"},{path:"other.yml"},{head_branch:"other"}])assert.throws(()=>verifyOfficialCI(commit,"123",p=>p.includes("/jobs?")?jobs:{...run,...patch}),/C1A_CI/);
 assert.throws(()=>verifyOfficialCI(commit,"123",p=>p.includes("/jobs?")?{...jobs,jobs:[]}:run),/C1A_CI/);
});

test("atualizar-piloto: exige as duas CIs da main no SHA exato, com a execução mais recente",()=>{
 const full={full_name:"caiolunardi/Lunaris_Licita"},asked=[];
 const run=(file,extra={})=>({id:file.length,run_number:5,head_sha:commit,head_branch:"main",event:"workflow_dispatch",path:".github/workflows/"+file,status:"completed",conclusion:"success",repository:full,head_repository:full,...extra});
 const job=({job:name,steps})=>({total_count:1,jobs:[{name,head_sha:commit,status:"completed",conclusion:"success",steps:steps.map(n=>({name:n,conclusion:"success"}))}]});
 const api=({runs=file=>[run(file)],jobs=job}={})=>path=>{asked.push(path);const w=mainCI.find(x=>path.includes("workflows/"+x.file+"/"));return w?{workflow_runs:runs(w.file)}:jobs(mainCI.find(x=>path.includes("runs/"+x.file.length+"/")));};
 assert.deepEqual(verifyMainCI(commit,api()).map(x=>x.workflow),["aud03-c1a.yml","f0-ui.yml"]);
 assert.ok(asked.every(p=>p.startsWith("repos/caiolunardi/Lunaris_Licita/actions/")));
 for(const extra of [{head_sha:"b".repeat(40)},{head_branch:"feat/outra"},{event:"pull_request"},{path:".github/workflows/outro.yml"},{head_repository:{full_name:"outra/copia"}}])
  assert.throws(()=>verifyMainCI(commit,api({runs:f=>[run(f,extra)]})),/PILOTO_CI_AUSENTE/);
 assert.throws(()=>verifyMainCI(commit,api({runs:f=>[run(f),run(f,{run_number:6,conclusion:"failure"})]})),/PILOTO_CI_REPROVADA/);
 assert.throws(()=>verifyMainCI(commit,api({runs:f=>[run(f),run(f,{run_number:6,status:"queued",conclusion:null})]})),/PILOTO_CI_EM_ANDAMENTO/);
 assert.equal(verifyMainCI(commit,api({runs:f=>[run(f,{conclusion:"failure"}),run(f,{run_number:6})]})).length,2);
 assert.throws(()=>verifyMainCI(commit,()=>({message:"Not Found"})),/PILOTO_CI_ILEGIVEL/);
 for(const bad of [w=>({...job(w),total_count:2}),w=>({...job(w),jobs:[{...job(w).jobs[0],steps:job(w).jobs[0].steps.slice(1)}]}),
  w=>({...job(w),jobs:[{...job(w).jobs[0],steps:[...job(w).jobs[0].steps,{name:"extra",conclusion:"skipped"}]}]})])
  assert.throws(()=>verifyMainCI(commit,api({jobs:bad})),/PILOTO_CI_JOBS/);
 // Renomear uma etapa no workflow sem atualizar a trava deve falhar aqui, não no dia da publicação.
 for(const {file,job:name,steps} of mainCI){
  const yml=readFileSync(".github/workflows/"+file,"utf8");
  assert.ok(yml.includes("\n  "+name+":\n"));for(const s of steps)assert.ok(yml.includes("- name: "+s+"\n"),s);
 }
});
