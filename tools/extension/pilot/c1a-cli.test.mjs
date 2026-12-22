import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,rmSync,cpSync,mkdirSync,readdirSync,existsSync,statSync,utimesSync,symlinkSync,appendFileSync,lstatSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve,dirname} from "node:path";
import {pathToFileURL} from "node:url";
import {spawnSync,execFileSync} from "node:child_process";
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
const official="tools/deploy/prod-deploy.mjs",activator="tools/extension/pilot/activate.mjs";
// C1A-R3: credenciais e variáveis perigosas SINTÉTICAS presentes no ambiente de quem chama; nenhuma pode
// chegar ao Wrangler (o preload registra qualquer variável fora da allowlist). NODE_OPTIONS também
// está presente (carrega o preload) e é verificada da mesma forma.
const SECRETS={GH_TOKEN:"SYNTHETIC",GITHUB_TOKEN:"SYNTHETIC",AWS_ACCESS_KEY_ID:"SYNTHETIC",AWS_SECRET_ACCESS_KEY:"SYNTHETIC",AWS_SESSION_TOKEN:"SYNTHETIC",
 NPM_TOKEN:"SYNTHETIC",NODE_AUTH_TOKEN:"SYNTHETIC",SSH_AUTH_SOCK:"/nonexistent/agent",OPENAI_API_KEY:"SYNTHETIC",DATABASE_URL:"postgres://synthetic@127.0.0.1:9/x",
 GIT_ASKPASS:"/nonexistent/askpass",CLOUDFLARE_API_TOKEN:"SYNTHETIC",CLOUDFLARE_API_BASE_URL:"http://127.0.0.1:9/client/v4",CLOUDFLARE_API_KEY:"SYNTHETIC",
 CLOUDFLARE_EMAIL:"synthetic@invalid.test",CF_API_TOKEN:"SYNTHETIC",WRANGLER_AUTH_DOMAIN:"127.0.0.1",WRANGLER_LOG_PATH:"/nonexistent/log",
 HTTPS_PROXY:"http://127.0.0.1:9",HTTP_PROXY:"http://127.0.0.1:9",SLACK_TOKEN:"SYNTHETIC",AZURE_CLIENT_SECRET:"SYNTHETIC",GOOGLE_APPLICATION_CREDENTIALS:"/nonexistent/g.json"};
