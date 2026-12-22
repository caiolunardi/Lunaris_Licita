// TEST ONLY. Cloudflare (Wrangler), gh, `git ls-remote` (rede), o merge-base com a baseline histórica
// (ausente no sandbox) e fetch são simulados. Todos os demais comandos git são executados pelo git
// REAL no repositório-sandbox temporário: `git status`, `ls-files`, `ls-tree` etc. refletem o estado
// verdadeiro do índice e do disco (C1A-R3). Nenhum caminho de produção.
import child from "node:child_process";
import fs from "node:fs";
import {syncBuiltinESMExports} from "node:module";
import {join,resolve,basename} from "node:path";
import {pathToFileURL} from "node:url";
const root=process.env.C1A_TEST_ROOT,dir=process.env.C1A_TEST_STATE,scenario=process.env.C1A_TEST_SCENARIO,head=process.env.C1A_TEST_HEAD;
if(!root||!dir||resolve(process.cwd())!==resolve(root))throw Error("sandbox required");
const policy=JSON.parse(fs.readFileSync(join(root,"tools/deploy/prod-deploy-policy.json"),"utf8"));
const stateFile=join(dir,"state.json"),read=()=>JSON.parse(fs.readFileSync(stateFile,"utf8")),save=s=>fs.writeFileSync(stateFile,JSON.stringify(s));
const isGuard=resolve(process.argv[1]||"")===resolve(root,"tools/deploy/prod-deploy.mjs");
// Variáveis que o Wrangler pode receber (allowlist do lançador + valores fixos). Qualquer outra é vazamento.
const ALLOWED=new Set(["PATH","SYSTEMROOT","WINDIR","TEMP","TMP","TMPDIR","HOME","USERPROFILE","HOMEDRIVE","HOMEPATH","APPDATA","LOCALAPPDATA","XDG_CONFIG_HOME",
 "CLOUDFLARE_ACCOUNT_ID","CI","WRANGLER_SEND_METRICS","CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV","NO_COLOR"]);
