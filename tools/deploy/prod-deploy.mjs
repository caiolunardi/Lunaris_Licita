#!/usr/bin/env node
// Procedimento OFICIAL e fail-closed de publicacao do Worker produtivo `lunaris-licita` (R157).
//
// Modos: preflight (somente leitura) | dry-run (bundle local, sem publicar) | deploy (publica, exige
// confirmacao textual). Qualquer identificacao ausente, divergente ou ambigua interrompe ANTES de
// qualquer chamada `wrangler deploy`. O Wrangler e sempre chamado com --config ABSOLUTO, --name
// explicito, cwd = raiz do repositorio e CLOUDFLARE_ACCOUNT_ID fixado pela politica; o diretorio de
// trabalho de quem chama nunca e usado para localizar configuracao.
//
// Limite (documentado): esta protecao controla SOMENTE este procedimento. Ela nao impede que alguem
// com credenciais administrativas execute `wrangler` diretamente ou altere o painel Cloudflare.
//
// Relatorio sanitizado: nunca grava valores de secrets nem de variaveis que nao sejam flags publicas
// listadas na politica (ex.: DRIVE_PICKER_API_KEY nunca e registrada, so nome e tipo).
import {readFileSync,writeFileSync,mkdirSync,existsSync,realpathSync,mkdtempSync,readdirSync,rmSync,statSync} from "node:fs";
import {join,resolve,isAbsolute,relative,sep} from "node:path";
import {execFileSync} from "node:child_process";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {verifyProvenance} from "./build-provenance.mjs";

export class GuardError extends Error{constructor(code,detail){super(code);this.code=code;this.detail=detail;}}
const fail=(code,detail)=>{throw new GuardError(code,detail);};

export function stripJsonc(text){
 let out="",i=0,inStr=false;
 while(i<text.length){
  const c=text[i],n=text[i+1];
  if(inStr){out+=c;if(c==="\\"){out+=n??"";i+=2;continue;}if(c==='"')inStr=false;i++;continue;}
  if(c==='"'){inStr=true;out+=c;i++;continue;}
  if(c==="/"&&n==="/"){while(i<text.length&&text[i]!=="\n")i++;continue;}
  if(c==="/"&&n==="*"){i+=2;while(i<text.length&&!(text[i]==="*"&&text[i+1]==="/"))i++;i+=2;continue;}
  out+=c;i++;
 }
 return out.replace(/,(\s*[}\]])/g,"$1");
}
export function parseArgs(argv){
 const a={};
 for(let i=0;i<argv.length;i++){
  const k=argv[i];if(!k.startsWith("--"))fail("ARGUMENTO_INVALIDO",k);
  const v=argv[i+1];if(v===undefined||v.startsWith("--"))fail("ARGUMENTO_SEM_VALOR",k);
  if(Object.hasOwn(a,k.slice(2)))fail("ARGUMENTO_DUPLICADO",k);
  a[k.slice(2)]=v;i++;
 }
 return a;
}
const norm=p=>{try{return realpathSync(p);}catch{return null;}};
const samePath=(a,b)=>{const x=norm(a),y=norm(b);if(!x||!y)return false;
 return process.platform==="win32"?x.toLowerCase()===y.toLowerCase():x===y;};
