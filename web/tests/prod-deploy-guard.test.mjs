// R157 — protecao fail-closed do deploy produtivo: 10 cenarios negativos obrigatorios + extras.
// Todo o Wrangler/git/rede e simulado: nenhuma chamada real. Cada recusa prova que NENHUM
// `wrangler deploy` (publicacao) foi chamado; os cenarios positivos provam o formato exato da chamada.
import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,copyFileSync,rmSync,existsSync,readdirSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {runGuard,stripJsonc,wranglerEnv,REPORT_NAME,sha256} from "../../tools/deploy/prod-deploy.mjs";
import {blobId} from "../../tools/deploy/git-integrity.mjs";
import {createProvenance} from "../../tools/deploy/build-provenance.mjs";

const POLICY=JSON.parse(readFileSync("tools/deploy/prod-deploy-policy.json","utf8"));
const HEAD="aa99f5f0123456789abcdef0123456789abcdef0";
function fixture({gateMode="ENCERRADO",cfgPatch=null,provenance=true}={}){
 const root=mkdtempSync(join(tmpdir(),"guard-repo-"));
 mkdirSync(join(root,"tools","deploy"),{recursive:true});
 copyFileSync("tools/deploy/prod-deploy-policy.json",join(root,"tools","deploy","prod-deploy-policy.json"));
 const cfg=JSON.parse(stripJsonc(readFileSync("wrangler.jsonc","utf8")));
 writeFileSync(join(root,"wrangler.jsonc"),JSON.stringify(cfgPatch?cfgPatch(cfg):cfg,null,1));
 writeFileSync(join(root,"wrangler.hml.jsonc"),JSON.stringify({...cfg,name:"lunaris-licita-hml"}));
 mkdirSync(join(root,"web","ui","worker"),{recursive:true});
 writeFileSync(join(root,"web","ui","wrangler.jsonc"),JSON.stringify({name:"lunaris-licita-f0-laboratorio",workers_dev:false}));
 writeFileSync(join(root,"web","ui","worker","f11-prod-release-gate.mjs"),'const F11_GATE_MODE="'+gateMode+'";\n');
 mkdirSync(join(root,"node_modules","wrangler","bin"),{recursive:true});
 writeFileSync(join(root,"node_modules","wrangler","bin","wrangler.js"),"// stub nunca executado\n");
 mkdirSync(join(root,"web","ui","dist","client"),{recursive:true});
 writeFileSync(join(root,"web","ui","dist","client","index.html"),"<!doctype html>");
 if(provenance)writeFileSync(join(root,"web","ui","dist","build-provenance.json"),
  JSON.stringify(createProvenance({repo:root,commit:HEAD,dirty:false,environment:{},tools:{}})));
 return root;
}
function prodBindings(extra=[],drop=[]){
 const b=[];
 for(const [n,t] of Object.entries(POLICY.bindingsObrigatorios)){
  if(drop.includes(n))continue;
  const x={name:n,type:t};
  if(t==="plain_text")x.text=POLICY.valoresPublicosEsperados[n]??"valor-publico";
  if(t==="d1")x.id=POLICY.d1.uuid;
  b.push(x);
 }
 return [...b,...extra];
}
// Arquivos versionados da fixture. O "commit" é o estado dos arquivos quando o mundo é criado; o
// git simulado responde ls-files/ls-tree a partir dele e o lançador relê os bytes do disco (C1A-R3).
const TRACKED=["tools/deploy/prod-deploy-policy.json","wrangler.jsonc","wrangler.hml.jsonc","web/ui/wrangler.jsonc","web/ui/worker/f11-prod-release-gate.mjs"];
function world(root,o={}){
 const calls=[];
 const st={deployed:false};
 const tree=TRACKED.filter(p=>existsSync(join(root,p))).map(p=>({p,id:blobId(readFileSync(join(root,p)))}));
 const exec=(cmd,args,opts)=>{
  calls.push({cmd,args,opts});
  if(cmd==="git"){
   const g=args.slice(2).join(" ");
   if(g==="ls-files -v -z")return tree.map(t=>(o.flags?.[t.p]??"H")+" "+t.p+"\0").join("");
   if(g==="ls-tree -r -z --full-tree "+HEAD)return tree.map(t=>"100644 blob "+t.id+"\t"+t.p+"\0").join("");
   // C1A-R4: listagem de arquivos fora do índice (inclusive ignorados). Por padrão, só as exceções
   // esperadas; com pathspec (forma da R3), filtra pelos diretórios pedidos.
   if(/^(-c \S+ )*ls-files (-o|--others)/.test(g)){
    const list=o.untracked??["node_modules/","web/ui/dist/"],spec=args.includes("--")?args.slice(args.indexOf("--")+1):null;
    return list.filter(p=>!spec||spec.some(s=>p.startsWith(s+"/"))).map(p=>p+"\0").join("");
   }
   if(g==="rev-parse "+HEAD+"^{tree}")return "c".repeat(40)+"\n";
   if(g==="rev-parse --show-toplevel")return (o.top??root)+"\n";
   if(g==="remote get-url origin")return (o.remote??"https://github.com/caiolunardi/Lunaris_Licita.git")+"\n";
   if(g==="rev-parse --abbrev-ref HEAD")return (o.branch??"main")+"\n";
   if(g==="rev-parse HEAD")return HEAD+"\n";
   if(g.startsWith("status --porcelain"))return o.dirty?" M x.mjs\n":"";
   if(g==="log -1 --format=%ct -- web/ui")return String(o.uiCommitSec??1700000000)+"\n";
   throw Error("git inesperado "+g);
  }
  const w=args.slice(1);
  if(w[0]==="whoami")o.onWhoami?.(args);
  if(w[0]==="whoami")return JSON.stringify({accounts:[{id:o.account??POLICY.contaCloudflare,name:"conta"}]});
  if(w[0]==="d1")return JSON.stringify({uuid:o.d1??POLICY.d1.uuid,name:POLICY.d1.nome});
  if(w[0]==="deployments"){
   if(o.noWorker)throw Error("A request to the Cloudflare API failed: worker does not exist [code: 10007]");
   const v=st.deployed?"bbbbbbbb-0000-4000-8000-000000000002":"aaaaaaaa-0000-4000-8000-000000000001";
   return JSON.stringify([{versions:[{version_id:v,percentage:100}]}]);
  }
  if(w[0]==="versions"){
   const after=st.deployed&&!o.postBroken;
   const flags=after?Object.entries(POLICY.flagsDeDeploy).map(([name,text])=>({name,type:"plain_text",text})):[];
   // R158: após o deploy a versão nova traz o binding de e-mail e as flags exatas da política.
   if(after)for(const [name,type] of Object.entries(POLICY.emailNotificacoes.bindingsIntroduzidos))
    flags.push(type==="plain_text"?{name,type,text:POLICY.emailNotificacoes.valores[name]}:{name,type});
   return JSON.stringify({resources:{bindings:prodBindings([...(o.extraBindings||[]),...flags],o.dropBindings||[]),
    script_runtime:{limits:{cpu_ms:60000}}}});
  }
  if(w[0]==="deploy"){
   if(w.includes("--dry-run")){
    o.onDry?.();
    const out=w[w.indexOf("--outdir")+1];
    writeFileSync(join(out,"index.js"),'var F11_GATE_MODE = "'+(o.bundleMode??"ENCERRADO")+'";');
    return "Your Worker has access to the following bindings:\nenv.DB (lunaris-licita-prod)  D1 Database\n--dry-run: exiting now.";
   }
   st.deployed=true;
   o.onPublish?.();
   if(o.publishThrows)throw Error("conexao interrompida durante o upload");
   return "Uploaded lunaris-licita\nCurrent Version ID: bbbbbbbb-0000-4000-8000-000000000002\n";
  }
  throw Error("wrangler inesperado "+w.join(" "));
 };
 const fetchFn=async()=>({status:o.domainStatus??302,headers:{get:()=>o.location??"https://equipe.cloudflareaccess.com/cdn-cgi/access/login"}});
 return {exec,fetchFn,calls};
}
const publishCalls=calls=>calls.filter(c=>c.cmd!=="git"&&c.args[1]==="deploy"&&!c.args.includes("--dry-run"));
const anyDeploy=calls=>calls.filter(c=>c.cmd!=="git"&&c.args[1]==="deploy");
function argv(root,over={}){
 const a={modo:"deploy",repo:root,config:join(root,"wrangler.jsonc"),worker:"lunaris-licita",commit:HEAD.slice(0,7),
  saida:join(root,"saida"),confirmar:"PUBLICAR lunaris-licita "+HEAD.slice(0,7),...over};
 return Object.entries(a).filter(([,v])=>v!==null).flatMap(([k,v])=>["--"+k,v]);
}
async function refused(code,{fx={},w={},args={}}={}){
 const root=fixture(fx);
 try{
  const {exec,fetchFn,calls}=world(root,w);
  const r=await runGuard({argv:argv(root,args),exec,fetchFn});
  assert.equal(r.resultado,"RECUSADO");
  assert.equal(r.erro.codigo,code,JSON.stringify(r.erro));
  assert.equal(publishCalls(calls).length,0,"nenhuma publicacao pode ter sido chamada");
  return {r,calls};
 }finally{rmSync(root,{recursive:true,force:true});}
}