// Git real e isolado: sem configuração global/sistema do usuário (autocrlf, hooks, credenciais).
const gitIso=dir=>({GIT_CONFIG_NOSYSTEM:"1",GIT_CONFIG_GLOBAL:join(dir,"gitconfig-vazio"),GIT_TERMINAL_PROMPT:"0"});
const SANDBOX_ID=["-c","user.name=C1A Sandbox","-c","user.email=c1a-sandbox@invalid.test"];
// Adapted from independent auditor's R1 sandbox. All state and source copies are temporary.
// Only the hardcoded tester fingerprint in the COPY is replaced by a synthetic fingerprint.
// Real CLI entrypoints execute as child processes; Cloudflare, gh, ls-remote and fetch are simulated
// by the preload; every other git command runs against a REAL git repository (C1A-R3).
function prepareRepo(dir){
 const root=join(dir,"repo");mkdirSync(root);writeFileSync(join(dir,"gitconfig-vazio"),"");
 const g=(...a)=>execFileSync("git",["-C",root,...a],{encoding:"utf8",env:{...process.env,...gitIso(dir)}}).trim();
 for(const p of ["tools/deploy","tools/extension/h0","tools/extension/pilot","web/hml","web/src","web/ui/worker","web/ui/public/privacidade","web/ui/package.json","web/ui/package-lock.json","migrations","wrangler.jsonc","tools/extension/r164d4b-hml-boundary.mjs"]){
  mkdirSync(dirname(join(root,p)),{recursive:true});cpSync(resolve(p),join(root,p),{recursive:true});
 }
 const file=join(root,"tools/extension/pilot/c1a-production.mjs"),original=readFileSync(file,"utf8"),needle="dbcb11fc15a9fb22349539802b7238f95c46401fd716f833bcb28f65377661c2";
 assert.equal(original.split(needle).length,2);
 writeFileSync(file,original.replace(needle,sha(emails.join("\n"))));
 // C1A-R4: mesmas classes de regra do repositório real (dependências, saída do build, *.db, .env*, .wrangler/).
 writeFileSync(join(root,".gitignore"),"node_modules/\nweb/ui/dist/\nweb/ui/.wrangler/\n*.db\n.env\n.env.*\n");
 g("init","-q","-b","main");g("add","-A");g(...SANDBOX_ID,"commit","-q","-m","sandbox C1A-R3");
 g("remote","add","origin","https://github.com/caiolunardi/Lunaris_Licita.git");
 const head=g("rev-parse","HEAD"),tree=g("rev-parse","HEAD^{tree}");
 const version=JSON.parse(readFileSync(join(root,"web/ui/package-lock.json"),"utf8")).packages["node_modules/wrangler"].version;
 for(const p of ["node_modules/wrangler/bin","web/ui/node_modules/wrangler/bin","web/ui/node_modules/wrangler/wrangler-dist","web/ui/dist/client"])mkdirSync(join(root,p),{recursive:true});
 for(const p of ["node_modules","web/ui/node_modules"])writeFileSync(join(root,p,"wrangler/bin/wrangler.js"),'throw Error("real execution forbidden in sandbox");');
 writeFileSync(join(root,"web/ui/node_modules/wrangler/package.json"),JSON.stringify({name:"wrangler",version}));
 writeFileSync(join(root,"web/ui/node_modules/wrangler/wrangler-dist/cli.js"),"// synthetic");
 writeFileSync(join(root,"web/ui/dist/client/index.html"),"<!doctype html>synthetic");
 // Artefato gerado pelo @cloudflare/vite-plugin no build (exceção exata da C1A-R4).
 mkdirSync(join(root,"web/ui/.wrangler/deploy"),{recursive:true});
 writeFileSync(join(root,"web/ui/.wrangler/deploy/config.json"),JSON.stringify({configPath:"../../dist/worker/wrangler.json",auxiliaryWorkers:[]}));
 const provenance=JSON.stringify(createProvenance({repo:root,commit:head,tree,dirty:false,environment:{},tools:{}}));
 writeFileSync(join(root,"web/ui/dist/build-provenance.json"),provenance);
 assert.equal(g("status","--porcelain"),"","sandbox começa limpo");
 return {root,head,tree,g,provenance};
}
function evidence(dir,scenario,HEAD){
 const confirmation="PUBLICAR lunaris-licita "+HEAD;
 const p={format:"LICITA-C1A-PNCP-1",commit:HEAD,intervalMs:3000,maxAttempts:1,complete:true,records:Array.from({length:30},(_,i)=>({id:i<3?"00394452000103-1-026170/2026":String(10000000000000+Math.floor(i/3))+"-1-000001/2026",n:i%3+1,result:"PDF",status:200,mime:"application/octet-stream",magic:"%PDF-",eof:true,lengthOk:true,size:100,sha256:i<3?required[i]:sha(String(i))})),fixture:"SYNTHETIC"};
 const pb=Buffer.from(JSON.stringify(p)),report=Buffer.from("SYNTHETIC TEST ONLY"),rv={format:"LICITA-C1A-REVIEW-1",commit:HEAD,probeSha256:sha(pb),verdict:scenario==="parecer"?"REQUER_CORRECAO":"APTO",blockers:scenario==="parecer"?1:0,ciConclusion:"success",ciRunId:"123",reportSha256:sha(report)},rb=Buffer.from(JSON.stringify(rv)),approval={format:"LICITA-C1A-APPROVAL-1",commit:HEAD,probeSha256:sha(pb),reviewSha256:sha(rb),confirmation};
 if(scenario==="autorizacao")approval.commit="b".repeat(40);
 const files={PROBE:pb,REVIEW:rb,APPROVAL:Buffer.from(JSON.stringify(approval)),REPORT:scenario==="relatorio"?Buffer.from("changed"):report};
 return Object.fromEntries(Object.entries(files).map(([k,v])=>{const path=join(dir,k);writeFileSync(path,v);return ["LICITA_C1A_"+k,path];}));
}
function run(sb,f,scenario,entry="official",reuse=null,{saida=null,env:extra={}}={}){
 const {root,head:HEAD}=sb,confirmation="PUBLICAR lunaris-licita "+HEAD;
 // upd_*: perfil atualizar-piloto; o restante do nome é o cenário simulado pelo preload.
 const upd=scenario.startsWith("upd_"),base=upd?scenario.slice(4):scenario;
 const dir=reuse||mkdtempSync(join(f.dir,"case-")),out=saida||join(dir,"saida"),home=join(dir,"home");mkdirSync(home,{recursive:true});if(!saida)mkdirSync(out,{recursive:true});
 const marker=join(root,upd?".git/licita-piloto-publicacao-"+HEAD:".git/licita-c1a-publicacao-iniciada");
 if(!reuse){
  rmSync(marker,{force:true});
  // C1A-R4: cenários geral_* usam uma versão ativa sem o piloto, para o perfil geral poder publicar.
  const bindings=scenario.startsWith("geral_")?f.prior.resources.bindings.filter(b=>!b.name.startsWith("LICITA_PILOT_")):f.prior.resources.bindings;
  writeFileSync(join(dir,"state.json"),JSON.stringify({current:active,next,bindings,exports:0,deploys:0,commands:[],ghLeak:false}));
  writeFileSync(join(dir,"dump.sql"),f.dump);
 }
 const env={...Object.fromEntries(["PATH","Path","SystemRoot","SYSTEMROOT","WINDIR","TEMP","TMP"].filter(k=>process.env[k]).map(k=>[k,process.env[k]])),...SECRETS,...gitIso(f.dir),HOME:home,USERPROFILE:home,LOCALAPPDATA:home,NODE_OPTIONS:'--import "'+pathToFileURL(resolve("tools/extension/pilot/test-support/c1a-cli-preload.mjs")).href+'"',C1A_TEST_ROOT:root,C1A_TEST_STATE:dir,C1A_TEST_SCENARIO:base,C1A_TEST_HEAD:HEAD,C1A_TEST_BASELINE:baseline,C1A_TEST_WORKFLOWS:resolve(".github/workflows"),LICITA_TESTERS:JSON.stringify(base==="testadores"?["x@invalid.test","y@invalid.test"]:emails),LICITA_C1A_CONFIRM:scenario==="confirmacao"?"PUBLICAR lunaris-licita "+HEAD.slice(0,7):confirmation,...evidence(dir,scenario,HEAD),...extra};
 const geral=scenario==="generico"||scenario.startsWith("geral_"),modo=["dry","geral_dry","geral_dry_public","upd_dry"].includes(scenario)?"dry-run":"deploy";
 const profile=geral?[]:upd?["--perfil","atualizar-piloto","--versao-anterior",base==="outra"?"eeeeeeee-0000-4000-8000-000000000005":active]:["--perfil",scenario==="perfil"?"corrigir-drive":"corrigir-c1a"];
 const args=entry==="activate"?[join(root,activator),scenario==="historico"?"corrigir-drive":"corrigir-c1a",HEAD]:entry==="release"?[join(root,"tools/extension/pilot/release.mjs"),"corrigir-drive",HEAD]:[join(root,official),"--modo",modo,...profile,"--repo",root,"--config",join(root,"wrangler.jsonc"),"--worker","lunaris-licita","--commit",geral?HEAD.slice(0,7):HEAD,"--saida",out,"--confirmar",geral?"PUBLICAR lunaris-licita "+HEAD.slice(0,7):upd?(base==="confirmacao"?"PUBLICAR lunaris-licita "+HEAD.slice(0,7):confirmation):env.LICITA_C1A_CONFIRM];
 const result=spawnSync(process.execPath,args,{cwd:root,env,encoding:"utf8",timeout:30000});
 assert.ifError(result.error);assert.notEqual(result.status,13,"unsettled top-level await");assert.equal(result.signal,null);
 const dirs=entry==="official"?[out]:existsSync(home)?readdirSync(home).filter(x=>x.startsWith("Licita-C1A-Deploy-")).map(x=>join(home,x)):[];
 const files=dirs.filter(d=>existsSync(d)&&statSync(d).isDirectory()).flatMap(d=>readdirSync(d).filter(x=>/^prod-deploy-.*\.json$/.test(x)).map(x=>join(d,x)));
 const reports=files.flatMap(x=>{try{return lstatSync(x).isFile()?[JSON.parse(readFileSync(x,"utf8"))]:[];}catch{return [];}});
 const r=reports.at(-1),state=JSON.parse(readFileSync(join(dir,"state.json"),"utf8"));
 const messages=result.stdout.split(/\r?\n/).filter(x=>x.startsWith("{")).map(x=>JSON.parse(x));
 return {r,state,result,messages,dir,files,marker:existsSync(marker)};
}
const POSIX=process.platform!=="win32";
const noLeak=(x,label)=>{assert.equal(x.state.ghLeak,false,label+" "+JSON.stringify(x.state.leaks));assert.ok(!x.state.envFileProblem,label+" --env-file");};
test("C1A-R2/R3: CLI oficial e ativador positivos, completos, e cenários adversariais isolados com git real",{timeout:600000},async t=>{
 const f=await fixture(t),sb=prepareRepo(f.dir),{root,g}=sb;
 const worker=join(root,"web/ui/worker/index.mjs"),workerBytes=readFileSync(worker);
 const restoreWorker=()=>{writeFileSync(worker,workerBytes);g("update-index","--no-skip-worktree","web/ui/worker/index.mjs");g("update-index","--no-assume-unchanged","web/ui/worker/index.mjs");g("checkout","--","web/ui/worker/index.mjs");assert.equal(g("status","--porcelain"),"");assert.equal(g("ls-files","-v","web/ui/worker/index.mjs").slice(0,1),"H");};
 for(const entry of ["official","activate"]){
  const x=run(sb,f,"positivo",entry);
  assert.equal(x.result.status,0,x.result.stderr+" "+JSON.stringify(x.r?.erro));assert.equal(x.r?.resultado,"DEPLOY_APROVADO");assert.equal(x.r.fase,"CONCLUIDO");
  assert.equal(x.state.deploys,1);assert.equal(x.state.exports,2);noLeak(x,"positivo");assert.equal(x.r.possivelAlteracao,true);assert.equal(x.marker,true);
  assert.equal(x.r.versaoNova,next);assert.equal(x.r.versaoAnterior,active);assert.equal(x.r.commit,sb.head);
  for(const id of ["G1_raiz_repositorio","G3b_integridade_git","G5c_proveniencia_build","C1A_evidencias_CI","C1A_backup_M023_pins","G11_dry_run","C1A_reconferencia","G11b_reconferencia_git_build","C1A_pos_piloto","G12_pos_deploy"])assert.ok(x.r.checks.some(c=>c.id===id),id);
  assert.ok(x.r.checks.find(c=>c.id==="G12_pos_deploy").rollback.includes(active));
  assert.equal(x.r.checks.find(c=>c.id==="G3b_integridade_git").arvore,sb.tree);
  // A linha estruturada do CLI traz o SHA-256 dos bytes do relatório final gravado.
  const summary=entry==="official"?x.messages.at(-1):JSON.parse(x.result.stderr.split(/\r?\n/).filter(l=>l.startsWith('{"resultado"')).at(-1));
  assert.equal(x.files.length,1);assert.equal(summary.relatorio.sha256,sha(readFileSync(x.files[0])));assert.equal(summary.erroRelatorio,null);
  if(entry==="activate"){const m=x.messages.at(-1);assert.equal(m.etapa,"PILOTO_PUBLICADO");assert.equal(m.relatorioSha256,summary.relatorio.sha256);assert.equal(m.possivelAlteracao,true);}
  const repeated=run(sb,f,"repeticao","official",x.dir);
  assert.equal(repeated.result.status,1);assert.equal(repeated.r.erro.codigo,"C1A_PUBLICACAO_JA_INICIADA");assert.equal(repeated.state.deploys,1);assert.equal(repeated.r.possivelAlteracao,false);
 }
 // Git D01–D03 com git REAL: o índice e a árvore não são respondidos por simulação.
 let saved=null;
 const hooks={
  branch:[()=>g("checkout","-q","-b","fix/aud03-c1a-documentos"),()=>{g("checkout","-q","main");g("branch","-q","-D","fix/aud03-c1a-documentos");}],
  d_worker:[()=>appendFileSync(worker,"\n// alteracao local\n"),restoreWorker],
  d_skip:[()=>{g("update-index","--skip-worktree","web/ui/worker/index.mjs");appendFileSync(worker,"\n// escondida por skip-worktree\n");assert.equal(g("status","--porcelain","--untracked-files=no"),"","status não vê a alteração");},restoreWorker],
  d_assume:[()=>{g("update-index","--assume-unchanged","web/ui/worker/index.mjs");appendFileSync(worker,"\n// escondida por assume-unchanged\n");assert.equal(g("status","--porcelain","--untracked-files=no"),"","status não vê a alteração");},restoreWorker],
  // Configuração local que faz o Git confiar só em tamanho+mtime: mesma quantidade de bytes, mtime restaurado.
  d_stat:[()=>{
   const text=workerBytes.toString("latin1"),i=text.indexOf("export"),old=new Date(Date.now()-86400000);assert.ok(i>=0);
   // mtime antigo registrado no índice (evita a proteção "racily clean" do Git), depois a troca.
   utimesSync(worker,old,old);g("update-index","--really-refresh");
   g("config","core.checkStat","minimal");g("config","core.trustctime","false");
   writeFileSync(worker,Buffer.from(text.slice(0,i)+"EXPORT"+text.slice(i+6),"latin1"));utimesSync(worker,old,old);
   assert.equal(g("ls-files","-v","web/ui/worker/index.mjs").slice(0,1),"H");
   saved=g("status","--porcelain","--untracked-files=no");
  },()=>{writeFileSync(worker,workerBytes);g("config","--unset","core.checkStat");g("config","--unset","core.trustctime");g("update-index","--really-refresh");assert.equal(g("status","--porcelain"),"");}],
  d_fonte:[()=>writeFileSync(join(root,"web/src/.env"),"CLOUDFLARE_API_TOKEN=SYNTHETIC\n"),()=>rmSync(join(root,"web/src/.env"))],
  d_prov:[()=>writeFileSync(join(root,"web/ui/dist/build-provenance.json"),JSON.stringify({...JSON.parse(sb.provenance),arvoreGit:"0".repeat(40)})),()=>writeFileSync(join(root,"web/ui/dist/build-provenance.json"),sb.provenance)],
  d_janela:[()=>{},restoreWorker]
 };
 const cases=[
  ["remota","C1A_MAIN_REMOTA"],["branch","C1A_MAIN_SHA"],["ci_sha","C1A_CI_OFICIAL"],["ci_falha","C1A_CI_OFICIAL"],["parecer","C1A_REVISAO"],["relatorio","C1A_RELATORIO"],["confirmacao","C1A_AUTORIZACAO"],["testadores","C1A_TESTADORES"],["versao","C1A_VERSAO_ANTERIOR"],["trafego","DEPLOY_ATIVO_AMBIGUO"],["m022","C1A_MIGRACAO_AUSENTE_0022"],["m023","C1A_MIGRACAO_AUSENTE_0023"],["conteudo","CONTEUDO_DIVERGENTE"],["drift","C1A_VERSAO_ALTERADA"],["id","POS_DEPLOY_VERSAO_AMBIGUA","POS_DEPLOY_FALHOU"],["pos","PILOTO_DIVERGENTE","POS_DEPLOY_FALHOU"],["deploy_falha","FALHA_INESPERADA","DEPLOY_ESTADO_INCERTO"],["access","DOMINIO_SEM_ACCESS"],["privacidade","POLITICA_NAO_PUBLICA"],["bundle","BUNDLE_F11_NAO_ENCERRADA"],["generico","PILOTO_EXIGE_PERFIL_PROTEGIDO"],["perfil","PERFIL_INVALIDO"],["dry","C1A_MAIN_SHA"],["autorizacao","C1A_AUTORIZACAO"],
  ["d_worker","ARVORE_COM_ALTERACOES"],["d_skip","GIT_SKIP_WORKTREE"],["d_assume","GIT_ASSUME_UNCHANGED"],["d_stat",null],["d_fonte","GIT_FONTE_NAO_VERSIONADA"],["d_prov","PROVENIENCIA_ARVORE_DIVERGENTE"],["d_janela","C1A_CHECKOUT"]
 ];
 for(const [scenario,expected,after] of cases){
  hooks[scenario]?.[0]();
  try{
   const x=run(sb,f,scenario);
   // d_stat: quando a configuração esconde a alteração do `git status`, a comparação com a árvore a pega.
   const code=scenario==="d_stat"?(saved===""?"GIT_ARQUIVO_DIVERGENTE":"ARVORE_COM_ALTERACOES"):expected;
   assert.equal(x.result.status,1,scenario+" "+x.result.stderr);assert.equal(x.r?.erro?.codigo,code,scenario+" "+JSON.stringify(x.r?.erro));
   assert.equal(x.r.possivelAlteracao,!!after,scenario);assert.equal(x.state.deploys,after?1:0,scenario);noLeak(x,scenario);
   assert.equal(x.r.resultado,after||"RECUSADO",scenario);assert.equal(x.messages.at(-1).resultado,x.r.resultado);
   if(scenario.startsWith("d_")&&scenario!=="d_janela")assert.equal(x.state.commands.includes("wrangler"),false,scenario+": recusa antes de qualquer chamada Cloudflare");
  }finally{hooks[scenario]?.[1]();}
 }
 assert.equal(saved,"","d_stat: a configuração local de fato escondeu a alteração do git status");
 for(const [scenario,entry,possible] of [["historico","activate",false],["historico","release",false],["parecer","activate",false],["id","activate",true]]){
  const x=run(sb,f,scenario,entry);assert.notEqual(x.result.status,0);assert.equal(x.messages.at(-1).possivelAlteracao,possible,scenario+" "+entry);assert.equal(x.state.deploys,possible?1:0);
  if(entry==="activate")assert.equal(x.messages.at(-1).etapa,possible?"PILOTO_ESTADO_INCERTO":"PILOTO_INTERROMPIDO");
 }
});
test("C1A-R3 A01–A05: ativador só aceita relatório final íntegro; demais casos são estado incerto",{timeout:600000},async t=>{
 const f=await fixture(t),sb=prepareRepo(f.dir);
 let canLink=true;
 try{symlinkSync(join(f.dir,"gitconfig-vazio"),join(f.dir,"link-teste"));}catch(e){canLink=false;t.diagnostic("symlink indisponível nesta plataforma: "+e.code);}
 // A01: publicação completa e validada.
 const ok=run(sb,f,"positivo","activate");
 assert.equal(ok.result.status,0,ok.result.stderr);assert.equal(ok.messages.at(-1).etapa,"PILOTO_PUBLICADO");
 for(const [scenario,motivo] of [["a_ausente","RELATORIO_AUSENTE"],["a_truncado","RELATORIO_HASH_DIVERGENTE"],["a_hash","RELATORIO_HASH_DIVERGENTE"],["a_duplicado","RELATORIO_DUPLICADO"],["a_symlink",canLink?"RELATORIO_NAO_REGULAR":"RELATORIO_AUSENTE"],["gravacao","RELATORIO_AUSENTE"]]){
  const x=run(sb,f,scenario,"activate"),m=x.messages.at(-1);
  assert.equal(x.result.status,2,scenario+" "+x.result.stderr);assert.equal(m.etapa,"PILOTO_ESTADO_INCERTO",scenario);assert.equal(m.motivo,motivo,scenario);
  assert.equal(m.possivelAlteracao,true,scenario);assert.equal(x.state.deploys,1,scenario);noLeak(x,scenario);
 }
 // Falha de gravação vista no CLI oficial: saída não-zero, RELATORIO_NAO_GRAVADO, possível alteração preservada.
 const w=run(sb,f,"gravacao");const s=w.messages.at(-1);
 assert.equal(w.result.status,1);assert.equal(s.erroRelatorio,"RELATORIO_NAO_GRAVADO");assert.equal(s.relatorio,null);assert.equal(s.possivelAlteracao,true);
 assert.equal(s.resultado,"DEPLOY_APROVADO");assert.equal(w.files.length,0);assert.equal(readdirSync(join(w.dir,"saida")).some(n=>n.endsWith(".tmp")),false,"temporário removido");
 // Diretório de saída inválido: no CLI oficial (arquivo no lugar do diretório) e no ativador (base inexistente).
 const file=join(f.dir,"nao-diretorio");writeFileSync(file,"x");
 const inv=run(sb,f,"positivo","official",null,{saida:join(file,"sub")}),si=inv.messages.at(-1);
 assert.equal(inv.result.status,1);assert.equal(si.erro.codigo,"SAIDA_INVALIDA");assert.equal(si.erroRelatorio,"RELATORIO_NAO_GRAVADO");assert.equal(si.possivelAlteracao,false);
 assert.equal(inv.state.commands.length,0,"nenhum comando antes de validar a saída");
 const ia=run(sb,f,"positivo","activate",null,{env:{LOCALAPPDATA:file}});
 assert.equal(ia.result.status,1);assert.equal(ia.messages.at(-1).etapa,"PILOTO_INTERROMPIDO");assert.equal(ia.messages.at(-1).motivo,"SAIDA_INDISPONIVEL");assert.equal(ia.state.commands.length,0);
 // C1AR2-06: sinais. No Windows o sinal encerra o processo de forma abrupta (sem relatório): o ativador
 // classifica como estado incerto, nunca como recusa.
 const pre=run(sb,f,"sinal_pre","activate"),mp=pre.messages.at(-1);
 assert.equal(pre.state.deploys,0);
 if(POSIX){assert.equal(mp.etapa,"PILOTO_INTERROMPIDO");assert.equal(mp.codigo,"INTERROMPIDO_POR_SINAL");assert.equal(mp.possivelAlteracao,false);}
 else{assert.equal(mp.etapa,"PILOTO_ESTADO_INCERTO");assert.equal(mp.possivelAlteracao,true);}
 const pos=run(sb,f,"sinal_pos");
 assert.notEqual(pos.result.status,0);assert.equal(pos.state.deploys,1);
 if(POSIX){assert.equal(pos.r.resultado,"POS_DEPLOY_FALHOU");assert.equal(pos.r.erro.codigo,"INTERROMPIDO_POR_SINAL");assert.equal(pos.r.possivelAlteracao,true);assert.equal(pos.messages.at(-1).possivelAlteracao,true);}
 else assert.equal(pos.files.length,0);
 const posA=run(sb,f,"sinal_pos","activate");
 assert.equal(posA.messages.at(-1).etapa,"PILOTO_ESTADO_INCERTO");assert.equal(posA.messages.at(-1).possivelAlteracao,true);
 if(POSIX){
  const fw=run(sb,f,"sinal_ativador","activate"),mf=fw.messages.at(-1);
  assert.equal(mf.etapa,"PILOTO_ESTADO_INCERTO");assert.equal(mf.sinal,"SIGTERM");assert.equal(fw.state.deploys,1);assert.equal(fw.r.erro.codigo,"INTERROMPIDO_POR_SINAL");
 }
});
// C1A-R4 (C1AR3-01): arquivos fora do índice nas entradas do build, pelo CLI oficial (C1A e geral) e pelo
// ativador, com git REAL. Arquivo criado depois do "build" (a proveniência do sandbox já existe) e antes do deploy.
test("C1A-R4: entradas de build fora do índice são recusadas antes do Wrangler nos dois perfis; fluxos positivos preservados",{timeout:600000},async t=>{
 const f=await fixture(t),sb=prepareRepo(f.dir),{root,g}=sb;
 const html="web/ui/public/sintetico-nao-aprovado.html",db="web/ui/public/sintetico.db";
 const put=p=>writeFileSync(join(root,p),p.endsWith(".db")?"SQLite format 3\0sintetico":"<!doctype html><script>/*sintetico*/</script>");
 const clean=()=>{for(const p of [html,db,"web/ui/public/janela.html","web/ui/public/publicacao.html"])rmSync(join(root,p),{force:true});
  assert.equal(g("status","--porcelain","--ignored"),["!! node_modules/","!! web/ui/.wrangler/","!! web/ui/dist/","!! web/ui/node_modules/"].join("\n"));};
 clean();
 const refusedBefore=(x,label,code)=>{
  assert.equal(x.result.status,1,label+" "+x.result.stderr);assert.equal(x.r?.erro?.codigo,code,label+" "+JSON.stringify(x.r?.erro));
  assert.equal(x.r.resultado,"RECUSADO",label);assert.equal(x.r.possivelAlteracao,false,label);assert.equal(x.messages.at(-1).possivelAlteracao,false,label);
  assert.equal(x.state.deploys,0,label);noLeak(x,label);
 };
 const cases=[
  // [nome, cenário, entrada, arquivo criado antes, código esperado, Wrangler chamado (somente leituras e dry-run)?]
  ["C1A: HTML não rastreado em public","d_public","official",html,"GIT_FONTE_NAO_VERSIONADA",false],
  ["C1A: .db ignorado em public","d_public_db","official",db,"GIT_FONTE_NAO_VERSIONADA",false],
  ["C1A pelo ativador: HTML não rastreado em public","d_public","activate",html,null,false],
  ["C1A: arquivo incluído entre o dry-run e a publicação","d_janela_public","official",null,"C1A_GIT_FONTE_NAO_VERSIONADA",true],
  ["geral (deploy): HTML não rastreado em public","geral_deploy_public","official",html,"GIT_FONTE_NAO_VERSIONADA",false],
  ["geral (dry-run): .db ignorado em public","geral_dry_public","official",db,"GIT_FONTE_NAO_VERSIONADA",false],
  ["geral: arquivo incluído entre o dry-run e a publicação","geral_janela_public","official",null,"BUILD_ALTERADO",true]
 ];
 for(const [name,scenario,entry,file,code,wrangler] of cases)await t.test(name,()=>{
  if(file){put(file);if(file===db)assert.equal(g("status","--porcelain"),"","o .db é ignorado pelo git status");assert.equal(g("status","--porcelain","--untracked-files=no"),"");}
  try{
   const x=run(sb,f,scenario,entry);
   if(entry==="activate"){
    const m=x.messages.at(-1);assert.equal(x.result.status,1,x.result.stderr);assert.equal(m.etapa,"PILOTO_INTERROMPIDO",JSON.stringify(m));assert.equal(m.possivelAlteracao,false);
    assert.equal(x.r?.erro?.codigo,"GIT_FONTE_NAO_VERSIONADA");assert.equal(x.state.deploys,0);assert.equal(x.state.commands.includes("wrangler"),false);noLeak(x,name);
    return;
   }
   refusedBefore(x,name,code);
   assert.equal(x.state.commands.includes("wrangler"),wrangler,name+": "+(wrangler?"só leituras e dry-run":"recusa antes de qualquer chamada Cloudflare"));
   if(wrangler)assert.ok(x.r.checks.some(c=>c.id==="G11_dry_run"),name);
  }finally{clean();}
 });
 await t.test("geral: arquivo incluído durante a publicação vira POS_DEPLOY_FALHOU (nunca aprovado)",()=>{
  try{
   const x=run(sb,f,"geral_pos_public");
   assert.equal(x.result.status,1);assert.equal(x.r.erro.codigo,"POS_DEPLOY_ARVORE_ALTERADA");assert.equal(x.r.resultado,"POS_DEPLOY_FALHOU");
   assert.equal(x.r.possivelAlteracao,true);assert.equal(x.state.deploys,1);noLeak(x,"geral_pos_public");
  }finally{clean();}
 });
 await t.test("geral: fluxos positivos (dry-run e deploy) com dependências e artefatos esperados",()=>{
  const dry=run(sb,f,"geral_dry");
  assert.equal(dry.result.status,0,dry.result.stderr+" "+JSON.stringify(dry.r?.erro));assert.equal(dry.r.resultado,"DRY_RUN_APROVADO");assert.equal(dry.r.perfil,"geral");
  assert.equal(dry.state.deploys,0);assert.equal(dry.r.possivelAlteracao,false);noLeak(dry,"geral_dry");
  const dep=run(sb,f,"geral_deploy");
  assert.equal(dep.result.status,0,dep.result.stderr+" "+JSON.stringify(dep.r?.erro));assert.equal(dep.r.resultado,"DEPLOY_APROVADO");assert.equal(dep.r.perfil,"geral");
  assert.equal(dep.state.deploys,1);assert.equal(dep.r.versaoNova,next);noLeak(dep,"geral_deploy");
  for(const id of ["G3b_integridade_git","G5c_proveniencia_build","G11_dry_run","G11b_reconferencia_git_build","G12_pos_deploy"])assert.ok(dep.r.checks.some(c=>c.id===id),id);
 });
 await t.test("C1A: CLI oficial e ativador positivos com o artefato do plugin presente",()=>{
  for(const entry of ["official","activate"]){
   const x=run(sb,f,"positivo",entry);
   assert.equal(x.result.status,0,x.result.stderr+" "+JSON.stringify(x.r?.erro));assert.equal(x.r.resultado,"DEPLOY_APROVADO");assert.equal(x.state.deploys,1);noLeak(x,"positivo "+entry);
   if(entry==="activate")assert.equal(x.messages.at(-1).etapa,"PILOTO_PUBLICADO");
  }
 });
});

