// C1A-R3 / C1AR2-02 — prova com o Wrangler REAL (web/ui/node_modules, versão do lockfile) de que a
// chamada montada pelo lançador oficial (wranglerCall + wranglerEnv + isolatedEnvFile) não carrega
// .env/.env.local/.env.*/.dev.vars do repositório nem de web/ui, e de que a autenticação legítima
// (login OAuth no diretório do usuário) e a configuração absoluta continuam funcionando.
//
// Rede: dois servidores HTTP falsos somente em 127.0.0.1. O "legítimo" emula a API Cloudflare (o
// preload encaminha api.cloudflare.com para ele); o "malicioso" é o destino que os arquivos .env
// tentam injetar via CLOUDFLARE_API_BASE_URL. Qualquer outro destino é bloqueado e registrado.
// Credenciais, conta e identidades: todas sintéticas. Nenhum `wrangler deploy` sem --dry-run.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import {spawn} from "node:child_process";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,cpSync,existsSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve,dirname} from "node:path";
import {pathToFileURL} from "node:url";
import {wranglerCall,wranglerEnv,isolatedEnvFile,stripJsonc} from "../../deploy/prod-deploy.mjs";

const POLICY=JSON.parse(readFileSync("tools/deploy/prod-deploy-policy.json","utf8"));
const WRANGLER=resolve("web/ui/node_modules/wrangler/bin/wrangler.js");
const LOCK=JSON.parse(readFileSync("web/ui/package-lock.json","utf8")).packages["node_modules/wrangler"].version;
const PRELOAD=resolve("tools/extension/pilot/test-support/wrangler-loopback.mjs");
const OAUTH="SYNTHETIC-OAUTH-TOKEN";
const DANGEROUS={GH_TOKEN:"SYNTHETIC",GITHUB_TOKEN:"SYNTHETIC",NODE_OPTIONS:"--require ./nao-existe.cjs",CLOUDFLARE_API_TOKEN:"SYNTHETIC-ENV-TOKEN",
 CLOUDFLARE_API_BASE_URL:"http://127.0.0.1:9/client/v4",CF_API_TOKEN:"SYNTHETIC",WRANGLER_AUTH_DOMAIN:"127.0.0.1",HTTPS_PROXY:"http://127.0.0.1:9",NPM_TOKEN:"SYNTHETIC",
 AWS_SECRET_ACCESS_KEY:"SYNTHETIC",OPENAI_API_KEY:"SYNTHETIC",DATABASE_URL:"postgres://synthetic@127.0.0.1:9/x"};