test("N1 diretorio de laboratorio: config web/ui recusada e repo web/ui nao e raiz",async()=>{
 const root=fixture();
 try{
  const {exec,fetchFn,calls}=world(root);
  const r=await runGuard({argv:argv(root,{config:join(root,"web","ui","wrangler.jsonc")}),exec,fetchFn});
  assert.equal(r.erro.codigo,"CONFIG_DE_LABORATORIO");assert.equal(anyDeploy(calls).length,0);
  const w2=world(root);
  const r2=await runGuard({argv:argv(root,{repo:join(root,"web","ui")}),exec:w2.exec,fetchFn:w2.fetchFn});
  assert.equal(r2.erro.codigo,"REPO_NAO_E_RAIZ");assert.equal(anyDeploy(w2.calls).length,0);
 }finally{rmSync(root,{recursive:true,force:true});}
});
test("N2 configuracao incorreta: outro arquivo e conteudo divergente",async()=>{
 const root=fixture();
 try{
  const w=world(root);
  mkdirSync(join(root,"copia"));copyFileSync(join(root,"wrangler.jsonc"),join(root,"copia","wrangler.jsonc"));
  const r=await runGuard({argv:argv(root,{config:join(root,"copia","wrangler.jsonc")}),exec:w.exec,fetchFn:w.fetchFn});
  assert.equal(r.erro.codigo,"CONFIG_INCORRETA");assert.equal(anyDeploy(w.calls).length,0);
  const w3=world(root);
  const r3=await runGuard({argv:argv(root,{config:join(root,"wrangler.hml.jsonc")}),exec:w3.exec,fetchFn:w3.fetchFn});
  assert.equal(r3.erro.codigo,"CONFIG_DE_LABORATORIO");assert.equal(anyDeploy(w3.calls).length,0);
 }finally{rmSync(root,{recursive:true,force:true});}
 const {r}=await refused("CONFIG_INVALIDA",{fx:{cfgPatch:c=>({...c,triggers:{crons:["0 * * * *"]}})}});
 assert.ok(r.erro.detalhe.includes("chave_nao_permitida:triggers"));
 // R158: binding de e-mail diferente do autorizado, remetente divergente ou flag alterada são recusados.
 const r2=(await refused("CONFIG_INVALIDA",{fx:{cfgPatch:c=>({...c,send_email:[{name:"EMAIL"}]})}})).r;
 assert.ok(r2.erro.detalhe.includes("chave_nao_permitida:send_email"));
 const r3=(await refused("CONFIG_INVALIDA",{fx:{cfgPatch:c=>({...c,vars:{...c.vars,LICITA_EMAIL_FROM:"x@gmail.com"}})}})).r;
 assert.ok(r3.erro.detalhe.includes("var_email_divergente:LICITA_EMAIL_FROM"));
});
test("N3 Worker divergente",async()=>{await refused("WORKER_DIVERGENTE",{args:{worker:"lunaris-licita-hml"}});});
test("N4 conta Cloudflare incorreta",async()=>{await refused("CONTA_CLOUDFLARE_INCORRETA",{w:{account:"f".repeat(32)}});});
test("N5 D1 divergente (remoto e config)",async()=>{
 await refused("D1_DIVERGENTE",{w:{d1:"27baeb94-1561-4737-85b0-96c86c92e4bd"}});
 await refused("CONFIG_INVALIDA",{fx:{cfgPatch:c=>({...c,d1_databases:[{...c.d1_databases[0],database_id:"27baeb94-1561-4737-85b0-96c86c92e4bd"}]})}});
});
test("N6 branch nao autorizada",async()=>{await refused("BRANCH_NAO_AUTORIZADA",{w:{branch:"feature/experimento"}});});
test("N7 commit inesperado e arvore suja",async()=>{
 await refused("COMMIT_INESPERADO",{args:{commit:"deadbee"}});
 await refused("ARVORE_COM_ALTERACOES",{w:{dirty:true}});
});
test("N8 Worker inexistente nunca e criado",async()=>{
 const {calls}=await refused("WORKER_INEXISTENTE",{w:{noWorker:true}});
 assert.equal(anyDeploy(calls).length,0);
});
test("N9 F11 reaberta no codigo ou no bundle",async()=>{
 await refused("F11_NAO_ENCERRADA",{fx:{gateMode:"R156_RELEASE"}});
 await refused("BUNDLE_F11_NAO_ENCERRADA",{w:{bundleMode:"R156_VERIFICACAO"}});
 await refused("BINDINGS_DIVERGENTES",{w:{extraBindings:[{name:"LICITA_PROD_F11_RELEASE_ENABLED",type:"secret_text"}]}});
});
test("N11 interface desatualizada ou ausente nunca e publicada (R159)",async()=>{
 const {calls}=await refused("ASSETS_DESATUALIZADOS",{w:{uiCommitSec:Math.floor(Date.now()/1000)+3600}});
 assert.equal(calls.filter(c=>c.cmd!=="git").length,0,"recusa antes de qualquer chamada Cloudflare");
 const root=fixture();
 try{
  rmSync(join(root,"web","ui","dist"),{recursive:true,force:true});
  const w=world(root);const r=await runGuard({argv:argv(root),exec:w.exec,fetchFn:w.fetchFn});
  assert.equal(r.erro.codigo,"ASSETS_AUSENTES");assert.equal(anyDeploy(w.calls).length,0);
 }finally{rmSync(root,{recursive:true,force:true});}
});
test("N10 configuracao incompleta: parametro, binding obrigatorio e politica",async()=>{
 await refused("PARAMETRO_OBRIGATORIO_AUSENTE",{args:{commit:null}});
 await refused("BINDINGS_DIVERGENTES",{w:{dropBindings:["ACCESS_AUD"]}});
 const root=fixture();
 try{
  writeFileSync(join(root,"tools","deploy","prod-deploy-policy.json"),JSON.stringify({...POLICY,contaCloudflare:""}));
  const w=world(root);
  const r=await runGuard({argv:argv(root),exec:w.exec,fetchFn:w.fetchFn});
  assert.equal(r.erro.codigo,"POLITICA_INCOMPLETA");assert.equal(anyDeploy(w.calls).length,0);
 }finally{rmSync(root,{recursive:true,force:true});}
});
test("extras: sem confirmacao, caminho relativo, dominio sem Access, Gabi/cron/R2 proibidos",async()=>{
 await refused("CONFIRMACAO_AUSENTE_OU_INCORRETA",{args:{confirmar:null}});
 await refused("CAMINHO_NAO_ABSOLUTO",{args:{config:"wrangler.jsonc"}});
 await refused("DOMINIO_SEM_ACCESS",{w:{domainStatus:200}});
 await refused("BINDINGS_DIVERGENTES",{w:{extraBindings:[{name:"F10_GEMINI_ENABLED",type:"plain_text",text:"x"}]}});
 await refused("BINDINGS_DIVERGENTES",{w:{extraBindings:[{name:"R2",type:"r2_bucket"}]}});
 await refused("BINDINGS_DIVERGENTES",{w:{extraBindings:[{name:"LICITA_PROD_EMAIL_ENABLED",type:"plain_text",text:"ligado"}]}});
 await refused("BINDINGS_DIVERGENTES",{w:{extraBindings:[{name:"EMAIL",type:"r2_bucket"}]}});
});
test("positivo: preflight e dry-run sem publicar; deploy chama UMA publicacao explicita",async()=>{
 const root=fixture();
 try{
  let w=world(root);
  let r=await runGuard({argv:argv(root,{modo:"preflight"}),exec:w.exec,fetchFn:w.fetchFn});
  assert.equal(r.resultado,"PREFLIGHT_APROVADO");assert.equal(anyDeploy(w.calls).length,0);
  w=world(root);
  r=await runGuard({argv:argv(root,{modo:"dry-run"}),exec:w.exec,fetchFn:w.fetchFn});
  assert.equal(r.resultado,"DRY_RUN_APROVADO");assert.equal(publishCalls(w.calls).length,0);
  w=world(root);
  r=await runGuard({argv:argv(root),exec:w.exec,fetchFn:w.fetchFn});
  assert.equal(r.resultado,"DEPLOY_APROVADO",JSON.stringify(r.erro));
  const pub=publishCalls(w.calls);
  assert.equal(pub.length,1);
  const a=pub[0].args;
  assert.equal(a[a.indexOf("--config")+1],join(root,"wrangler.jsonc"));
  assert.equal(a[a.indexOf("--name")+1],"lunaris-licita");
  assert.ok(a.includes("LICITA_PROD_F8_DRIVE_ENABLED:f8_drive_live"));
  assert.equal(pub[0].opts.cwd,root);
  assert.equal(pub[0].opts.env.CLOUDFLARE_ACCOUNT_ID,POLICY.contaCloudflare);
  assert.equal(r.versaoAnterior,"aaaaaaaa-0000-4000-8000-000000000001");
  assert.equal(r.versaoNova,"bbbbbbbb-0000-4000-8000-000000000002");
  const saved=JSON.stringify(r);
  assert.ok(!saved.includes("valor-publico"),"valores de variaveis nao publicas nunca vao ao relatorio");
 }finally{rmSync(root,{recursive:true,force:true});}
});