const realExec=child.execFileSync,realSpawn=child.spawn,realSpawnSync=child.spawnSync,realRename=fs.renameSync;
const guardOnly=(cmd,args,opts)=>{
 if(cmd!==process.execPath||resolve(args[0])!==resolve(root,"tools/deploy/prod-deploy.mjs")||resolve(opts.cwd)!==resolve(root))throw Error("sandbox spawn denied");
};
child.spawnSync=(cmd,args,opts)=>{guardOnly(cmd,args,opts);return realSpawnSync(cmd,args,opts);};
child.spawn=(cmd,args,opts)=>{guardOnly(cmd,args,opts);return realSpawn(cmd,args,opts);};
if(isGuard&&scenario==="gravacao")fs.renameSync=(from,to)=>{
 if(/prod-deploy-[^\\/]*\.json$/.test(String(to)))throw Object.assign(Error("simulated rename failure"),{code:"EIO"});
 return realRename(from,to);
};
child.execFileSync=(cmd,args,opts)=>{
 const s=read(),out=x=>typeof x==="string"?x:JSON.stringify(x);s.commands.push(cmd==="git"?"git":cmd==="gh"?"gh":"wrangler");save(s);
 if(cmd==="git"){
  const a=args[0]==="-C"?args.slice(2):args,g=a.join(" ");
  if(args[0]==="-C"&&resolve(args[1])!==resolve(root))throw Error("git outside sandbox");
  // Rede e histórico externo: únicos pontos simulados do git.
  if(g==="ls-remote --exit-code origin refs/heads/main")return (scenario==="remota"?"b".repeat(40):head)+"\trefs/heads/main\n";
  if(g==="merge-base "+process.env.C1A_TEST_BASELINE+" "+head)return process.env.C1A_TEST_BASELINE+"\n";
  if(["push","fetch","pull","clone","ls-remote","config","update-index","checkout","reset"].some(x=>g.startsWith(x)))throw Error("unexpected git "+g);
  return realExec("git",args,{...opts,cwd:root});
 }
 if(cmd==="gh"&&process.argv.includes("atualizar-piloto")){
  // Perfil atualizar-piloto: última execução de cada workflow na main, depois o job dela.
  if(scenario==="ci_gh")throw Error("gh not authenticated");
  const full={full_name:"caiolunardi/Lunaris_Licita"},base="repos/caiolunardi/Lunaris_Licita/actions/",known={"aud03-c1a.yml":[501,"contract"],"f0-ui.yml":[502,"frontend-f0"]};
  if(args[0]!=="api"||args.length!==2||!args[1].startsWith(base))throw Error("unexpected gh");
  const file=Object.keys(known).find(f=>args[1]===base+"workflows/"+f+"/runs?branch=main&head_sha="+head+"&per_page=100");
  if(file){
   const run={id:known[file][0],run_number:9,head_sha:head,head_branch:"main",event:"workflow_dispatch",path:".github/workflows/"+file,status:"completed",conclusion:"success",repository:full,head_repository:full},f0=file==="f0-ui.yml";
   if(scenario==="ci_ausente"&&f0)return out({workflow_runs:[]});
   if(scenario==="ci_reprovada"&&!f0)return out({workflow_runs:[{...run,run_number:8},{...run,id:777,run_number:10,conclusion:"failure"}]});
   if(scenario==="ci_andamento"&&!f0)return out({workflow_runs:[{...run,status:"in_progress",conclusion:null}]});
   return out({workflow_runs:[run]});
  }
  const [,job]=Object.entries(known).find(([,[id]])=>args[1]===base+"runs/"+id+"/jobs?filter=latest&per_page=100")??[];
  if(!job)throw Error("unexpected gh");
  const yml=fs.readFileSync(resolve(process.env.C1A_TEST_WORKFLOWS,Object.keys(known).find(f=>known[f]===job)),"utf8");
  const steps=[...yml.matchAll(/^      - name: (.+)$/gm)].map(m=>({name:m[1].trim(),conclusion:scenario==="ci_pulada"&&/^Navegação real/.test(m[1])?"skipped":"success"}));
  return out({total_count:1,jobs:[{name:job[1],head_sha:head,status:"completed",conclusion:"success",steps}]});
 }
 if(cmd==="gh"){
  if(args[0]!=="api"||!args[1].startsWith("repos/caiolunardi/Lunaris_Licita/actions/runs/123"))throw Error("unexpected gh");
  return out(args[1].includes("/jobs?")?{total_count:1,jobs:[{name:"contract",head_sha:head,status:"completed",conclusion:"success",steps:["Regressões com jornada obrigatória do painel e consentimento","Chromium MV3 real em laboratório isolado (contrato anterior)"].map(name=>({name,conclusion:"success"}))}]}:{id:123,head_sha:scenario==="ci_sha"?"b".repeat(40):head,status:"completed",conclusion:scenario==="ci_falha"?"failure":"success",event:"push",head_branch:"fix/aud03-c1a-documentos",path:".github/workflows/aud03-c1a.yml",repository:{full_name:"caiolunardi/Lunaris_Licita"}});
 }
 if(cmd!==process.execPath||!["node_modules/wrangler/bin/wrangler.js","web/ui/node_modules/wrangler/bin/wrangler.js"].some(p=>resolve(args[0])===resolve(root,p)))throw Error("unexpected child");
 // Allowlist (C1AR2-03) e --env-file vazio fora do repositório (C1AR2-02) em TODA chamada Wrangler.
 for(const k of Object.keys(opts.env||{}))if(!ALLOWED.has(k.toUpperCase())){s.ghLeak=true;s.leaks=[...new Set([...(s.leaks||[]),k])];}
 const ef=args.indexOf("--env-file"),envFile=ef>0?args[ef+1]:null;
 if(!envFile||resolve(envFile).startsWith(resolve(root))||fs.statSync(envFile).size!==0)s.envFileProblem=true;
 save(s);const a=args.slice(1),dump=()=>fs.readFileSync(join(dir,"dump.sql"),"utf8");
 if(a[0]==="whoami"){
  if(scenario==="sinal_pre")process.kill(process.pid,"SIGTERM");
  return out({loggedIn:true,accounts:[{id:policy.contaCloudflare}]});
 }
 if(a[0]==="d1"&&a[1]==="info")return out({uuid:policy.d1.uuid});
 if(a[0]==="deployments"){
  let current=scenario==="versao"?"eeeeeeee-0000-4000-8000-000000000005":s.current;
  if(scenario==="drift"&&s.exports>=2)current="cccccccc-0000-4000-8000-000000000003";
  return out([{versions:scenario==="trafego"?[{version_id:current,percentage:50},{version_id:s.next,percentage:50}]:[{version_id:current,percentage:100}]}]);
 }
 if(a[0]==="versions"){
  const bindings=structuredClone(s.bindings);if(s.deploys&&scenario==="pos")bindings.splice(bindings.findIndex(x=>x.name==="LICITA_PILOT_PANEL"),1);
  return out({resources:{bindings,script_runtime:{limits:{cpu_ms:policy.cpuMs}}}});
 }
 if(a[0]==="d1"&&a[1]==="export"){
  s.exports++;save(s);let data=dump();
  if(scenario==="m022"||scenario==="m023"){const n=scenario==="m022"?"0022":"0023";data=data.split("\n").filter(l=>!(l.startsWith("INSERT INTO d1_migrations(")&&l.includes(n+"_"))).join("\n");}
  if(scenario==="conteudo"&&s.exports===2)data=data.replace("'Pasta a'","'Pasta alterada'");
  fs.writeFileSync(a[a.indexOf("--output")+1],data);return "";
 }
 if(a[0]==="d1"&&a[1]==="execute"){
  const db=restore(dump());try{return out([{success:true,results:db.prepare(a[a.indexOf("--command")+1]).all()}]);}finally{db.close();}
 }
 if(a[0]==="deploy"&&a.includes("--dry-run")){
  // Alteração de arquivo do Worker entre o dry-run e a publicação (deve ser pega na reconferência).
  if(scenario==="d_janela")fs.appendFileSync(join(root,"web/ui/worker/index.mjs"),"\n// alterado durante a janela\n");
  // C1A-R4: arquivo NÃO versionado incluído em web/ui/public na mesma janela (git status sem não rastreados fica limpo).
  if(scenario==="d_janela_public"||scenario==="geral_janela_public")fs.writeFileSync(join(root,"web/ui/public/janela.html"),"<!doctype html>sintetico");
  const p=a[a.indexOf("--outdir")+1];fs.mkdirSync(p,{recursive:true});fs.writeFileSync(join(p,"index.js"),'const F11_GATE_MODE="'+(scenario==="bundle"?"LAB":"ENCERRADO")+'";');
  return "env.DB (lunaris-licita-prod)";
 }
 if(a[0]==="deploy"){
  s.deploys++;s.current=s.next;save(s);
  if(scenario==="geral_pos_public")fs.writeFileSync(join(root,"web/ui/public/publicacao.html"),"<!doctype html>sintetico");
  if(scenario==="sinal_pos")process.kill(process.pid,"SIGTERM");
  // O ativador recebe o sinal e o repassa enquanto a "publicação" ainda está em curso (upload simulado
  // de 2 s, síncrono como o execFileSync real); o lançador deve parar no ponto seguro seguinte.
  if(scenario==="sinal_ativador"){process.kill(process.ppid,"SIGTERM");Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,2000);}
  if(scenario==="deploy_falha")throw Object.assign(Error("simulated upload interruption"),{status:1});
  return "Current Version ID: "+(scenario==="id"?"dddddddd-0000-4000-8000-000000000004":s.next);
 }
 throw Error("unapproved wrangler command");
};
syncBuiltinESMExports();
// Adulterações do relatório final DEPOIS que o lançador imprimiu o hash (o ativador deve detectar).
if(isGuard&&/^a_/.test(scenario))process.on("exit",()=>{
 const out=process.argv[process.argv.indexOf("--saida")+1],name=fs.readdirSync(out).find(f=>/^prod-deploy-.*\.json$/.test(f));
 if(!name)return;
 const file=join(out,name);
 if(scenario==="a_ausente")fs.rmSync(file);
 if(scenario==="a_truncado")fs.truncateSync(file,Math.floor(fs.statSync(file).size/2));
 if(scenario==="a_hash")fs.appendFileSync(file," ");
 if(scenario==="a_duplicado")fs.copyFileSync(file,join(out,name.replace("prod-deploy-","prod-deploy-copia-")));
 if(scenario==="a_symlink"){const copy=join(dir,"copia-"+basename(file));fs.copyFileSync(file,copy);fs.rmSync(file);fs.symlinkSync(copy,file);}
});
globalThis.fetch=async input=>{
 const u=new URL(String(input?.url||input));if(u.origin!==policy.dominio)throw Error("network disabled");
 if(u.pathname==="/privacidade/")return scenario==="privacidade"?new Response("not found",{status:404}):new Response(fs.readFileSync(join(root,"web/ui/public/privacidade/index.html"),"utf8"),{headers:{"content-type":"text/html"}});
 if(scenario==="access")return new Response("open");
 return Response.redirect("https://test.cloudflareaccess.com/cdn-cgi/access/login/"+u.hostname);
};
const {restore}=await import(pathToFileURL(join(root,"tools/extension/pilot/rehearsal.mjs")).href);
