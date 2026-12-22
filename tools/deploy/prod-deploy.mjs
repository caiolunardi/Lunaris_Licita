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
//
// C1A-R3: relatorio gravado de forma atomica (temporario no mesmo diretorio -> fsync -> rename ->
// releitura com SHA-256), diretorio de saida validado ANTES de qualquer operacao, registro da
// tentativa antes da publicacao, ambiente do Wrangler por allowlist explicita (nunca copia de
// process.env), `--env-file` vazio fora do repositorio em toda chamada Wrangler (o Wrangler 4 carrega
// .env/.env.local do cwd), integridade Git contra a arvore do SHA aprovado (sem confiar em `git
// status`) antes do dry-run, antes e depois da publicacao, e sinais registrados com parada no
// proximo ponto seguro (C1A-R4: o Ctrl+C do terminal tambem chega ao Wrangler, que pode abortar uma
// publicacao em curso; o estado fica incerto e exige conciliacao). C1A-R4: a integridade Git cobre o
// checkout inteiro (arquivos nao versionados e ignorados, nao so o codigo do Worker). Resultados: RECUSADO (nenhuma publicacao iniciada), DEPLOY_ESTADO_INCERTO
// (publicacao iniciada sem retorno confiavel), POS_DEPLOY_FALHOU (publicou, verificacao reprovou ou
// nao concluiu) e *_APROVADO. RECUSADO nunca e usado depois que uma alteracao remota foi possivel.
import {readFileSync,writeFileSync,mkdirSync,existsSync,realpathSync,mkdtempSync,readdirSync,rmSync,statSync,
 lstatSync,openSync,writeSync,fsyncSync,closeSync,renameSync,unlinkSync} from "node:fs";
import {join,resolve,isAbsolute,relative,sep} from "node:path";
import {execFileSync} from "node:child_process";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {createHash,randomBytes} from "node:crypto";
import {verifyProvenance} from "./build-provenance.mjs";
import {verifyGitIntegrity,treeOf} from "./git-integrity.mjs";
import {sanitizeBindings,checkBindings,checkConfig} from "./prod-validation.mjs";
export {sanitizeBindings,checkBindings,checkConfig} from "./prod-validation.mjs";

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
// Execucao injetavel (testes provam que nenhum `wrangler deploy` real e chamado nas recusas).
export function defaultExec(cmd,args,opts){
 return execFileSync(cmd,args,{encoding:"utf8",stdio:["ignore","pipe","pipe"],maxBuffer:64*1024*1024,...opts});
}
export const sha256=b=>createHash("sha256").update(b).digest("hex");
export const REPORT_FORMAT="lunaris-prod-deploy-1",ATTEMPT_FORMAT="lunaris-prod-deploy-tentativa-1";
export const REPORT_NAME=/^prod-deploy-\d{4}-\d{2}-\d{2}T\d{9}Z-[0-9a-f]{8}\.json$/;
export const APPROVED=new Set(["PREFLIGHT_APROVADO","DRY_RUN_APROVADO","DEPLOY_APROVADO"]);
/** Diretorio de saida: absoluto, diretorio regular (nao link) e gravavel, provado com fsync. */
export function prepareOutputDir(dir){
 if(typeof dir!=="string"||!isAbsolute(dir))throw new GuardError("CAMINHO_NAO_ABSOLUTO");
 mkdirSync(dir,{recursive:true});
 const st=lstatSync(dir);
 if(st.isSymbolicLink()||!st.isDirectory())throw new GuardError("SAIDA_INVALIDA","nao_e_diretorio_regular");
 const probe=join(dir,".gravavel-"+randomBytes(6).toString("hex"));
 const fd=openSync(probe,"wx");
 try{writeSync(fd,"ok");fsyncSync(fd);}finally{closeSync(fd);}
 unlinkSync(probe);
 return dir;
}
/**
 * Gravacao atomica: temporario exclusivo no MESMO diretorio, escrita integral, fsync, rename para o
 * nome final (que nao pode existir), fsync do diretorio (POSIX; o Windows nao abre diretorio para
 * fsync) e releitura: o SHA-256 devolvido e o dos bytes efetivamente presentes no arquivo final.
 */