test("N12 proveniência do build: ausente, de outro commit, suja ou com bytes trocados nunca publica (R159C)",async()=>{
 const cases=[["PROVENIENCIA_AUSENTE",root=>rmSync(join(root,"web","ui","dist","build-provenance.json"))],
  ["PROVENIENCIA_COMMIT_DIVERGENTE",root=>writeFileSync(join(root,"web","ui","dist","build-provenance.json"),
   JSON.stringify(createProvenance({repo:root,commit:"b".repeat(40),dirty:false,environment:{},tools:{}})))],
  ["PROVENIENCIA_BUILD_SUJO",root=>writeFileSync(join(root,"web","ui","dist","build-provenance.json"),
   JSON.stringify(createProvenance({repo:root,commit:HEAD,dirty:true,environment:{},tools:{}})))],
  ["PROVENIENCIA_ASSETS_DIVERGENTES",root=>writeFileSync(join(root,"web","ui","dist","client","index.html"),"<!doctype html><p>trocado")]];
 for(const [code,mutate] of cases){
  const root=fixture();
  try{
   mutate(root);
   const w=world(root);const r=await runGuard({argv:argv(root),exec:w.exec,fetchFn:w.fetchFn});
   assert.equal(r.erro?.codigo,code);assert.equal(anyDeploy(w.calls).length,0);
   assert.equal(w.calls.filter(c=>c.cmd!=="git").length,0,"recusa antes de qualquer chamada Cloudflare");
  }finally{rmSync(root,{recursive:true,force:true});}
 }
});

