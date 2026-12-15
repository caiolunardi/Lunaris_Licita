// TEST ONLY. All external commands and fetch are simulated. No production bypass.
import child from "node:child_process";
import {syncBuiltinESMExports} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
const root=process.env.C1A_TEST_ROOT,dir=process.env.C1A_TEST_STATE,scenario=process.env.C1A_TEST_SCENARIO,head=process.env.C1A_TEST_HEAD;
if(!root||!dir||resolve(process.cwd())!==resolve(root))throw Error("sandbox required");
const policy=JSON.parse(readFileSync(join(root,"tools/deploy/prod-deploy-policy.json"),"utf8"));
const stateFile=join(dir,"state.json"),read=()=>JSON.parse(readFileSync(stateFile,"utf8")),save=s=>writeFileSync(stateFile,JSON.stringify(s));
const originalSpawn=child.spawnSync;
child.spawnSync=(cmd,args,opts)=>{
 if(cmd!==process.execPath||resolve(args[0])!==resolve(root,"tools/deploy/prod-deploy.mjs")||resolve(opts.cwd)!==resolve(root))throw Error("sandbox spawn denied");
 return originalSpawn(cmd,args,opts);
};
child.execFileSync=(cmd,args,opts)=>{
 const s=read(),out=x=>typeof x==="string"?x:JSON.stringify(x);s.commands.push(cmd==="git"?"git":cmd==="gh"?"gh":"wrangler");save(s);
 if(cmd==="git"){
  const a=args[0]==="-C"?args.slice(2):args,g=a.join(" ");
  const answers={"rev-parse --show-toplevel":root,"remote get-url origin":"https://github.com/caiolunardi/Lunaris_Licita.git","rev-parse --abbrev-ref HEAD":scenario==="branch"?"fix/aud03-c1a-documentos":"main","rev-parse HEAD":head,["merge-base "+process.env.C1A_TEST_BASELINE+" "+head]:process.env.C1A_TEST_BASELINE,"status --porcelain --untracked-files=no":"","status --porcelain":"","log -1 --format=%ct -- web/ui":"1700000000","ls-remote --exit-code origin refs/heads/main":(scenario==="remota"?"b".repeat(40):head)+"\trefs/heads/main"};
  if(!Object.hasOwn(answers,g))throw Error("unexpected git");return answers[g]+"\n";
 }
 if(cmd==="gh"){
  if(args[0]!=="api"||!args[1].startsWith("repos/caiolunardi/Lunaris_Licita/actions/runs/123"))throw Error("unexpected gh");
  return out(args[1].includes("/jobs?")?{total_count:1,jobs:[{name:"contract",head_sha:head,status:"completed",conclusion:"success",steps:["Regressões com jornada obrigatória do painel e consentimento","Chromium MV3 real em laboratório isolado (contrato anterior)"].map(name=>({name,conclusion:"success"}))}]}:{id:123,head_sha:scenario==="ci_sha"?"b".repeat(40):head,status:"completed",conclusion:scenario==="ci_falha"?"failure":"success",event:"push",head_branch:"fix/aud03-c1a-documentos",path:".github/workflows/aud03-c1a.yml",repository:{full_name:"caiolunardi/Lunaris_Licita"}});
 }
 if(cmd!==process.execPath||!["node_modules/wrangler/bin/wrangler.js","web/ui/node_modules/wrangler/bin/wrangler.js"].some(p=>resolve(args[0])===resolve(root,p)))throw Error("unexpected child");
 // Generic profile is intentionally denied before deployment; its environment is outside N02.
 if(scenario!=="generico"&&Object.keys(opts.env).some(k=>/^(GH_|GITHUB_)/i.test(k)))s.ghLeak=true;
 save(s);const a=args.slice(1),dump=()=>readFileSync(join(dir,"dump.sql"),"utf8");
 if(a[0]==="whoami")return out({loggedIn:true,accounts:[{id:policy.contaCloudflare}]});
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
  writeFileSync(a[a.indexOf("--output")+1],data);return "";
 }
 if(a[0]==="d1"&&a[1]==="execute"){
  const db=restore(dump());try{return out([{success:true,results:db.prepare(a[a.indexOf("--command")+1]).all()}]);}finally{db.close();}
 }
 if(a[0]==="deploy"&&a.includes("--dry-run")){
  const p=a[a.indexOf("--outdir")+1];mkdirSync(p,{recursive:true});writeFileSync(join(p,"index.js"),'const F11_GATE_MODE="'+(scenario==="bundle"?"LAB":"ENCERRADO")+'";');
  return "env.DB (lunaris-licita-prod)";
 }
 if(a[0]==="deploy"){s.deploys++;s.current=s.next;save(s);return "Current Version ID: "+(scenario==="id"?"dddddddd-0000-4000-8000-000000000004":s.next);}
 throw Error("unapproved wrangler command");
};
syncBuiltinESMExports();
globalThis.fetch=async input=>{
 const u=new URL(String(input?.url||input));if(u.origin!==policy.dominio)throw Error("network disabled");
 if(u.pathname==="/privacidade/")return scenario==="privacidade"?new Response("not found",{status:404}):new Response(readFileSync(join(root,"web/ui/public/privacidade/index.html"),"utf8"),{headers:{"content-type":"text/html"}});
 if(scenario==="access")return new Response("open");
 return Response.redirect("https://test.cloudflareaccess.com/cdn-cgi/access/login/"+u.hostname);
};
const {restore}=await import(pathToFileURL(join(root,"tools/extension/pilot/rehearsal.mjs")).href);
