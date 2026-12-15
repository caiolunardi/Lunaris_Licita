import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,rmSync,cpSync,mkdirSync,readdirSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve,dirname} from "node:path";
import {pathToFileURL} from "node:url";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {createProvenance} from "../../deploy/build-provenance.mjs";
import {required,baseline} from "./c1a-gate.mjs";
import {reference,pins} from "./rehearsal.mjs";
import {seal} from "../../../web/ui/worker/f8-drive-service.mjs";
import {randomSecret} from "../../../web/src/extension/crypto.mjs";
const policy=JSON.parse(readFileSync("tools/deploy/prod-deploy-policy.json","utf8"));
const active="61c98a91-0000-4000-8000-000000000001",next="bbbbbbbb-0000-4000-8000-000000000002";
const emails=["a@invalid.test","b@invalid.test"];
async function fixture(t){
 const db=reference(23);t.after(()=>db.close());
 // Same role and Drive constraints as the live pilot, with synthetic identifiers.
 db.exec("INSERT INTO empresas(id,nome) VALUES('a','A'),('b','B')");
 db.exec("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('ua','https://issuer.invalid','a','a@invalid.test'),('ub','https://issuer.invalid','b','b@invalid.test')");
 db.exec("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES('ua','a','ADMIN'),('ub','b','ADMIN')");
 const env={GOOGLE_DRIVE_CLIENT_ID:"synthetic",GOOGLE_DRIVE_CLIENT_SECRET:"synthetic",DRIVE_TOKEN_ENCRYPTION_KEY:randomSecret()};
 for(const [e,u] of [["a","ua"],["b","ub"]]){
  const {ciphertext,iv}=await seal(env,"refresh"+e,"drive-refresh:"+e);
  db.prepare("INSERT INTO f8_drive_conexoes(empresa_id,refresh_ciphertext,refresh_iv,drive_user_permission_id,pasta_id,pasta_nome,configurado_por) VALUES(?,?,?,?,?,?,?)").run(e,ciphertext,iv,"perm-"+e,"root-"+e,"Pasta "+e,u);
 }
 db.exec("UPDATE d1_migrations SET applied_at='fixo'");
 const pin=pins(db,emails);
 const names={...policy.bindingsObrigatorios,...policy.emailNotificacoes.bindingsIntroduzidos,...Object.fromEntries(Object.keys(policy.flagsDeDeploy).map(n=>[n,"plain_text"])),LICITA_PILOT_ENABLED:"plain_text",LICITA_PILOT_CLIENTS:"plain_text",LICITA_PILOT_PINS:"plain_text",LICITA_PILOT_PANEL:"plain_text"};
 const vals={...policy.valoresPublicosEsperados,...policy.flagsDeDeploy,...policy.emailNotificacoes.valores,LICITA_PILOT_ENABLED:"pncp_v1",LICITA_PILOT_CLIENTS:"ogomjlkpncpcecpkpgmkobgaikkflgjp",LICITA_PILOT_PINS:pin,LICITA_PILOT_PANEL:"prospect_v1"};
 const prior={resources:{script_runtime:{limits:{cpu_ms:policy.cpuMs}},bindings:Object.entries(names).map(([name,type])=>({name,type,text:vals[name],...(type==="d1"?{id:policy.d1.uuid}:{})}))}};
 const deps=[{versions:[{version_id:active,percentage:100}]}],calls=[],dir=mkdtempSync(join(tmpdir(),"c1a-production-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 function dump(){
  const ddl=db.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*' ORDER BY rowid").all().map(x=>x.sql+";").join("\n");
  const rows=["d1_migrations","empresas","usuarios","usuarios_empresas","f8_drive_conexoes"].flatMap(table=>db.prepare("SELECT * FROM "+table).all().map(row=>"INSERT INTO "+table+"("+Object.keys(row).join(",")+") VALUES("+Object.values(row).map(v=>v===null?"NULL":typeof v==="number"?String(v):"'"+String(v).replaceAll("'","''")+"'").join(",")+");"));
  return ddl+"\n"+rows.join("\n");
 }
 return {prior,deps,dump:dump(),dir};
}

const sha=b=>createHash("sha256").update(b).digest("hex");
const HEAD="a".repeat(40),confirmation="PUBLICAR lunaris-licita "+HEAD;
const official="tools/deploy/prod-deploy.mjs",activator="tools/extension/pilot/activate.mjs";
// Adapted from independent auditor's R1 sandbox. All state and source copies are temporary.
// Only the hardcoded tester fingerprint in the COPY is replaced by a synthetic fingerprint.
// Real CLI entrypoints execute as child processes; external commands are intercepted by preload.
function prepareRepo(dir){
 const root=join(dir,"repo");mkdirSync(root);
 for(const p of ["tools/deploy","tools/extension/h0","tools/extension/pilot","web/hml","web/src","web/ui/worker","web/ui/public/privacidade","migrations","wrangler.jsonc","tools/extension/r164d4b-hml-boundary.mjs"]){
  mkdirSync(dirname(join(root,p)),{recursive:true});cpSync(resolve(p),join(root,p),{recursive:true});
 }
 const file=join(root,"tools/extension/pilot/c1a-production.mjs"),original=readFileSync(file,"utf8"),needle="dbcb11fc15a9fb22349539802b7238f95c46401fd716f833bcb28f65377661c2";
 assert.equal(original.split(needle).length,2);
 writeFileSync(file,original.replace(needle,sha(emails.join("\n"))));
 mkdirSync(join(root,".git"));
 for(const p of ["node_modules/wrangler/bin","web/ui/node_modules/wrangler/bin","web/ui/dist/client"])mkdirSync(join(root,p),{recursive:true});
 for(const p of ["node_modules","web/ui/node_modules"])writeFileSync(join(root,p,"wrangler/bin/wrangler.js"),'throw Error("real execution forbidden in sandbox");');
 writeFileSync(join(root,"web/ui/dist/client/index.html"),"<!doctype html>synthetic");
 writeFileSync(join(root,"web/ui/dist/build-provenance.json"),JSON.stringify(createProvenance({repo:root,commit:HEAD,dirty:false,environment:{},tools:{}})));
 return root;
}
function evidence(dir,scenario){
 const p={format:"LICITA-C1A-PNCP-1",commit:HEAD,intervalMs:3000,maxAttempts:1,complete:true,records:Array.from({length:30},(_,i)=>({id:i<3?"00394452000103-1-026170/2026":String(10000000000000+Math.floor(i/3))+"-1-000001/2026",n:i%3+1,result:"PDF",status:200,mime:"application/octet-stream",magic:"%PDF-",eof:true,lengthOk:true,size:100,sha256:i<3?required[i]:sha(String(i))})),fixture:"SYNTHETIC"};
 const pb=Buffer.from(JSON.stringify(p)),report=Buffer.from("SYNTHETIC TEST ONLY"),rv={format:"LICITA-C1A-REVIEW-1",commit:HEAD,probeSha256:sha(pb),verdict:scenario==="parecer"?"REQUER_CORRECAO":"APTO",blockers:scenario==="parecer"?1:0,ciConclusion:"success",ciRunId:"123",reportSha256:sha(report)},rb=Buffer.from(JSON.stringify(rv)),approval={format:"LICITA-C1A-APPROVAL-1",commit:HEAD,probeSha256:sha(pb),reviewSha256:sha(rb),confirmation};
 if(scenario==="autorizacao")approval.commit="b".repeat(40);
 const files={PROBE:pb,REVIEW:rb,APPROVAL:Buffer.from(JSON.stringify(approval)),REPORT:scenario==="relatorio"?Buffer.from("changed"):report};
 return Object.fromEntries(Object.entries(files).map(([k,v])=>{const path=join(dir,k);writeFileSync(path,v);return ["LICITA_C1A_"+k,path];}));
}
function run(root,f,scenario,entry="official",reuse=null){
 const dir=reuse||mkdtempSync(join(f.dir,"case-")),out=join(dir,"saida"),home=join(dir,"home");mkdirSync(home,{recursive:true});mkdirSync(out,{recursive:true});
 const marker=join(root,".git/licita-c1a-publicacao-iniciada");
 if(!reuse){
  rmSync(marker,{force:true});
  writeFileSync(join(dir,"state.json"),JSON.stringify({current:active,next,bindings:f.prior.resources.bindings,exports:0,deploys:0,commands:[],ghLeak:false}));
  writeFileSync(join(dir,"dump.sql"),f.dump);
 }
 const env={...Object.fromEntries(["PATH","Path","SystemRoot","SYSTEMROOT","WINDIR","TEMP","TMP"].filter(k=>process.env[k]).map(k=>[k,process.env[k]])),HOME:home,USERPROFILE:home,LOCALAPPDATA:home,NODE_OPTIONS:'--import "'+pathToFileURL(resolve("tools/extension/pilot/test-support/c1a-cli-preload.mjs")).href+'"',C1A_TEST_ROOT:root,C1A_TEST_STATE:dir,C1A_TEST_SCENARIO:scenario,C1A_TEST_HEAD:HEAD,C1A_TEST_BASELINE:baseline,LICITA_TESTERS:JSON.stringify(scenario==="testadores"?["x@invalid.test","y@invalid.test"]:emails),LICITA_C1A_CONFIRM:scenario==="confirmacao"?"PUBLICAR lunaris-licita "+HEAD.slice(0,7):confirmation,GH_TOKEN:"SYNTHETIC",GITHUB_TOKEN:"SYNTHETIC",...evidence(dir,scenario)};
 const profile=scenario==="generico"?[]:["--perfil",scenario==="perfil"?"corrigir-drive":"corrigir-c1a"];
 const args=entry==="activate"?[join(root,activator),scenario==="historico"?"corrigir-drive":"corrigir-c1a",HEAD]:entry==="release"?[join(root,"tools/extension/pilot/release.mjs"),"corrigir-drive",HEAD]:[join(root,official),"--modo",scenario==="dry"?"dry-run":"deploy",...profile,"--repo",root,"--config",join(root,"wrangler.jsonc"),"--worker","lunaris-licita","--commit",scenario==="generico"?HEAD.slice(0,7):HEAD,"--saida",out,"--confirmar",scenario==="generico"?"PUBLICAR lunaris-licita "+HEAD.slice(0,7):env.LICITA_C1A_CONFIRM];
 const result=spawnSync(process.execPath,args,{cwd:root,env,encoding:"utf8",timeout:20000});
 assert.ifError(result.error);assert.notEqual(result.status,13,"unsettled top-level await");assert.equal(result.signal,null);
 const dirs=entry==="official"?[out]:readdirSync(home).filter(x=>x.startsWith("Licita-C1A-Deploy-")).map(x=>join(home,x));
 const reports=dirs.flatMap(d=>readdirSync(d).filter(x=>/^prod-deploy-.*\.json$/.test(x)).map(x=>JSON.parse(readFileSync(join(d,x),"utf8"))));
 const r=reports.at(-1),state=JSON.parse(readFileSync(join(dir,"state.json"),"utf8"));
 const messages=result.stdout.split(/\r?\n/).filter(x=>x.startsWith("{")).map(x=>JSON.parse(x));
 return {r,state,result,messages,dir,marker:existsSync(marker)};
}
test("C1A-R2: CLI oficial e ativador positivos, completos, e 25 cenários adversariais isolados",{timeout:180000},async t=>{
 const f=await fixture(t),root=prepareRepo(f.dir);
 for(const entry of ["official","activate"]){
  const x=run(root,f,"positivo",entry);
  assert.equal(x.result.status,0,x.result.stderr+" "+JSON.stringify(x.r?.erro));assert.equal(x.r?.resultado,"DEPLOY_APROVADO");
  assert.equal(x.state.deploys,1);assert.equal(x.state.exports,2);assert.equal(x.state.ghLeak,false);assert.equal(x.r.possivelAlteracao,true);assert.equal(x.marker,true);
  assert.equal(x.r.versaoNova,next);assert.equal(x.r.versaoAnterior,active);
  for(const id of ["G1_raiz_repositorio","G5c_proveniencia_build","C1A_evidencias_CI","C1A_backup_M023_pins","G11_dry_run","C1A_reconferencia","C1A_pos_piloto","G12_pos_deploy"])assert.ok(x.r.checks.some(c=>c.id===id),id);
  assert.ok(x.r.checks.find(c=>c.id==="G12_pos_deploy").rollback.includes(active));
  if(entry==="activate")assert.equal(x.messages.at(-1).etapa,"PILOTO_PUBLICADO");
  const repeated=run(root,f,"repeticao","official",x.dir);
  assert.equal(repeated.result.status,1);assert.equal(repeated.r.erro.codigo,"C1A_PUBLICACAO_JA_INICIADA");assert.equal(repeated.state.deploys,1);assert.equal(repeated.r.possivelAlteracao,false);
 }
 const cases=[
  ["remota","C1A_MAIN_REMOTA"],["branch","C1A_MAIN_SHA"],["ci_sha","C1A_CI_OFICIAL"],["ci_falha","C1A_CI_OFICIAL"],["parecer","C1A_REVISAO"],["relatorio","C1A_RELATORIO"],["confirmacao","C1A_AUTORIZACAO"],["testadores","C1A_TESTADORES"],["versao","C1A_VERSAO_ANTERIOR"],["trafego","DEPLOY_ATIVO_AMBIGUO"],["m022","C1A_MIGRACAO_AUSENTE_0022"],["m023","C1A_MIGRACAO_AUSENTE_0023"],["conteudo","CONTEUDO_DIVERGENTE"],["drift","C1A_VERSAO_ALTERADA"],["id","POS_DEPLOY_VERSAO_AMBIGUA",true],["pos","PILOTO_DIVERGENTE",true],["access","DOMINIO_SEM_ACCESS"],["privacidade","POLITICA_NAO_PUBLICA"],["bundle","BUNDLE_F11_NAO_ENCERRADA"],["generico","PILOTO_EXIGE_PERFIL_PROTEGIDO"],["perfil","PERFIL_INVALIDO"],["dry","C1A_MAIN_SHA"],["autorizacao","C1A_AUTORIZACAO"]
 ];
 for(const [scenario,code,after] of cases){
  const x=run(root,f,scenario);assert.equal(x.result.status,1,scenario+" "+x.result.stderr);assert.equal(x.r?.erro?.codigo,code,scenario+" "+JSON.stringify(x.r?.erro));assert.equal(x.r.possivelAlteracao,!!after,scenario);assert.equal(x.state.deploys,after?1:0,scenario);assert.equal(x.state.ghLeak,false);
 }
 for(const [scenario,entry,possible] of [["historico","activate",false],["historico","release",false],["parecer","activate",false],["id","activate",true]]){
  const x=run(root,f,scenario,entry);assert.equal(x.result.status,1);assert.equal(x.messages.at(-1).possivelAlteracao,possible,scenario+" "+entry);assert.equal(x.state.deploys,possible?1:0);
 }
});