test("R1: piloto ativo não pode ser publicado pelo perfil genérico",async()=>{
 await refused("PILOTO_EXIGE_PERFIL_PROTEGIDO",{w:{extraBindings:[{name:"LICITA_PILOT_ENABLED",type:"plain_text",text:"pncp_v1"}]}});
});
test("R1: perfil C1A recusa branch de trabalho e SHA abreviado antes da rede",async()=>{
 await refused("C1A_MAIN_SHA",{args:{perfil:"corrigir-c1a"}});
 await refused("C1A_MAIN_SHA",{w:{branch:"fix/aud03-c1a-documentos"},args:{perfil:"corrigir-c1a",commit:HEAD}});
});

test("Atualizar piloto: argumentos recusados antes da rede (SHA abreviado, sem versão anterior, outro modo ou branch)",async()=>{
 const V="d3f01b36-b003-480e-85ea-76b7a6399f6a",full={perfil:"atualizar-piloto",commit:HEAD,confirmar:"PUBLICAR lunaris-licita "+HEAD};
 for(const [w,args] of [[{},{...full,commit:HEAD.slice(0,7)}],[{},full],[{},{...full,"versao-anterior":"d3f01b36"}],
  [{},{...full,"versao-anterior":V,modo:"dry-run"}],[{branch:"feat/outra"},{...full,"versao-anterior":V}]]){
  const {calls}=await refused("PILOTO_MAIN_SHA_VERSAO",{w,args});
  assert.equal(calls.some(c=>c.cmd!=="git"),false,"nenhuma chamada Cloudflare");
 }
 await refused("ARGUMENTO_INVALIDO",{args:{"versao-anterior":V}});
 await refused("PERFIL_INVALIDO",{args:{perfil:"atualizar"}});
});
test("R1: perfil C1A exige evidências mesmo quando chamado diretamente",async()=>{
 const root=fixture();
 try{
  const {exec,fetchFn,calls}=world(root);
  const r=await runGuard({argv:argv(root,{perfil:"corrigir-c1a",commit:HEAD,confirmar:"PUBLICAR lunaris-licita "+HEAD}),exec,fetchFn,env:{}});
  assert.equal(r.resultado,"RECUSADO");assert.equal(anyDeploy(calls).length,0);
  assert.equal(calls.some(c=>c.cmd!=="git"),false);
 }finally{rmSync(root,{recursive:true,force:true});}
});