export function writeFileAtomic(dir,name,bytes){
 const final=join(dir,name),tmp=join(dir,"."+name+"."+randomBytes(6).toString("hex")+".tmp");
 if(existsSync(final))throw new GuardError("RELATORIO_JA_EXISTE",name);
 const digest=sha256(bytes);
 const fd=openSync(tmp,"wx");
 try{
  try{let off=0;while(off<bytes.length)off+=writeSync(fd,bytes,off,bytes.length-off);fsyncSync(fd);}finally{closeSync(fd);}
  renameSync(tmp,final);
 }catch(e){rmSync(tmp,{force:true});throw e;}
 if(process.platform!=="win32"){const d=openSync(dir,"r");try{fsyncSync(d);}finally{closeSync(d);}}
 const st=lstatSync(final);
 if(!st.isFile()||st.isSymbolicLink()||st.size!==bytes.length||sha256(readFileSync(final))!==digest)
  throw new GuardError("RELATORIO_DIVERGENTE_APOS_GRAVACAO",name);
 return {arquivo:name,caminho:final,sha256:digest,bytes:bytes.length};
}
/**
 * C1AR2-03: ambiente do Wrangler montado do zero. Somente estas variaveis do chamador passam
 * (comparacao sem distincao de maiusculas, como no Windows); todo o resto e descartado, inclusive
 * credenciais (GH_TOKEN, GITHUB_TOKEN, NPM_TOKEN, NODE_AUTH_TOKEN, AWS_*, OPENAI_API_KEY,
 * DATABASE_URL, SSH_AUTH_SOCK, GIT_ASKPASS), NODE_OPTIONS, proxies e qualquer CLOUDFLARE_* ou WRANGLER_*.
 * A autenticacao legitima e o login OAuth que o proprio Wrangler guarda no diretorio do usuario.
 */
export const WRANGLER_ENV_ALLOWLIST=Object.freeze({
 PATH:"localizar executaveis que o Wrangler chama (git para metadados da versao)",
 SYSTEMROOT:"Windows: bibliotecas do sistema usadas por rede e criptografia do Node",
 WINDIR:"Windows: diretorio do sistema (mesma finalidade de SYSTEMROOT)",
 TEMP:"arquivos temporarios do empacotamento",TMP:"arquivos temporarios do empacotamento",TMPDIR:"POSIX: arquivos temporarios",
 HOME:"POSIX: diretorio do usuario, onde fica o login OAuth do Wrangler",
 USERPROFILE:"Windows: diretorio do usuario (os.homedir)",HOMEDRIVE:"Windows: complemento de os.homedir",HOMEPATH:"Windows: complemento de os.homedir",
 APPDATA:"Windows: login OAuth do Wrangler em %APPDATA%\\xdg.config\\.wrangler",
 LOCALAPPDATA:"Windows: cache do Wrangler",
 XDG_CONFIG_HOME:"diretorio de configuracao alternativo onde o login OAuth do Wrangler pode estar"
});
export function wranglerEnv(env,policy){
 const out={};
 for(const [k,v] of Object.entries(env||{}))if(typeof v==="string"&&Object.hasOwn(WRANGLER_ENV_ALLOWLIST,k.toUpperCase()))out[k]=v;
 return Object.assign(out,{CLOUDFLARE_ACCOUNT_ID:policy.contaCloudflare,CI:"1",WRANGLER_SEND_METRICS:"false",
  CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV:"false",NO_COLOR:"1"});
}
/**
 * C1AR2-02: o Wrangler 4 carrega .env/.env.local do cwd quando `--env-file` nao e informado (podendo
 * reinjetar CLOUDFLARE_API_TOKEN/CLOUDFLARE_API_BASE_URL). Toda chamada recebe `--env-file` apontando
 * para um arquivo VAZIO criado aqui, em diretorio temporario exclusivo fora do repositorio.
 */