// Perfil atualizar-piloto: publicação da main com o piloto já ativo, com as duas CIs aprovadas no SHA exato.
test("Atualizar piloto: publica a main uma vez preservando o piloto, com backup duplo; recusas antes de publicar",{timeout:600000},async t=>{
 const f=await fixture(t),sb=prepareRepo(f.dir);
 const x=run(sb,f,"upd_positivo");
 assert.equal(x.result.status,0,x.result.stderr+" "+JSON.stringify(x.r?.erro));assert.equal(x.r?.resultado,"DEPLOY_APROVADO");assert.equal(x.r.perfil,"atualizar-piloto");
 assert.equal(x.state.deploys,1);assert.equal(x.state.exports,2);noLeak(x,"upd_positivo");assert.equal(x.marker,true);
 assert.equal(x.r.versaoAnterior,active);assert.equal(x.r.versaoNova,next);
 for(const id of ["G3b_integridade_git","G5c_proveniencia_build","PILOTO_main_remota_testadores","PILOTO_ci_main","G8_worker_existente","PILOTO_backup_M023_pins","G11_dry_run","PILOTO_reconferencia","G11b_reconferencia_git_build","PILOTO_pos_piloto","G12_pos_deploy"])assert.ok(x.r.checks.some(c=>c.id===id),id);
 assert.equal(x.r.checks.some(c=>c.id.startsWith("C1A_")),false,"sem evidências C1A");
 const gh=x.state.commands.flatMap((c,i)=>c==="gh"?[i]:[]);
 assert.equal(gh.length,4,"execução e job de cada uma das duas CIs");
 assert.ok(gh.at(-1)<x.state.commands.indexOf("wrangler"),"CI conferida antes de qualquer chamada Cloudflare");
 assert.deepEqual(x.r.checks.find(c=>c.id==="PILOTO_ci_main").execucoes,[{workflow:"aud03-c1a.yml",runId:"501"},{workflow:"f0-ui.yml",runId:"502"}]);
 const repeated=run(sb,f,"upd_repeticao","official",x.dir);
 assert.equal(repeated.result.status,1);assert.equal(repeated.r.erro.codigo,"PILOTO_PUBLICACAO_JA_INICIADA");assert.equal(repeated.state.deploys,1);
 rmSync(join(sb.root,".git/licita-piloto-publicacao-"+sb.head),{force:true});
 const ci=[["upd_ci_ausente","PILOTO_CI_AUSENTE"],["upd_ci_reprovada","PILOTO_CI_REPROVADA"],["upd_ci_andamento","PILOTO_CI_EM_ANDAMENTO"],
  ["upd_ci_pulada","PILOTO_CI_JOBS"],["upd_ci_gh","PILOTO_CI_GH_INDISPONIVEL"]];
 const cases=[...ci,["upd_remota","PILOTO_MAIN_REMOTA"],["upd_testadores","PILOTO_TESTADORES"],["upd_outra","PILOTO_VERSAO_ANTERIOR_DIVERGENTE"],
  ["upd_trafego","DEPLOY_ATIVO_AMBIGUO"],["upd_m023","PILOTO_MIGRACAO_AUSENTE_0023"],["upd_conteudo","CONTEUDO_DIVERGENTE"],["upd_drift","PILOTO_VERSAO_ALTERADA"],
  ["upd_confirmacao","CONFIRMACAO_AUSENTE_OU_INCORRETA"],["upd_pos","PILOTO_DIVERGENTE","POS_DEPLOY_FALHOU"],["upd_privacidade","POLITICA_NAO_PUBLICA"],["upd_dry","PILOTO_MAIN_SHA_VERSAO"]];
 for(const [scenario,expected,after] of cases){
  try{
   const x=run(sb,f,scenario);
   assert.equal(x.result.status,1,scenario+" "+x.result.stderr);assert.equal(x.r?.erro?.codigo,expected,scenario+" "+JSON.stringify(x.r?.erro));
   assert.equal(x.r.possivelAlteracao,!!after,scenario);assert.equal(x.state.deploys,after?1:0,scenario);noLeak(x,scenario);
   assert.equal(x.r.resultado,after||"RECUSADO",scenario);
   if(["upd_remota","upd_testadores","upd_dry",...ci.map(([name])=>name)].includes(scenario))assert.equal(x.state.commands.includes("wrangler"),false,scenario+": recusa antes de qualquer chamada Cloudflare");
  }finally{rmSync(join(sb.root,".git/licita-piloto-publicacao-"+sb.head),{force:true});}
 }
});
