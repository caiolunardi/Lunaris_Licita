// C1A-R4 (C1AR3-01): nenhum arquivo fora do índice, inclusive ignorado, pode entrar no build publicado.
// Git REAL em repositório-sandbox temporário; todos os arquivos e "credenciais" são sintéticos.
// Cobre verifyGitIntegrity() e o gravador de proveniência real (web/ui/scripts/write-provenance.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,cpSync,readFileSync,appendFileSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve,dirname} from "node:path";
import {execFileSync} from "node:child_process";
import {verifyGitIntegrity} from "../../deploy/git-integrity.mjs";
import {verifyProvenance} from "../../deploy/build-provenance.mjs";

const SANDBOX_ID=["-c","user.name=C1A Sandbox","-c","user.email=c1a-sandbox@invalid.test"];
// Entradas versionadas do build copiadas do checkout atual (código da interface, do Worker e do deploy).
const COPY=[".gitignore","wrangler.jsonc","tools/deploy","web/ui/.gitignore","web/ui/index.html","web/ui/package.json","web/ui/package-lock.json",
 "web/ui/tsconfig.json","web/ui/vite.config.ts","web/ui/wrangler.jsonc","web/ui/scripts","web/ui/public","web/ui/worker/index.mjs","web/src/index.js"];

function sandbox(t){
 const dir=mkdtempSync(join(tmpdir(),"c1a-r4-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const root=join(dir,"repo"),globalCfg=join(dir,"gitconfig-global");mkdirSync(root);writeFileSync(globalCfg,"");
 // Sem configuração global/sistema do usuário; o "global" é um arquivo do sandbox (caso 4).
 const env={...process.env,GIT_CONFIG_NOSYSTEM:"1",GIT_CONFIG_GLOBAL:globalCfg,GIT_TERMINAL_PROMPT:"0"};
 const g=(...a)=>execFileSync("git",["-C",root,...a],{encoding:"utf8",env,maxBuffer:64*1024*1024}).trim();
 for(const p of COPY){mkdirSync(dirname(join(root,p)),{recursive:true});cpSync(resolve(p),join(root,p),{recursive:true});}
 g("init","-q","-b","main");g("config","core.autocrlf","false");g("add","-A");g(...SANDBOX_ID,"commit","-q","-m","sandbox C1A-R4");
 const head=g("rev-parse","HEAD");
 const put=(p,body="sintetico\n")=>{mkdirSync(dirname(join(root,p)),{recursive:true});writeFileSync(join(root,p),body);};
 // Checkout legítimo: dependências instaladas e artefatos esperados do build (todos fora do índice).
 put("node_modules/wrangler/bin/wrangler.js","// dependencia sintetica\n");
 put("web/ui/node_modules/vite/package.json",'{"name":"vite"}');
 put("web/ui/node_modules/.vite/deps/_metadata.json","{}");
 put("web/ui/dist/client/index.html","<!doctype html>sintetico");
 put("web/ui/dist/client/privacidade/index.html",readFileSync(join(root,"web/ui/public/privacidade/index.html")));
 put("web/ui/dist/worker/wrangler.json","{}");
 put("web/ui/.wrangler/deploy/config.json",JSON.stringify({configPath:"..\\..\\dist\\worker\\wrangler.json",auxiliaryWorkers:[]}));
 mkdirSync(join(root,".wrangler","tmp"),{recursive:true});// deixado vazio pelo dry-run real do Wrangler
 const check=()=>verifyGitIntegrity({repo:root,git:g,commit:head});
 return {dir,root,g,head,put,check,globalCfg,env};
}
const refused=(r,path)=>{assert.ok(r,"deveria recusar "+path);assert.equal(r.codigo,"GIT_FONTE_NAO_VERSIONADA",JSON.stringify(r));
 assert.ok(r.detalhe.includes(path),JSON.stringify(r.detalhe)+" deveria citar "+path);};

test("C1A-R4: checkout legítimo com dependências instaladas e artefatos esperados é aceito",t=>{
 const s=sandbox(t);
 assert.equal(s.g("status","--porcelain"),"","dependências e saída do build são ignoradas pelo .gitignore");
 assert.equal(s.check(),null);
 // Redirecionamento do plugin com separador POSIX (Linux) também é o conteúdo gerado.
 s.put("web/ui/.wrangler/deploy/config.json",JSON.stringify({configPath:"../../dist/worker/wrangler.json",auxiliaryWorkers:[]}));
 assert.equal(s.check(),null);
});

test("C1A-R4: arquivo fora do índice em web/ui/public é recusado, ignorado ou não",async t=>{
 const s=sandbox(t);
 const cases=[
  ["1 HTML não rastreado","web/ui/public/sintetico-nao-aprovado.html","<!doctype html><script>/*sintetico*/</script>",false],
  ["2 .db ignorado pelo .gitignore","web/ui/public/sintetico.db","SQLite format 3\0sintetico",true],
  ["2b .env ignorado","web/ui/public/.env.production","CLOUDFLARE_API_TOKEN=SINTETICO\n",true],
  ["2c *.f11e-privado.* ignorado","web/ui/public/dados.f11e-privado.json","{}",true],
  ["3 arquivo oculto","web/ui/public/.oculto","sintetico",false],
  ["3b subdiretório","web/ui/public/a/b/c/script.js","/*sintetico*/",false],
  ["3c oculto em subdiretório","web/ui/public/.well-known/security.txt","Contact: mailto:x@invalid.test",false],
  ["3d dentro de diretório versionado","web/ui/public/privacidade/extra.html","sintetico",false]
 ];
 for(const [name,path,body,ignored] of cases)await t.test(name,()=>{
  s.put(path,body);
  try{
   const status=s.g("status","--porcelain","--untracked-files=all");
   if(ignored)assert.equal(status,"","o git status não vê o arquivo ignorado");
   else assert.notEqual(status,"");
   assert.equal(s.g("status","--porcelain","--untracked-files=no"),"","a conferência da R3 (status sem não rastreados) fica limpa");
   refused(s.check(),path.startsWith("web/ui/public/a/")?"web/ui/public/a/":path.startsWith("web/ui/public/.well-known/")?"web/ui/public/.well-known/":path);
  }finally{rmSync(join(s.root,path.split("/").slice(0,4).join("/")),{recursive:true,force:true});if(path.includes("privacidade"))s.g("checkout","--","web/ui/public/privacidade");}
  assert.equal(s.check(),null,"limpo depois de remover");
 });
});

test("C1A-R4: regras de exclusão locais e globais do Git não escondem arquivos",async t=>{
 const s=sandbox(t),path="web/ui/public/excluido.html";
 await t.test("4a .git/info/exclude",()=>{
  writeFileSync(join(s.root,".git/info/exclude"),"excluido.html\n");s.put(path);
  try{assert.equal(s.g("status","--porcelain"),"");refused(s.check(),path);}
  finally{rmSync(join(s.root,path));writeFileSync(join(s.root,".git/info/exclude"),"");}
 });
 await t.test("4b core.excludesFile local",()=>{
  const ex=join(s.dir,"exclude-local");writeFileSync(ex,"*.html\n");s.g("config","core.excludesFile",ex);s.put(path);
  try{assert.equal(s.g("status","--porcelain"),"");refused(s.check(),path);}
  finally{rmSync(join(s.root,path));s.g("config","--unset","core.excludesFile");}
 });
 await t.test("4c core.excludesFile global",()=>{
  const ex=join(s.dir,"exclude-global");writeFileSync(ex,"web/\n");
  writeFileSync(s.globalCfg,"[core]\n\texcludesFile = "+ex.replaceAll("\\","/")+"\n");s.put(path);
  try{assert.equal(s.g("status","--porcelain"),"","o git status (com a configuração global) não vê nada");refused(s.check(),path);}
  finally{rmSync(join(s.root,path));writeFileSync(s.globalCfg,"");}
 });
 await t.test("4d untracked cache e showUntrackedFiles=no locais",()=>{
  s.g("config","core.untrackedCache","true");s.g("config","status.showUntrackedFiles","no");s.g("update-index","--untracked-cache");s.g("status");
  s.put(path);
  try{assert.equal(s.g("status","--porcelain"),"");refused(s.check(),path);}
  finally{rmSync(join(s.root,path));s.g("config","--unset","core.untrackedCache");s.g("config","--unset","status.showUntrackedFiles");s.g("update-index","--no-untracked-cache");}
 });
 assert.equal(s.check(),null);
});

test("C1A-R4: outras entradas efetivas do build fora do índice são recusadas",async t=>{
 const s=sandbox(t);
 const cases=[
  ["Vite: .env.production lido de web/ui (VITE_*)","web/ui/.env.production","VITE_API=https://sintetico.invalid\n"],
  ["Vite: .env.local","web/ui/.env.local","VITE_X=1\n"],
  ["Vite: módulo novo em web/ui/src","web/ui/src/sintetico.ts","export const x=1;\n"],
  ["Vite: HTML de entrada extra","web/ui/sintetico.html","<!doctype html>"],
  ["Vite: postcss.config descoberto por convenção","web/ui/postcss.config.js","export default {plugins:[]};\n"],
  ["Vite: .browserslistrc","web/ui/.browserslistrc","defaults\n"],
  ["npm: .npmrc em web/ui","web/ui/.npmrc","registry=http://127.0.0.1:9/\n"],
  ["Worker: módulo em web/ui/worker","web/ui/worker/sintetico.mjs","export default 1;\n"],
  ["Worker: .env em web/src","web/src/.env","CLOUDFLARE_API_TOKEN=SINTETICO\n"],
  ["Worker: .dev.vars em web/ui/worker","web/ui/worker/.dev.vars","X=1\n"],
  ["Wrangler: .env na raiz","/.env","CLOUDFLARE_API_TOKEN=SINTETICO\n"],
  ["Wrangler/esbuild: tsconfig.json na raiz","/tsconfig.json","{}\n"],
  ["raiz: .npmrc","/.npmrc","registry=http://127.0.0.1:9/\n"],
  ["D1: migration não versionada","migrations/0024_sintetica.sql","SELECT 1;\n"],
  ["node_modules fora das exceções","tools/node_modules/x/index.js","/*sintetico*/"],
  ["arquivo solto em web/ui/.wrangler","web/ui/.wrangler/state/v3/d1/x.sqlite","sintetico"],
  ["arquivo em .wrangler da raiz","/.wrangler/tmp/bundle.js","/*sintetico*/"],
  ["resíduo de testes e2e","web/ui/test-results/trace.zip","sintetico"]
 ];
 for(const [name,raw,body] of cases)await t.test(name,()=>{
  const path=raw.replace(/^\//,"");s.put(path,body);
  try{
   const r=s.check();assert.ok(r,"deveria recusar "+path);assert.equal(r.codigo,"GIT_FONTE_NAO_VERSIONADA");
   assert.ok(r.detalhe.some(d=>path===d||path.startsWith(d)),JSON.stringify(r.detalhe)+" deveria cobrir "+path);
  }finally{rmSync(join(s.root,path));}
  assert.equal(s.check(),null,"limpo depois de remover");
 });
 await t.test("redirecionamento do plugin com conteúdo diferente do gerado",()=>{
  const p=join(s.root,"web/ui/.wrangler/deploy/config.json"),orig=readFileSync(p);
  for(const body of [JSON.stringify({configPath:"../../../wrangler.hml.jsonc",auxiliaryWorkers:[]}),JSON.stringify({configPath:"../../dist/worker/wrangler.json",auxiliaryWorkers:[{configPath:"x"}]}),
   JSON.stringify({configPath:"../../dist/worker/wrangler.json",auxiliaryWorkers:[],extra:1}),"nao-json"]){
   writeFileSync(p,body);
   try{refused(s.check(),"web/ui/.wrangler/deploy/config.json");}finally{writeFileSync(p,orig);}
  }
  assert.equal(s.check(),null);
 });
 await t.test("exceções valem só como diretório inteiro fora do índice",()=>{
  // web/ui/dist com um arquivo versionado deixa de ser exceção: cada arquivo solto é listado.
  s.put("web/ui/dist/LEIAME.txt","versionado");s.g("add","-f","web/ui/dist/LEIAME.txt");s.g(...SANDBOX_ID,"commit","-q","-m","dist versionado");
  try{refused(verifyGitIntegrity({repo:s.root,git:s.g,commit:s.g("rev-parse","HEAD")}),"web/ui/dist/client/");}
  finally{s.g("reset","-q","--hard",s.head);}
  assert.equal(existsSync(join(s.root,"web/ui/dist/LEIAME.txt")),false);
  assert.equal(s.check(),null);
 });
});

test("C1A-R4: proteção da R3 contra skip-worktree, assume-unchanged e bytes alterados preservada (também em public)",async t=>{
 const s=sandbox(t),file="web/ui/public/privacidade/index.html",abs=join(s.root,file),orig=readFileSync(abs);
 const restore=()=>{writeFileSync(abs,orig);s.g("update-index","--no-skip-worktree",file);s.g("update-index","--no-assume-unchanged",file);s.g("checkout","--",file);assert.equal(s.check(),null);};
 for(const [name,flag,code] of [["skip-worktree","--skip-worktree","GIT_SKIP_WORKTREE"],["assume-unchanged","--assume-unchanged","GIT_ASSUME_UNCHANGED"]])await t.test(name,()=>{
  s.g("update-index",flag,file);appendFileSync(abs,"<!-- alterado -->");
  try{assert.equal(s.g("status","--porcelain"),"","git status não vê a alteração");assert.equal(s.check()?.codigo,code);}finally{restore();}
 });
 await t.test("bytes alterados",()=>{appendFileSync(abs,"<!-- alterado -->");try{assert.equal(s.check()?.codigo,"GIT_ARQUIVO_DIVERGENTE");}finally{restore();}});
});

test("C1A-R4: o gravador real de proveniência nunca emite manifesto limpo com entrada não versionada; resíduos de build anterior",async t=>{
 const s=sandbox(t);
 const write=()=>execFileSync(process.execPath,["scripts/write-provenance.mjs"],{cwd:join(s.root,"web/ui"),env:s.env,encoding:"utf8"});
 const prov=()=>JSON.parse(readFileSync(join(s.root,"web/ui/dist/build-provenance.json"),"utf8"));
 const verify=()=>verifyProvenance(s.root,s.head,{arvore:()=>s.g("rev-parse",s.head+"^{tree}"),exigirArvore:true});
 await t.test("build limpo: manifesto válido",()=>{write();assert.equal(prov().arvoreLimpa,true);assert.equal(verify(),null);});
 for(const [name,path] of [["HTML em public","web/ui/public/sintetico.html"],[".db ignorado em public","web/ui/public/sintetico.db"],[".env do Vite","web/ui/.env.production"]])
  await t.test("recusa antes da proveniência válida: "+name,()=>{
   s.put(path);
   try{const out=write();assert.match(out,/GIT_FONTE_NAO_VERSIONADA/);assert.equal(prov().arvoreLimpa,false);assert.equal(verify(),"PROVENIENCIA_BUILD_SUJO");}
   finally{rmSync(join(s.root,path));}
  });
 await t.test("7a manifesto de build anterior (sujo) não é reaproveitado depois da limpeza",()=>{
  // O arquivo foi removido, mas o manifesto continua o do build sujo: exige novo build.
  assert.equal(prov().arvoreLimpa,false);assert.equal(verify(),"PROVENIENCIA_BUILD_SUJO");
  write();assert.equal(verify(),null);
 });
 await t.test("7b arquivo incluído em dist/client depois do build",()=>{
  s.put("web/ui/dist/client/residuo.html","sintetico");
  try{assert.equal(s.check(),null,"dist é exceção: quem confere é a proveniência");assert.equal(verify(),"PROVENIENCIA_ASSETS_DIVERGENTES");}
  finally{rmSync(join(s.root,"web/ui/dist/client/residuo.html"));}
  assert.equal(verify(),null);
 });
 await t.test("7c manifesto de outro commit",()=>{
  s.g(...SANDBOX_ID,"commit","-q","--allow-empty","-m","outro");const other=s.g("rev-parse","HEAD");
  try{assert.equal(verifyProvenance(s.root,other,{arvore:()=>s.g("rev-parse",other+"^{tree}"),exigirArvore:true}),"PROVENIENCIA_COMMIT_DIVERGENTE");}
  finally{s.g("reset","-q","--hard",s.head);}
 });
 assert.ok(existsSync(join(s.root,"web/ui/dist/build-provenance.json")));
});