export function isolatedEnvFile(repo){
 const dir=mkdtempSync(join(tmpdir(),"lunaris-wrangler-env-"));
 const rel=relative(repo,dir);
 if(!(rel===".."||rel.startsWith(".."+sep)||isAbsolute(rel))){rmSync(dir,{recursive:true,force:true});throw new GuardError("ENV_FILE_DENTRO_DO_REPOSITORIO");}
 const file=join(dir,"vazio.env");writeFileSync(file,"",{flag:"wx"});
 return {dir,file,check(){const st=lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||st.size!==0)throw new GuardError("ENV_FILE_ALTERADO");}};
}
/**
 * Montagem de TODA chamada Wrangler (exportada para o teste com o Wrangler real em loopback):
 * binário do repositório, --config absoluto (perfil C1A), --env-file vazio conferido a cada chamada,
 * cwd = raiz do repositório e ambiente da allowlist.
 */
export function wranglerCall({wranglerJs,repo,expectedCfg,c1a,envFile,wenv}){
 return (...w)=>{envFile.check();return {file:process.execPath,
  args:[wranglerJs,...w,...(c1a&&!w.includes("--config")?["--config",expectedCfg]:[]),"--env-file",envFile.file],
  opts:{cwd:repo,env:wenv,...(c1a?{timeout:420000}:{})}};};
}
export async function runGuard({argv,exec=defaultExec,fetchFn=fetch,env=process.env,now=()=>new Date(),log=()=>{},
 interrupted=()=>null,writeFile=writeFileAtomic}){
 const report={formato:REPORT_FORMAT,inicio:now().toISOString(),checks:[],resultado:"RECUSADO",fase:"PRE_DEPLOY",possivelAlteracao:false};
 const stamp=report.inicio.replace(/[:.]/g,"")+"-"+randomBytes(4).toString("hex");
 const ok=(id,detail={})=>{report.checks.push({id,ok:true,...detail});log(id,"OK");};
 // C1AR2-06: o sinal e registrado pelo CLI; a parada ocorre no proximo ponto seguro. O lancador nao
 // interrompe uma chamada Wrangler, mas o Ctrl+C do terminal e entregue ao grupo de processos inteiro
 // (Wrangler incluido): a publicacao em curso pode ser abortada e o estado remoto fica incerto (C1AR3-02).
 const checkpoint=async()=>{await new Promise(r=>setImmediate(r));const s=interrupted();if(s)fail("INTERROMPIDO_POR_SINAL",s);};
 let saida=null,envFile=null;
 const gravacao={ok:false,codigo:"RELATORIO_NAO_GRAVADO",arquivo:null,caminho:null,sha256:null,detalhe:null};
 const body=async()=>{
  const a=parseArgs(argv);
  const modo=a.modo;report.modo=modo||null;
  if(!["preflight","dry-run","deploy"].includes(modo))fail("MODO_INVALIDO");
  for(const k of ["repo","config","worker","commit","saida"])if(!a[k])fail("PARAMETRO_OBRIGATORIO_AUSENTE",k);
  if(!isAbsolute(a.repo)||!isAbsolute(a.config)||!isAbsolute(a.saida))fail("CAMINHO_NAO_ABSOLUTO");
  // C1AR2-01: diretorio de saida criado e comprovadamente gravavel antes de qualquer operacao.
  try{prepareOutputDir(a.saida);}catch(e){fail("SAIDA_INVALIDA",e instanceof GuardError?e.detail:String(e?.code||"ERRO"));}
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
  // atualizar-piloto: main com o piloto da extensao ja ativo (sem migration). Exige a versao ativa
  // informada por inteiro (--versao-anterior, copiada do preflight geral) e preserva o piloto.
  const upd=a.perfil==="atualizar-piloto",pp=c1a||upd;
  if(a.perfil!==undefined&&!pp)fail("PERFIL_INVALIDO");
  if(!upd&&a["versao-anterior"]!==undefined)fail("ARGUMENTO_INVALIDO","--versao-anterior");
  report.perfil=pp?a.perfil:"geral";
  if(c1a&&(branch!=="main"||modo!=="deploy"||!(/^[a-f0-9]{40}$/.test(a.commit))))fail("C1A_MAIN_SHA");
  if(upd&&(branch!=="main"||modo!=="deploy"||!(/^[a-f0-9]{40}$/.test(a.commit))||
   !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(a["versao-anterior"]||"")))fail("PILOTO_MAIN_SHA_VERSAO");
  if(!policy.branchesAutorizadas.includes(branch))fail("BRANCH_NAO_AUTORIZADA",branch);
  const head=git("rev-parse","HEAD");
  if(!/^[0-9a-f]{7,40}$/.test(a.commit)||!head.startsWith(a.commit))fail("COMMIT_INESPERADO");
  if(git("status","--porcelain","--untracked-files=no")!=="")fail("ARVORE_COM_ALTERACOES");
  report.branch=branch;report.commit=head;
  ok("G3_branch_commit",{branch,commit:head});
  // G3b (C1AR2-04): indice sem skip-worktree/assume-unchanged e bytes do disco = arvore do SHA.
  const integrity=code=>{const e=verifyGitIntegrity({repo,git,commit:head});if(e)fail(code||e.codigo,code?{causa:e.codigo,arquivos:e.detalhe}:e.detalhe);};
  integrity();
  ok("G3b_integridade_git",{arvore:treeOf(git,head)});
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
  // C1A-R3: a arvore Git registrada no manifesto (quando presente; obrigatoria no perfil C1A)
  // tem de ser a do SHA aprovado.
  const provOpts={arvore:()=>treeOf(git,head),exigirArvore:pp};
  const prov=verifyProvenance(repo,head,provOpts);
  if(prov)fail(prov);
  ok("G5c_proveniencia_build");
  let c1aCtx=null,pilot=null;
  const pilotMarker=join(repo,".git",c1a?"licita-c1a-publicacao-iniciada":"licita-piloto-publicacao-"+head);
  if(c1a){
   if(existsSync(pilotMarker))fail("C1A_PUBLICACAO_JA_INICIADA");
   const {prepareC1a}=await import("../extension/pilot/c1a-production.mjs");
   c1aCtx=prepareC1a({commit:head,git,env,repo,api:path=>jsonOut(exec("gh",["api",path],{cwd:repo,env}),"C1A_CI_API")});
   ok("C1A_evidencias_CI",{ciRunId:c1aCtx.evidence.ciRunId,probeSha256:c1aCtx.evidence.probeSha256,reviewSha256:c1aCtx.evidence.reviewSha256});
  }
  if(upd){
   if(existsSync(pilotMarker))fail("PILOTO_PUBLICACAO_JA_INICIADA");
   const {preparePilotUpdate}=await import("../extension/pilot/c1a-production.mjs");
   const api=path=>{let raw;try{raw=exec("gh",["api",path],{cwd:repo,env});}catch{fail("PILOTO_CI_GH_INDISPONIVEL");}
    return jsonOut(raw,"PILOTO_CI_ILEGIVEL");};
   c1aCtx=preparePilotUpdate({commit:head,git,env,repo,api});
   ok("PILOTO_main_remota_testadores");
   ok("PILOTO_ci_main",{execucoes:c1aCtx.ci});
  }
  await checkpoint();
  // Wrangler: binario do proprio repo, config absoluta, conta fixada, ambiente por allowlist (N02:
  // credenciais do gh ficam somente no ambiente do gh) e --env-file vazio fora do repositorio.
  const wranglerJs=c1a?join(repo,"web","ui","node_modules","wrangler","bin","wrangler.js"):join(repo,"node_modules","wrangler","bin","wrangler.js");
  if(!existsSync(wranglerJs))fail("WRANGLER_AUSENTE");
  if(c1a){
   // C1AR2-05 (mitigacao parcial): versao instalada = versao do lockfile; hash do CLI no relatorio.
   const pkg=JSON.parse(readFileSync(join(repo,"web","ui","node_modules","wrangler","package.json"),"utf8"));
   const lock=JSON.parse(readFileSync(join(repo,"web","ui","package-lock.json"),"utf8"));
   if(pkg.version!==lock.packages?.["node_modules/wrangler"]?.version)fail("WRANGLER_VERSAO_DIVERGENTE");
   const cli=join(repo,"web","ui","node_modules","wrangler","wrangler-dist","cli.js");
   report.wrangler={versao:pkg.version,cliSha256:existsSync(cli)?sha256(readFileSync(cli)):null};
  }
  envFile=isolatedEnvFile(repo);
  const call=wranglerCall({wranglerJs,repo,expectedCfg,c1a:pp,envFile,wenv:wranglerEnv(env,policy)});
  const wr=(...w)=>{const c=call(...w);return exec(c.file,c.args,c.opts);};
  // G6 conta Cloudflare
  const who=jsonOut(wr("whoami","--json"),"WHOAMI_ILEGIVEL");
  const accs=(who.accounts||[]).map(x=>x.id);
  if(!accs.includes(policy.contaCloudflare))fail("CONTA_CLOUDFLARE_INCORRETA");
  ok("G6_conta_cloudflare");
  await checkpoint();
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
  if(upd&&anterior!==a["versao-anterior"])fail("PILOTO_VERSAO_ANTERIOR_DIVERGENTE",anterior);
  ok("G8_worker_existente",{versaoAnterior:anterior});
  // G9 bindings, flags criticas e CPU da versao ativa
  const ver=jsonOut(wr("versions","view",anterior,"--name",policy.worker,"--json"),"VERSAO_ILEGIVEL");
  const be=checkBindings(ver.resources?.bindings,policy,{exigirFlagsDeDeploy:false});
  if(ver.resources?.script_runtime?.limits?.cpu_ms!==policy.cpuMs)be.push("cpu_ms_ativo");
  if(be.length)fail("BINDINGS_DIVERGENTES",be);
  report.bindingsAntes=sanitizeBindings(ver.resources.bindings,policy);
  ok("G9_bindings_flags");
  if(modo==="deploy"&&!pp&&ver.resources?.bindings?.some(b=>b.name.startsWith("LICITA_PILOT_")))fail("PILOTO_EXIGE_PERFIL_PROTEGIDO");
  // G10 dominio produtivo protegido por Access
  let r;try{r=await fetchFn(policy.dominio+"/",{redirect:"manual"});}catch{fail("DOMINIO_INDISPONIVEL");}
  const loc=r.headers?.get?.("location")||"";
  let host="";try{host=new URL(loc,policy.dominio).host;}catch{host="";}
  if(![301,302,303,307].includes(r.status)||!host.endsWith(policy.accessHost))fail("DOMINIO_SEM_ACCESS");
  ok("G10_dominio_access");
  if(pp){const {preparePilot}=await import("../extension/pilot/c1a-production.mjs");
   pilot=await preparePilot({wr,policy,prior:ver,active:anterior,deployments:deps,ctx:c1aCtx,send:fetchFn,repo,env,
    mode:a.perfil,expectedActive:upd?a["versao-anterior"]:null});
   ok(c1a?"C1A_backup_M023_pins":"PILOTO_backup_M023_pins");}
  await checkpoint();
  if(modo==="preflight"){report.resultado="PREFLIGHT_APROVADO";report.fase="CONCLUIDO";return;}
  // Dry-run: bundle local com a MESMA config absoluta e --name explicito, sobre a arvore conferida.
  integrity();
  const vars=Object.entries(policy.flagsDeDeploy).flatMap(([k,v])=>["--var",k+":"+v]);
  const out=mkdtempSync(join(tmpdir(),"lunaris-prod-dry-"));
  try{
   const dry=wr("deploy","--config",expectedCfg,"--name",policy.worker,"--dry-run","--outdir",out,...(pp?["--keep-vars",...vars]:[]));
   if(!/env\.DB \(lunaris-licita-prod\)/.test(dry))fail("DRY_RUN_SEM_D1_PRODUTIVO");
   const bundle=readdirSync(out).filter(f=>f.endsWith(".js")).map(f=>readFileSync(join(out,f),"utf8")).join("\n");
   const bm=[...bundle.matchAll(/F11_GATE_MODE\s*=\s*"([A-Z0-9_]+)"/g)].map(m=>m[1]);
   if(bm.length<1||bm.some(m=>m!==policy.modoF11))fail("BUNDLE_F11_NAO_ENCERRADA");
   report.dryRunBundleSha256=sha256(bundle);
  }finally{rmSync(out,{recursive:true,force:true});}
  ok("G11_dry_run");
  await checkpoint();
  if(modo==="dry-run"){report.resultado="DRY_RUN_APROVADO";report.fase="CONCLUIDO";return;}
  // Deploy: confirmacao textual exata.
  if(a.confirmar!=="PUBLICAR "+policy.worker+" "+(pp?head:head.slice(0,7)))fail("CONFIRMACAO_AUSENTE_OU_INCORRETA");
  const msg=("deploy protegido "+(pp?head:head.slice(0,7))+" "+(a.mensagem||"")).slice(0,100);
  if(pp)ok(c1a?"C1A_reconferencia":"PILOTO_reconferencia",await pilot.verify());
  // Reconferencia imediatamente antes da publicacao (ambos os perfis).
  if(verifyProvenance(repo,head,provOpts)||git("rev-parse","HEAD")!==head||git("status","--porcelain","--untracked-files=no"))
   fail(c1a?"C1A_BUILD_ALTERADO":"BUILD_ALTERADO");
  integrity(c1a?"C1A_BUILD_ALTERADO":"BUILD_ALTERADO");
  ok("G11b_reconferencia_git_build");
  await checkpoint();
  // Registro da tentativa ANTES da publicacao: sem ele, nao publica.
  const deployIniciado=now().toISOString();
  try{report.tentativa=writeFile(saida,"tentativa-"+stamp+".json",Buffer.from(JSON.stringify({formato:ATTEMPT_FORMAT,
   commit:head,perfil:report.perfil,versaoAnterior:anterior,deployIniciado},null,1))).arquivo;}
  catch(e){fail("TENTATIVA_NAO_REGISTRADA",String(e?.code||e?.message||"ERRO"));}
  if(pp){
   try{writeFileSync(pilotMarker,head+"\n",{flag:"wx"});}catch{fail(c1a?"C1A_PUBLICACAO_JA_INICIADA":"PILOTO_PUBLICACAO_JA_INICIADA");}
  }
  report.deployIniciado=deployIniciado;
  report.possivelAlteracao=true;
  report.fase="DEPLOY_INICIADO";
  const dep=wr("deploy","--config",expectedCfg,"--name",policy.worker,"--message",msg,...(pp?["--keep-vars"]:[]),...vars);
  report.fase="POS_DEPLOY";
  const vid=/Current Version ID:\s*([0-9a-f-]{36})/.exec(dep)?.[1]||null;
  await checkpoint();
  // Pos-deploy: versao ativa nova a 100% com bindings conforme a politica (inclui flags de deploy).
  const deps2=jsonOut(wr("deployments","list","--name",policy.worker,"--json"),"DEPLOYMENTS_ILEGIVEIS");
  const act=deps2[deps2.length-1]?.versions||[];
  report.versaoNova=act[0]?.version_id||null;
  if(act.length!==1||act[0].percentage!==100||!vid||act[0].version_id!==vid||(pp&&vid===anterior))fail("POS_DEPLOY_VERSAO_AMBIGUA");
  const v2=jsonOut(wr("versions","view",vid,"--name",policy.worker,"--json"),"VERSAO_ILEGIVEL");
  const be2=checkBindings(v2.resources?.bindings,policy,{exigirFlagsDeDeploy:true});
  if(v2.resources?.script_runtime?.limits?.cpu_ms!==policy.cpuMs)be2.push("cpu_ms");
  report.bindingsDepois=sanitizeBindings(v2.resources?.bindings,policy);
  if(be2.length)fail("POS_DEPLOY_BINDINGS_DIVERGENTES",be2);
  if(pp){await pilot.post(v2,vid);ok(c1a?"C1A_pos_piloto":"PILOTO_pos_piloto");}
  // A arvore nao pode ter mudado durante a publicacao (o Wrangler leu os arquivos nesse intervalo).
  integrity("POS_DEPLOY_ARVORE_ALTERADA");
  ok("G12_pos_deploy",{versaoNova:vid,rollback:"wrangler rollback "+anterior+" --name "+policy.worker+" (nao reverte o banco)"});
  report.resultado="DEPLOY_APROVADO";report.fase="CONCLUIDO";
 };
 try{await body();}
 catch(e){
  if(!(e instanceof GuardError))report.erro={codigo:/^(C1A_|PILOTO_|ESQUEMA_M\d+$|DDL_M\d+$|[A-Z_]{3,80}$)/.test(String(e?.message||""))&&/^[A-Z0-9_]+$/.test(e.message)?e.message:"FALHA_INESPERADA",detalhe:null};
  else report.erro={codigo:e.code,detalhe:e.detail??null};
  // C1AR2-08: RECUSADO somente quando nenhuma publicacao foi iniciada.
  report.resultado=!report.possivelAlteracao?"RECUSADO":report.fase==="DEPLOY_INICIADO"?"DEPLOY_ESTADO_INCERTO":"POS_DEPLOY_FALHOU";
 }finally{if(envFile)rmSync(envFile.dir,{recursive:true,force:true});}
 report.fim=now().toISOString();
 if(saida){
  try{Object.assign(gravacao,writeFile(saida,"prod-deploy-"+stamp+".json",Buffer.from(JSON.stringify(report,null,1))),{ok:true,codigo:null});}
  catch(e){gravacao.detalhe=e instanceof GuardError?e.code:String(e?.code||e?.message||"ERRO");}
 }
 Object.defineProperty(report,"gravacao",{value:gravacao,enumerable:false});
 return report;
}
/** Linha estruturada do CLI (stdout). Sempre emitida, inclusive quando o relatorio nao foi gravado. */
export function summary(r){
 const g=r.gravacao||{};
 return {resultado:r.resultado,fase:r.fase,modo:r.modo,perfil:r.perfil||null,erro:r.erro||null,versaoAnterior:r.versaoAnterior||null,
  versaoNova:r.versaoNova||null,commit:r.commit||null,possivelAlteracao:r.possivelAlteracao,deployIniciado:r.deployIniciado||null,
  relatorio:g.ok?{arquivo:g.arquivo,caminho:g.caminho,sha256:g.sha256}:null,erroRelatorio:g.ok?null:"RELATORIO_NAO_GRAVADO"};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 let sinal=null;
 for(const s of ["SIGINT","SIGTERM","SIGHUP"])process.on(s,()=>{if(!sinal){sinal=s;
  console.error("SINAL "+s+": o lancador para no proximo ponto seguro. ATENCAO: o Ctrl+C do terminal tambem chega ao Wrangler e "+
   "pode abortar uma publicacao em curso; o estado remoto pode ficar INCERTO. Nao repita: confira tentativa-*.json e "+
   "prod-deploy-*.json no diretorio de saida e concilie com o estado da Cloudflare antes de qualquer nova tentativa.");}});
 const r=await runGuard({argv:process.argv.slice(2),log:(id,s)=>console.error(id+" "+s),interrupted:()=>sinal});
 console.log(JSON.stringify(summary(r)));
 process.exitCode=r.gravacao.ok&&APPROVED.has(r.resultado)?0:1;
}