// ---------------- C1A-R3 ----------------
const SECRETS={GH_TOKEN:"SYNTH-gh",GITHUB_TOKEN:"SYNTH-github",NODE_OPTIONS:"--require /tmp/x.js",AWS_ACCESS_KEY_ID:"SYNTH",AWS_SECRET_ACCESS_KEY:"SYNTH",
 AWS_SESSION_TOKEN:"SYNTH",NPM_TOKEN:"SYNTH",NODE_AUTH_TOKEN:"SYNTH",SSH_AUTH_SOCK:"/tmp/agent",OPENAI_API_KEY:"SYNTH",DATABASE_URL:"postgres://u:p@127.0.0.1/x",
 GIT_ASKPASS:"/tmp/askpass",CLOUDFLARE_API_TOKEN:"SYNTH-cf",CLOUDFLARE_API_BASE_URL:"http://127.0.0.1:9/client/v4",CLOUDFLARE_API_KEY:"SYNTH",CLOUDFLARE_EMAIL:"x@invalid.test",
 CF_API_TOKEN:"SYNTH",WRANGLER_AUTH_DOMAIN:"127.0.0.1",WRANGLER_LOG_PATH:"/tmp/log",HTTPS_PROXY:"http://127.0.0.1:9",HTTP_PROXY:"http://127.0.0.1:9",
 NODE_EXTRA_CA_CERTS:"/tmp/ca.pem",LICITA_C1A_CONFIRM:"SYNTH",SLACK_TOKEN:"SYNTH",AZURE_CLIENT_SECRET:"SYNTH",GOOGLE_APPLICATION_CREDENTIALS:"/tmp/g.json"};