function remoteId(url){
 const m=/github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/i.exec(String(url||"").trim());
 return m?("github.com/"+m[1]+"/"+m[2]).toLowerCase():null;
}
function jsonOut(text,code){try{return JSON.parse(text);}catch{fail(code);}}
// Saneia uma versao do Worker: nomes/tipos sempre; valor so de flags publicas da politica.
export function sanitizeBindings(bindings,policy){
 const pub=new Set([...Object.keys(policy.valoresPublicosEsperados),...Object.keys(policy.flagsDeDeploy)]);
 return (bindings||[]).map(b=>({name:b.name,type:b.type,...(b.type==="plain_text"&&pub.has(b.name)?{valor:b.text}:{}),
  ...(b.type==="d1"?{d1Uuid:b.id||b.database_id||null}:{})})).sort((x,y)=>x.name.localeCompare(y.name));
}
export function checkBindings(bindings,policy,{exigirFlagsDeDeploy}){
 const byName=new Map((bindings||[]).map(b=>[b.name,b]));
 const erros=[];
 if((bindings||[]).length!==byName.size)erros.push("bindings_duplicados");
 for(const [n,t] of Object.entries(policy.bindingsObrigatorios)){
  const b=byName.get(n);if(!b)erros.push("ausente:"+n);else if(b.type!==t)erros.push("tipo:"+n);
 }
 for(const [n,v] of Object.entries(policy.valoresPublicosEsperados))
  if(byName.get(n)?.text!==v)erros.push("valor:"+n);
 for(const [n,v] of Object.entries(policy.flagsDeDeploy)){
  const b=byName.get(n);
  if(exigirFlagsDeDeploy){if(!b||b.type!=="plain_text"||b.text!==v)erros.push("flag_deploy:"+n);}
  else if(b&&(b.type!=="plain_text"||b.text!==v))erros.push("flag_deploy_divergente:"+n);
 }
 // R158: bindings de e-mail introduzidos — opcionais antes (versão ativa antiga), obrigatórios após o
 // deploy e, se presentes, sempre com tipo/valor exatos da política.
 const em=policy.emailNotificacoes;
 if(em)for(const [n,t] of Object.entries(em.bindingsIntroduzidos||{})){
  const b=byName.get(n);
  if(!b){if(exigirFlagsDeDeploy)erros.push("ausente:"+n);continue;}
  if(b.type!==t)erros.push("tipo:"+n);
  else if(t==="plain_text"&&b.text!==em.valores?.[n])erros.push("valor:"+n);
 }
 for(const b of bindings||[]){
  if(policy.bindingsProibidos.includes(b.name))erros.push("proibido:"+b.name);
  if(policy.prefixosProibidos.some(p=>b.name.startsWith(p)))erros.push("proibido:"+b.name);
  if(policy.tiposProibidos.includes(b.type))erros.push("tipo_proibido:"+b.name);
 }
 const db=byName.get(policy.d1.binding);
 if(db&&(db.id||db.database_id)&&(db.id||db.database_id)!==policy.d1.uuid)erros.push("d1_binding_divergente");
 return erros;
}
export function checkConfig(cfg,policy){
 const e=[];
 if(cfg.name!==policy.worker)e.push("nome_worker");
 if(cfg.main!=="./web/ui/worker/index.mjs")e.push("main");
 if(cfg.workers_dev!==false)e.push("workers_dev");
 if(cfg.preview_urls!==false)e.push("preview_urls");
 if(cfg.keep_vars!==true)e.push("keep_vars");
 if(cfg.limits?.cpu_ms!==policy.cpuMs)e.push("cpu_ms");
 if(cfg.assets?.binding!=="ASSETS")e.push("assets");
 const d=cfg.d1_databases||[];
 if(d.length!==1||d[0].binding!==policy.d1.binding||d[0].database_name!==policy.d1.nome||d[0].database_id!==policy.d1.uuid)e.push("d1");
 if(cfg.vars?.APP_ORIGIN!==policy.dominio)e.push("app_origin");
 const em=policy.emailNotificacoes,same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 for(const k of ["env","triggers","routes","route","r2_buckets","services","queues","durable_objects","send_email","kv_namespaces"]){
  if(cfg[k]===undefined)continue;
  // R158: somente o cron e o binding de e-mail EXATOS da política são aceitos.
  if(k==="triggers"&&em&&same(cfg.triggers,em.triggers))continue;
  if(k==="send_email"&&em&&same(cfg.send_email,em.sendEmail))continue;
  e.push("chave_nao_permitida:"+k);
 }
 for(const [k,v] of Object.entries(em?.valores||{}))
  if(cfg.vars?.[k]!==undefined&&cfg.vars[k]!==v)e.push("var_email_divergente:"+k);
 if(cfg.account_id!==undefined&&cfg.account_id!==policy.contaCloudflare)e.push("account_id");
 for(const k of Object.keys(cfg.vars||{})){
  if(policy.bindingsProibidos.includes(k)||policy.prefixosProibidos.some(p=>k.startsWith(p)))e.push("var_proibida:"+k);
 }
 return e;
}
// Execucao injetavel (testes provam que nenhum `wrangler deploy` real e chamado nas recusas).
export function defaultExec(cmd,args,opts){
 return execFileSync(cmd,args,{encoding:"utf8",stdio:["ignore","pipe","pipe"],maxBuffer:64*1024*1024,...opts});
}
export async function runGuard({argv,exec=defaultExec,fetchFn=fetch,env=process.env,now=()=>new Date(),log=()=>{}}){
 const report={formato:"lunaris-prod-deploy-1",inicio:now().toISOString(),checks:[],resultado:"RECUSADO"};
 const ok=(id,detail={})=>{report.checks.push({id,ok:true,...detail});log(id,"OK");};
 let saida=null;
 try{
  const a=parseArgs(argv);
  const modo=a.modo;report.modo=modo||null;
  if(!["preflight","dry-run","deploy"].includes(modo))fail("MODO_INVALIDO");
  for(const k of ["repo","config","worker","commit","saida"])if(!a[k])fail("PARAMETRO_OBRIGATORIO_AUSENTE",k);
  if(!isAbsolute(a.repo)||!isAbsolute(a.config)||!isAbsolute(a.saida))fail("CAMINHO_NAO_ABSOLUTO");
  saida=a.saida;
  const repo=norm(a.repo);if(!repo)fail("REPO_INEXISTENTE");
  // G1 raiz absoluta do repositorio = toplevel do git (antes de ler qualquer arquivo do repo)
  const git=(...g)=>exec("git",["-C",repo,...g],{cwd:repo}).trim();
  const top=git("rev-parse","--show-toplevel");
  if(!samePath(top,repo))fail("REPO_NAO_E_RAIZ");
  const policyPath=join(repo,"tools","deploy","prod-deploy-policy.json");
  if(!existsSync(policyPath))fail("POLITICA_AUSENTE");
  const policy=JSON.parse(readFileSync(policyPath,"utf8"));
  for(const k of ["repositorio","worker","contaCloudflare","d1","dominio","modoF11","configRelativa","bindingsObrigatorios"])
   if(!policy[k])fail("POLITICA_INCOMPLETA",k);
  ok("G1_raiz_repositorio");
  // G2 identidade do repositorio
  if(remoteId(git("remote","get-url","origin"))!==policy.repositorio.toLowerCase())fail("REPOSITORIO_DIVERGENTE");
  ok("G2_identidade_repositorio",{repositorio:policy.repositorio});
  // G3 branch autorizada, commit esperado e arvore limpa
  const branch=git("rev-parse","--abbrev-ref","HEAD");
  const c1a=a.perfil==="corrigir-c1a";
  if(a.perfil!==undefined&&!c1a)fail("PERFIL_INVALIDO");
  if(c1a&&(branch!=="main"||modo!=="deploy"||!(/^[a-f0-9]{40}$/.test(a.commit))))fail("C1A_MAIN_SHA");
  if(!policy.branchesAutorizadas.includes(branch))fail("BRANCH_NAO_AUTORIZADA",branch);
  const head=git("rev-parse","HEAD");
  if(!/^[0-9a-f]{7,40}$/.test(a.commit)||!head.startsWith(a.commit))fail("COMMIT_INESPERADO");
  if(git("status","--porcelain","--untracked-files=no")!=="")fail("ARVORE_COM_ALTERACOES");
  report.branch=branch;report.commit=head;
  ok("G3_branch_commit",{branch,commit:head});
  // G4 configuracao: caminho absoluto exato da politica, nunca a de laboratorio
  const expectedCfg=join(repo,policy.configRelativa);
  const rel=relative(repo,norm(a.config)||a.config).split(sep).join("/");
  if((policy.configsProibidas||[]).includes(rel))fail("CONFIG_DE_LABORATORIO",rel);
  if(!samePath(a.config,expectedCfg))fail("CONFIG_INCORRETA",rel);
  const cfg=JSON.parse(stripJsonc(readFileSync(expectedCfg,"utf8")));
  const ce=checkConfig(cfg,policy);if(ce.length)fail("CONFIG_INVALIDA",ce);
  if(a.worker!==policy.worker||cfg.name!==a.worker)fail("WORKER_DIVERGENTE");
  ok("G4_config_absoluta",{config:policy.configRelativa,worker:policy.worker});
  // G5 F11 ENCERRADO no codigo que sera construido
  const gate=readFileSync(join(repo,policy.arquivoTravaF11),"utf8");
  const modes=[...gate.matchAll(/const F11_GATE_MODE="([A-Z0-9_]+)";/g)].map(m=>m[1]);
  if(modes.length!==1||modes[0]!==policy.modoF11)fail("F11_NAO_ENCERRADA",modes);
  ok("G5_f11_encerrada");
  // G5b (R159): a interface publicada sai de web/ui/dist/client, que NÃO é versionado nem
  // reconstruído pelo deploy. Em 27/11 um deploy levou Worker novo com interface antiga.
  // Exige build posterior ao último commit que tocou web/ui (ou o próprio wrangler.jsonc).
  const assetsIndex=join(repo,"web","ui","dist","client","index.html");
  if(!existsSync(assetsIndex))fail("ASSETS_AUSENTES");
  const uiCommit=Number(git("log","-1","--format=%ct","--","web/ui"))*1000;
  if(!Number.isFinite(uiCommit)||uiCommit<=0)fail("ASSETS_SEM_REFERENCIA");
  if(statSync(assetsIndex).mtimeMs<uiCommit)fail("ASSETS_DESATUALIZADOS");
  ok("G5b_assets_atualizados");
  // G5c (R159C): manifesto de proveniência do build = commit autorizado, árvore limpa,
  // mesmas dependências/configuração e exatamente os bytes que serão publicados.
  const prov=verifyProvenance(repo,head);
  if(prov)fail(prov);
  ok("G5c_proveniencia_build");
  let c1aCtx=null,pilot=null;
  if(c1a){
   if(existsSync(join(repo,".git","licita-c1a-publicacao-iniciada")))fail("C1A_PUBLICACAO_JA_INICIADA");
   const {prepareC1a}=await import("../extension/pilot/c1a-production.mjs");
   c1aCtx=prepareC1a({commit:head,git,env,api:path=>jsonOut(exec("gh",["api",path],{cwd:repo,env}),"C1A_CI_API")});
   ok("C1A_evidencias_CI",{ciRunId:c1aCtx.evidence.ciRunId,probeSha256:c1aCtx.evidence.probeSha256,reviewSha256:c1aCtx.evidence.reviewSha256});
  }
  // Wrangler: binario do proprio repo, config absoluta, conta fixada.
  const wranglerJs=c1a?join(repo,"web","ui","node_modules","wrangler","bin","wrangler.js"):join(repo,"node_modules","wrangler","bin","wrangler.js");
  if(!existsSync(wranglerJs))fail("WRANGLER_AUSENTE");
  const wenv={...env,CLOUDFLARE_ACCOUNT_ID:policy.contaCloudflare,CI:"1",WRANGLER_SEND_METRICS:"false"};
  if(c1a){for(const k of Object.keys(wenv))if(/^(CF_|CLOUDFLARE_|LICITA_|WRANGLER_)/i.test(k))delete wenv[k];Object.assign(wenv,{CLOUDFLARE_ACCOUNT_ID:policy.contaCloudflare,WRANGLER_SEND_METRICS:"false",CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV:"false",NO_COLOR:"1"});}
  const wr=(...w)=>exec(process.execPath,[wranglerJs,...w,...(c1a&&!w.includes("--config")?["--config",expectedCfg]:[])],{cwd:repo,env:wenv,...(c1a?{timeout:420000}:{})});
  // G6 conta Cloudflare
  const who=jsonOut(wr("whoami","--json"),"WHOAMI_ILEGIVEL");
  const accs=(who.accounts||[]).map(x=>x.id);
  if(!accs.includes(policy.contaCloudflare))fail("CONTA_CLOUDFLARE_INCORRETA");
  ok("G6_conta_cloudflare");
  // G7 D1 produtivo
  const d1=jsonOut(wr("d1","info",policy.d1.nome,"--json"),"D1_ILEGIVEL");
  if(d1.uuid!==policy.d1.uuid)fail("D1_DIVERGENTE");
  ok("G7_d1_produtivo",{d1:policy.d1.nome});
  // G8 Worker existente (o procedimento nunca cria Worker) e versao ativa registrada para rollback
  let deps;
  try{deps=jsonOut(wr("deployments","list","--name",policy.worker,"--json"),"DEPLOYMENTS_ILEGIVEIS");}
  catch(e){if(e instanceof GuardError)throw e;fail("WORKER_INEXISTENTE");}
  if(!Array.isArray(deps)||deps.length===0)fail("WORKER_INEXISTENTE");
  const last=deps[deps.length-1];
  if(!last?.versions||last.versions.length!==1||last.versions[0].percentage!==100)fail("DEPLOY_ATIVO_AMBIGUO");
  const anterior=last.versions[0].version_id;report.versaoAnterior=anterior;
  ok("G8_worker_existente",{versaoAnterior:anterior});
  // G9 bindings, flags criticas e CPU da versao ativa
  const ver=jsonOut(wr("versions","view",anterior,"--name",policy.worker,"--json"),"VERSAO_ILEGIVEL");
  const be=checkBindings(ver.resources?.bindings,policy,{exigirFlagsDeDeploy:false});
  if(ver.resources?.script_runtime?.limits?.cpu_ms!==policy.cpuMs)be.push("cpu_ms_ativo");
  if(be.length)fail("BINDINGS_DIVERGENTES",be);
  report.bindingsAntes=sanitizeBindings(ver.resources.bindings,policy);
  ok("G9_bindings_flags");
  if(modo==="deploy"&&!c1a&&ver.resources?.bindings?.some(b=>b.name.startsWith("LICITA_PILOT_")))fail("PILOTO_EXIGE_PERFIL_PROTEGIDO");
  // G10 dominio produtivo protegido por Access
  let r;try{r=await fetchFn(policy.dominio+"/",{redirect:"manual"});}catch{fail("DOMINIO_INDISPONIVEL");}
  const loc=r.headers?.get?.("location")||"";
  let host="";try{host=new URL(loc,policy.dominio).host;}catch{}
  if(![301,302,303,307].includes(r.status)||!host.endsWith(policy.accessHost))fail("DOMINIO_SEM_ACCESS");
  ok("G10_dominio_access");
  if(c1a){const {preparePilot}=await import("../extension/pilot/c1a-production.mjs");pilot=await preparePilot({wr,policy,prior:ver,active:anterior,deployments:deps,ctx:c1aCtx,send:fetchFn,repo,env});ok("C1A_backup_M023_pins");}
  if(modo==="preflight"){report.resultado="PREFLIGHT_APROVADO";return report;}
  // Dry-run: bundle local com a MESMA config absoluta e --name explicito.
  const vars=Object.entries(policy.flagsDeDeploy).flatMap(([k,v])=>["--var",k+":"+v]);
  const out=mkdtempSync(join(tmpdir(),"lunaris-prod-dry-"));
  try{
   const dry=wr("deploy","--config",expectedCfg,"--name",policy.worker,"--dry-run","--outdir",out,...(c1a?["--keep-vars",...vars]:[]));
   if(!/env\.DB \(lunaris-licita-prod\)/.test(dry))fail("DRY_RUN_SEM_D1_PRODUTIVO");
   const bundle=readdirSync(out).filter(f=>f.endsWith(".js")).map(f=>readFileSync(join(out,f),"utf8")).join("\n");
   const bm=[...bundle.matchAll(/F11_GATE_MODE\s*=\s*"([A-Z0-9_]+)"/g)].map(m=>m[1]);
   if(bm.length<1||bm.some(m=>m!==policy.modoF11))fail("BUNDLE_F11_NAO_ENCERRADA");
  }finally{rmSync(out,{recursive:true,force:true});}
  ok("G11_dry_run");
  if(modo==="dry-run"){report.resultado="DRY_RUN_APROVADO";return report;}
  // Deploy: confirmacao textual exata.
  if(a.confirmar!=="PUBLICAR "+policy.worker+" "+(c1a?head:head.slice(0,7)))fail("CONFIRMACAO_AUSENTE_OU_INCORRETA");
  const msg=("deploy protegido "+(c1a?head:head.slice(0,7))+" "+(a.mensagem||"")).slice(0,100);
  if(c1a){ok("C1A_reconferencia",await pilot.verify());if(verifyProvenance(repo,head)||git("rev-parse","HEAD")!==head||git("status","--porcelain","--untracked-files=no"))fail("C1A_BUILD_ALTERADO");
   const marker=join(repo,".git","licita-c1a-publicacao-iniciada");
   try{writeFileSync(marker,head+"\n",{flag:"wx"});}catch{fail("C1A_PUBLICACAO_JA_INICIADA");}
  }
  report.deployIniciado=now().toISOString();
  const dep=wr("deploy","--config",expectedCfg,"--name",policy.worker,"--message",msg,...(c1a?["--keep-vars"]:[]),...vars);
  const vid=/Current Version ID:\s*([0-9a-f-]{36})/.exec(dep)?.[1]||null;
  // Pos-deploy: versao ativa nova a 100% com bindings conforme a politica (inclui flags de deploy).
  const deps2=jsonOut(wr("deployments","list","--name",policy.worker,"--json"),"DEPLOYMENTS_ILEGIVEIS");
  const act=deps2[deps2.length-1]?.versions||[];
  report.versaoNova=act[0]?.version_id||null;
  if(act.length!==1||act[0].percentage!==100||!vid||act[0].version_id!==vid||(c1a&&vid===anterior))fail("POS_DEPLOY_VERSAO_AMBIGUA");
  const v2=jsonOut(wr("versions","view",vid,"--name",policy.worker,"--json"),"VERSAO_ILEGIVEL");
  const be2=checkBindings(v2.resources?.bindings,policy,{exigirFlagsDeDeploy:true});
  if(v2.resources?.script_runtime?.limits?.cpu_ms!==policy.cpuMs)be2.push("cpu_ms");
  report.bindingsDepois=sanitizeBindings(v2.resources?.bindings,policy);
  if(be2.length)fail("POS_DEPLOY_BINDINGS_DIVERGENTES",be2);
  if(c1a){await pilot.post(v2,vid);ok("C1A_pos_piloto");}
  ok("G12_pos_deploy",{versaoNova:vid,rollback:"wrangler rollback "+anterior+" --name "+policy.worker+" (nao reverte o banco)"});
  report.resultado="DEPLOY_APROVADO";
  return report;
 }catch(e){
  if(!(e instanceof GuardError))report.erro={codigo:/^(C1A_|[A-Z_]{3,80}$)/.test(String(e?.message||""))&&/^[A-Z0-9_]+$/.test(e.message)?e.message:"FALHA_INESPERADA",detalhe:null};
  else report.erro={codigo:e.code,detalhe:e.detail??null};
  return report;
 }finally{
  report.fim=now().toISOString();
  if(saida){try{mkdirSync(saida,{recursive:true});writeFileSync(join(saida,"prod-deploy-"+report.inicio.replace(/[:.]/g,"")+".json"),
   JSON.stringify(report,null,1));}catch{}}
 }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const r=await runGuard({argv:process.argv.slice(2),log:(id,s)=>console.error(id+" "+s)});
 console.log(JSON.stringify({resultado:r.resultado,modo:r.modo,erro:r.erro||null,versaoAnterior:r.versaoAnterior||null,versaoNova:r.versaoNova||null,commit:r.commit||null}));
 process.exitCode=/APROVADO$/.test(r.resultado)?0:1;
}