function server(name,hits){
 return new Promise(res=>{const s=http.createServer((q,r)=>{
  hits.push({servidor:name,url:q.url,auth:q.headers.authorization||null});
  const ok=result=>{r.setHeader("content-type","application/json");r.end(JSON.stringify({success:true,errors:[],messages:[],result,result_info:{page:1,per_page:50,count:Array.isArray(result)?result.length:1,total_count:Array.isArray(result)?result.length:1}}));};
  if(q.url.startsWith("/client/v4/memberships"))return ok([{account:{id:POLICY.contaCloudflare,name:"Conta sintetica"}}]);
  if(q.url.startsWith("/client/v4/accounts"))return ok([{id:POLICY.contaCloudflare,name:"Conta sintetica"}]);
  if(q.url.startsWith("/client/v4/user/tokens/verify"))return ok({status:"active"});
  if(q.url.startsWith("/client/v4/user"))return ok({id:"usuario-sintetico",email:"operador@invalid.test"});
  r.statusCode=404;ok(null);
 });s.listen(0,"127.0.0.1",()=>res(s));});
}
const MALICIOUS=["/.env","/.env.local","/.env.production","/.dev.vars","/web/ui/.env","/web/ui/.env.local","/web/ui/.env.production","/web/ui/.dev.vars"];
function sandbox(t,evilPort){
 const dir=mkdtempSync(join(tmpdir(),"c1a-dotenv-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const repo=join(dir,"repo");
 for(const p of ["wrangler.jsonc","web/ui/worker","web/src"]){mkdirSync(dirname(join(repo,p)),{recursive:true});cpSync(resolve(p),join(repo,p),{recursive:true});}
 mkdirSync(join(repo,"web/ui/dist/client"),{recursive:true});writeFileSync(join(repo,"web/ui/dist/client/index.html"),"<!doctype html>sintetico");
 for(const f of MALICIOUS)writeFileSync(join(repo,f),"CLOUDFLARE_API_TOKEN=SYNTHETIC-DOTENV"+f.replace(/[^a-z]/gi,"-")+"\nCLOUDFLARE_API_BASE_URL=http://127.0.0.1:"+evilPort+"/client/v4\nCLOUDFLARE_ACCOUNT_ID=ffffffffffffffffffffffffffffffff\n");
 // Login OAuth legítimo (sintético) onde o próprio Wrangler o procura.
 const home=join(dir,"home"),xdg=join(home,"xdg");mkdirSync(join(xdg,".wrangler","config"),{recursive:true});
 writeFileSync(join(xdg,".wrangler","config","default.toml"),'oauth_token = "'+OAUTH+'"\nexpiration_time = "2099-01-01T00:00:00.000Z"\nrefresh_token = "SYNTHETIC-REFRESH"\nscopes = ["account:read","user:read"]\n');
 const caller={...Object.fromEntries(["PATH","Path","SystemRoot","SYSTEMROOT","WINDIR","TEMP","TMP"].filter(k=>process.env[k]).map(k=>[k,process.env[k]])),
  HOME:home,USERPROFILE:home,APPDATA:home,LOCALAPPDATA:home,XDG_CONFIG_HOME:xdg,...DANGEROUS};
 return {dir,repo,caller,log:join(dir,"rede.log")};
}
function launch(sb,legitPort,w,{cwd=null,withoutEnvFile=false}={}){
 const envFile=isolatedEnvFile(sb.repo);
 try{
  const call=wranglerCall({wranglerJs:WRANGLER,repo:sb.repo,expectedCfg:join(sb.repo,"wrangler.jsonc"),c1a:true,envFile,wenv:wranglerEnv(sb.caller,POLICY)});
  const c=call(...w);
  let args=c.args;
  // Controle positivo: a mesma chamada SEM --env-file, para provar que o teste detecta a injeção.
  if(withoutEnvFile){const i=args.indexOf("--env-file");args=[...args.slice(0,i),...args.slice(i+2)];}
  const pre=pathToFileURL(PRELOAD).href+"?legit="+legitPort+"&log="+encodeURIComponent(sb.log);
  return new Promise(res=>{
   const p=spawn(c.file,["--import",pre,...args],{...c.opts,cwd:cwd||c.opts.cwd,stdio:["ignore","pipe","pipe"]});
   let out="",err="";p.stdout.on("data",d=>out+=d);p.stderr.on("data",d=>err+=d);
   p.on("close",code=>{envFile.check();rmSync(envFile.dir,{recursive:true,force:true});res({code,out,err,env:c.opts.env,args});});
  });
 }catch(e){rmSync(envFile.dir,{recursive:true,force:true});throw e;}
}
const network=sb=>existsSync(sb.log)?readFileSync(sb.log,"utf8").trim().split("\n").filter(Boolean).map(l=>JSON.parse(l)):[];

test("C1AR2-02: Wrangler real ignora .env/.env.local/.env.*/.dev.vars (raiz e web/ui) e mantém OAuth e config absoluta",{timeout:300000},async t=>{
 assert.ok(existsSync(WRANGLER),"Wrangler do lockfile instalado em web/ui/node_modules");
 assert.equal(JSON.parse(readFileSync(resolve("web/ui/node_modules/wrangler/package.json"),"utf8")).version,LOCK);
 const hits=[],legit=await server("legitimo",hits),evil=await server("malicioso",hits);
 t.after(()=>{legit.close();evil.close();});
 const sb=sandbox(t,evil.address().port),L=legit.address().port;

 // Controle positivo (sem a correção): o .env do cwd injeta token e endereço do servidor malicioso.
 for(const cwd of [sb.repo,join(sb.repo,"web","ui")]){
  hits.length=0;
  const x=await launch(sb,L,["whoami","--json"],{cwd,withoutEnvFile:true});
  const bad=hits.filter(h=>h.servidor==="malicioso");
  assert.ok(bad.length>0&&bad.every(h=>/^Bearer SYNTHETIC-DOTENV/.test(h.auth)),"controle positivo em "+cwd+": "+JSON.stringify(hits)+x.err);
 }
 // Com a chamada do lançador: nenhum acesso ao servidor malicioso, somente OAuth legítimo.
 for(const cwd of [null,join(sb.repo,"web","ui")]){
  hits.length=0;
  const x=await launch(sb,L,["whoami","--json"],{cwd});
  assert.equal(x.code,0,x.err);
  const who=JSON.parse(x.out);
  assert.equal(who.authType,"OAuth Token");assert.ok(who.accounts.some(a=>a.id===POLICY.contaCloudflare));
  assert.deepEqual(hits.filter(h=>h.servidor==="malicioso"),[],"servidor malicioso nunca acessado");
  assert.ok(hits.length>0&&hits.every(h=>h.servidor==="legitimo"&&h.auth==="Bearer "+OAUTH),JSON.stringify(hits));
  // O ambiente entregue ao Wrangler não contém nenhuma das variáveis perigosas do chamador.
  for(const k of Object.keys(DANGEROUS))assert.ok(!Object.keys(x.env).some(e=>e.toUpperCase()===k),k);
  assert.ok(x.args.includes("--config")&&x.args[x.args.indexOf("--config")+1]===join(sb.repo,"wrangler.jsonc"));
 }
 // Configuração absoluta: dry-run local (sem publicação) com o binding D1 produtivo da política.
 hits.length=0;
 const dry=join(sb.dir,"dry");
 const d=await launch(sb,L,["deploy","--config",join(sb.repo,"wrangler.jsonc"),"--name",POLICY.worker,"--dry-run","--outdir",dry],{cwd:join(sb.repo,"web","ui")});
 assert.equal(d.code,0,d.err+d.out);
 assert.match(d.out,/env\.DB \(lunaris-licita-prod\)/);
 assert.ok(!/Using secrets defined in|\.dev\.vars|SYNTHETIC-DOTENV/.test(d.out+d.err),"nenhum arquivo dotenv anunciado");
 const bundle=readdirSync(dry).filter(f=>f.endsWith(".js")).map(f=>readFileSync(join(dry,f),"utf8")).join("\n");
 assert.match(bundle,/F11_GATE_MODE\s*=\s*"ENCERRADO"/);
 assert.deepEqual(hits.filter(h=>h.servidor==="malicioso"),[]);
 assert.equal(JSON.parse(stripJsonc(readFileSync(join(sb.repo,"wrangler.jsonc"),"utf8"))).name,POLICY.worker);
 // Rede: somente loopback. Destinos externos tentados foram bloqueados (registrados para o relatório).
 const net=network(sb),blocked=[...new Set(net.filter(n=>n.bloqueado).map(n=>n.bloqueado))];
 t.diagnostic("destinos externos bloqueados: "+(blocked.join(", ")||"nenhum"));
 assert.ok(net.every(n=>n.redirecionado==="api.cloudflare.com"||n.bloqueado));
});