const ALLOWED=new Set(["PATH","SYSTEMROOT","WINDIR","TEMP","TMP","TMPDIR","HOME","USERPROFILE","HOMEDRIVE","HOMEPATH","APPDATA","LOCALAPPDATA","XDG_CONFIG_HOME",
 "CLOUDFLARE_ACCOUNT_ID","CI","WRANGLER_SEND_METRICS","CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV","NO_COLOR"]);
const wranglerCalls=calls=>calls.filter(c=>c.cmd!=="git");
async function guarded(fn,{fx={},w={},args={},opts={}}={}){
 const root=fixture(fx);
 try{const x=world(root,typeof w==="function"?w(root):w);const r=await runGuard({argv:argv(root,args),exec:x.exec,fetchFn:x.fetchFn,...opts});return await fn(r,x.calls,root);}
 finally{rmSync(root,{recursive:true,force:true});}
}
test("R3 C1AR2-04: skip-worktree, assume-unchanged e bytes divergentes com status limpo são recusados antes da Cloudflare",async()=>{
 const path="web/ui/worker/f11-prod-release-gate.mjs";
 for(const [flags,code] of [[{[path]:"S"},"GIT_SKIP_WORKTREE"],[{[path]:"h"},"GIT_ASSUME_UNCHANGED"],[{[path]:"M"},"GIT_INDICE_INESPERADO"]]){
  await guarded((r,calls)=>{assert.equal(r.erro.codigo,code);assert.equal(r.resultado,"RECUSADO");assert.equal(wranglerCalls(calls).length,0);},{w:{flags}});
 }
});
test("R3 C1AR2-04: arquivo do Worker alterado depois do world (status limpo) e durante dry-run/publicação",async()=>{
 const path=join("web","ui","worker","f11-prod-release-gate.mjs");
 const root=fixture();
 try{
  const x=world(root);writeFileSync(join(root,path),'const F11_GATE_MODE="ENCERRADO";\n// alterado\n');
  // O git simulado responde status limpo; o lançador relê o disco e compara com a árvore do SHA.
  const r=await runGuard({argv:argv(root),exec:x.exec,fetchFn:x.fetchFn});
  assert.equal(r.erro.codigo,"GIT_ARQUIVO_DIVERGENTE");assert.deepEqual(r.erro.detalhe,["web/ui/worker/f11-prod-release-gate.mjs"]);assert.equal(wranglerCalls(x.calls).length,0);
 }finally{rmSync(root,{recursive:true,force:true});}
 await guarded((r,calls)=>{assert.equal(r.erro.codigo,"BUILD_ALTERADO");assert.equal(r.erro.detalhe.causa,"GIT_ARQUIVO_DIVERGENTE");
  assert.equal(publishCalls(calls).length,0);assert.equal(r.possivelAlteracao,false);assert.equal(r.resultado,"RECUSADO");},
  {w:root=>({onDry:()=>writeFileSync(join(root,path),'const F11_GATE_MODE="ENCERRADO";//x\n')})});
 await guarded((r,calls)=>{assert.equal(r.erro.codigo,"POS_DEPLOY_ARVORE_ALTERADA");assert.equal(publishCalls(calls).length,1);
  assert.equal(r.possivelAlteracao,true);assert.equal(r.resultado,"POS_DEPLOY_FALHOU");},
  {w:root=>({onPublish:()=>writeFileSync(join(root,path),'const F11_GATE_MODE="ENCERRADO";//y\n')})});
});
test("R3 C1AR2-08: estados distintos para recusa, publicação iniciada sem retorno e falha pós-deploy",async()=>{
 await guarded((r,calls,root)=>{
  assert.equal(r.resultado,"DEPLOY_ESTADO_INCERTO");assert.equal(r.fase,"DEPLOY_INICIADO");assert.equal(r.possivelAlteracao,true);assert.ok(r.deployIniciado);
  assert.equal(r.erro.codigo,"FALHA_INESPERADA");assert.equal(publishCalls(calls).length,1);
  const files=readdirSync(join(root,"saida"));assert.equal(files.filter(f=>f.startsWith("tentativa-")).length,1);
  const t=JSON.parse(readFileSync(join(root,"saida",files.find(f=>f.startsWith("tentativa-"))),"utf8"));
  assert.equal(t.commit,HEAD);assert.equal(t.versaoAnterior,"aaaaaaaa-0000-4000-8000-000000000001");
 },{w:{publishThrows:true}});
 await guarded(r=>{assert.equal(r.resultado,"POS_DEPLOY_FALHOU");assert.equal(r.fase,"POS_DEPLOY");assert.equal(r.erro.codigo,"POS_DEPLOY_BINDINGS_DIVERGENTES");assert.equal(r.possivelAlteracao,true);},
  {w:{postBroken:true}});
 await guarded(r=>{assert.equal(r.resultado,"RECUSADO");assert.equal(r.possivelAlteracao,false);assert.equal(r.deployIniciado,undefined);},{w:{account:"f".repeat(32)}});
});
test("R3 C1AR2-01: relatório atômico com SHA-256, saída inválida e falha de gravação",async()=>{
 await guarded((r,calls,root)=>{
  assert.equal(r.resultado,"DEPLOY_APROVADO");assert.equal(r.gravacao.ok,true);
  const files=readdirSync(join(root,"saida"));
  assert.deepEqual(files.filter(f=>f.startsWith(".")),[],"nenhum temporário remanescente");
  const rep=files.filter(f=>f.startsWith("prod-deploy-"));assert.equal(rep.length,1);assert.match(rep[0],REPORT_NAME);
  const bytes=readFileSync(join(root,"saida",rep[0]));
  assert.equal(sha256(bytes),r.gravacao.sha256);assert.equal(r.gravacao.caminho,join(root,"saida",rep[0]));
  assert.deepEqual(JSON.parse(bytes),JSON.parse(JSON.stringify(r)));
 });
 // Saída que é um arquivo: recusa antes de qualquer comando (nem git), relatório não gravado.
 const root=fixture();
 try{
  writeFileSync(join(root,"arquivo"),"x");
  const x=world(root);const r=await runGuard({argv:argv(root,{saida:join(root,"arquivo","sub")}),exec:x.exec,fetchFn:x.fetchFn});
  assert.equal(r.erro.codigo,"SAIDA_INVALIDA");assert.equal(x.calls.length,0);assert.equal(r.gravacao.ok,false);assert.equal(r.gravacao.codigo,"RELATORIO_NAO_GRAVADO");
 }finally{rmSync(root,{recursive:true,force:true});}
 // Falha na gravação final depois da publicação: possível alteração preservada, gravação reprovada.
 const failing=(dir,name,bytes)=>{if(name.startsWith("prod-deploy-"))throw Object.assign(Error("disco cheio"),{code:"ENOSPC"});return {arquivo:name};};
 await guarded(r=>{assert.equal(r.resultado,"DEPLOY_APROVADO");assert.equal(r.possivelAlteracao,true);assert.equal(r.gravacao.ok,false);assert.equal(r.gravacao.detalhe,"ENOSPC");},{opts:{writeFile:failing}});
 // Sem registro da tentativa não há publicação.
 const noAttempt=(dir,name)=>{throw Object.assign(Error("negado"),{code:"EACCES"});};
 await guarded((r,calls)=>{assert.equal(r.erro.codigo,"TENTATIVA_NAO_REGISTRADA");assert.equal(publishCalls(calls).length,0);assert.equal(r.possivelAlteracao,false);},{opts:{writeFile:noAttempt}});
});
test("R3 C1AR2-03/02: ambiente do Wrangler por allowlist (26 variáveis sintéticas) e --env-file vazio fora do repositório",async()=>{
 assert.ok(Object.keys(SECRETS).length>=22);
 const base={PATH:"/bin",HOME:"/home/x",APPDATA:"C:/x",XDG_CONFIG_HOME:"/home/x/.config",...SECRETS};
 const env=wranglerEnv(base,POLICY);
 for(const k of Object.keys(SECRETS))assert.ok(!Object.hasOwn(env,k),k);
 for(const k of Object.keys(env))assert.ok(ALLOWED.has(k.toUpperCase()),k);
 assert.equal(env.HOME,"/home/x");assert.equal(env.CLOUDFLARE_ACCOUNT_ID,POLICY.contaCloudflare);
 assert.equal(wranglerEnv({Path:"C:/w",gh_token:"x"},POLICY).Path,"C:/w");assert.equal(wranglerEnv({gh_token:"x"},POLICY).gh_token,undefined);
 await guarded((r,calls,root)=>{
  assert.equal(r.resultado,"DEPLOY_APROVADO",JSON.stringify(r.erro));
  const wc=wranglerCalls(calls);assert.ok(wc.length>=6);
  for(const c of wc){
   for(const k of Object.keys(c.opts.env))assert.ok(ALLOWED.has(k.toUpperCase()),k);
   const f=c.args[c.args.indexOf("--env-file")+1];
   assert.ok(c.args.includes("--env-file")&&f&&!f.startsWith(root),"env-file fora do repositório");
   assert.equal(c.opts.cwd,root);
  }
  assert.equal(existsSync(wc[0].args[wc[0].args.indexOf("--env-file")+1]),false,"diretório temporário removido ao final");
 },{opts:{env:{...base}}});
 // Arquivo de ambiente alterado no meio do caminho: recusa antes da próxima chamada.
 await guarded((r,calls)=>{assert.equal(r.erro.codigo,"ENV_FILE_ALTERADO");assert.equal(publishCalls(calls).length,0);assert.equal(wranglerCalls(calls).length,1);},
  {w:{onWhoami:args=>writeFileSync(args[args.indexOf("--env-file")+1],"CLOUDFLARE_API_TOKEN=SYNTH\n")}});
});
test("R3 C1AR2-06: sinal registrado interrompe no próximo ponto seguro sem nunca virar recusa após a publicação",async()=>{
 let sig=null;
 await guarded((r,calls)=>{assert.equal(r.erro.codigo,"INTERROMPIDO_POR_SINAL");assert.equal(r.resultado,"RECUSADO");assert.equal(publishCalls(calls).length,0);},
  {opts:{interrupted:()=>"SIGINT"}});
 await guarded((r,calls)=>{
  assert.equal(r.erro.codigo,"INTERROMPIDO_POR_SINAL");assert.equal(r.erro.detalhe,"SIGTERM");assert.equal(r.resultado,"POS_DEPLOY_FALHOU");assert.equal(r.possivelAlteracao,true);
  assert.equal(publishCalls(calls).length,1);
  const after=calls.slice(calls.indexOf(publishCalls(calls)[0])+1).filter(c=>c.cmd!=="git");assert.equal(after.length,0,"nenhuma chamada depois do sinal");
 },{w:{onPublish:()=>{sig="SIGTERM";}},opts:{interrupted:()=>sig}});
});
test("C1A-R4 C1AR3-01: perfil geral recusa entrada de build fora do índice (inclusive ignorada) antes de qualquer Wrangler e na janela do dry-run",async()=>{
 for(const p of ["web/ui/public/sintetico.html","web/ui/public/sintetico.db","web/ui/public/.oculto","web/ui/.env.production","web/ui/src/novo.ts"]){
  const {r,calls}=await refused("GIT_FONTE_NAO_VERSIONADA",{w:{untracked:["node_modules/","web/ui/dist/",p]}});
  assert.deepEqual(r.erro.detalhe,[p]);assert.equal(r.possivelAlteracao,false);assert.equal(r.fase,"PRE_DEPLOY");
  assert.equal(calls.filter(c=>c.cmd!=="git").length,0,"nenhuma chamada ao Wrangler");
 }
 const untracked=["node_modules/","web/ui/dist/"];
 const {r,calls}=await refused("BUILD_ALTERADO",{w:{untracked,onDry:()=>untracked.push("web/ui/public/janela.html")}});
 assert.equal(r.erro.detalhe.causa,"GIT_FONTE_NAO_VERSIONADA");assert.deepEqual(r.erro.detalhe.arquivos,["web/ui/public/janela.html"]);
 assert.equal(r.possivelAlteracao,false);assert.equal(anyDeploy(calls).length,1,"somente o dry-run");
});
