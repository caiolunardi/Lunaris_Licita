// Run only from the pinned isolated checkout. The account is never selected by a default project.
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,writeFileSync,existsSync,rmSync,readdirSync,statSync} from "node:fs";
import {homedir,tmpdir} from "node:os";
import {join} from "node:path";
import {root,hash,check,plan} from "../h0/plan.mjs";
import {verifyProvenance} from "../../deploy/build-provenance.mjs";
import {pins,restore,rehearsal,verifyRemote,verifyContents,validate} from "./rehearsal.mjs";
import {storeClient} from "../../../web/ui/worker/pilot-client.mjs";
import {checkAccess,checkPolicy,checkFlags,validatePrior} from "./preflight.mjs";
import {checkout,readApproval,generalConfig,generalVersion,published} from "./c1a-gate.mjs";
const name="lunaris-licita",database=name+"-prod",uuid="8f844480-af15-4917-9d48-1a0b40e9f7ec";
const accountHash="15deb0c59ab2fb25138800030c89aa1148f7d9a592a69bb5e20e13df81818098";
const emit=(event,o={})=>console.log(JSON.stringify({etapa:"PILOTO_"+event,...o}));
const read=f=>readFileSync(f,"utf8");
const cfg=join(root,"pilot.generated.json");
const cli=join(root,"web/ui/node_modules/wrangler/bin/wrangler.js");
let stage="ENTRADA",changed=false;
try{
 const [action,commit,...rest]=process.argv.slice(2);
 check(["ativar","atualizar","migrar-cliente","corrigir-painel","corrigir-drive","corrigir-c1a"].includes(action)&&/^[0-9a-f]{40}$/.test(commit)&&rest.length===0,"MODO");
 const git=(...args)=>execFileSync("git",args,{cwd:root,encoding:"utf8"}).trim();
 check(git("rev-parse","HEAD")===commit&&!git("status","--porcelain","--untracked-files=no"),"CHECKOUT");
 const c1a=action==="corrigir-c1a";
 const general=JSON.parse(read(join(root,"tools/deploy/prod-deploy-policy.json")));
 const verifyC1a=()=>{checkout(commit,git,process.env);return readApproval(process.env,commit);};
 const evidence=c1a?verifyC1a():null;
 const emails=JSON.parse(process.env.LICITA_TESTERS);
 check(emails.length===2&&emails.every(x=>/^[a-z0-9.]+@gmail\.com$/.test(x)),"CONTAS");
 check(hash(emails.join("\n"))==="dbcb11fc15a9fb22349539802b7238f95c46401fd716f833bcb28f65377661c2","TESTADORES");
 const {migrations}=plan();
 check(migrations.length===23&&migrations.at(-1).name==="0023_extensao_documental.sql","PLANO");
 const config=JSON.parse(read(join(root,"wrangler.jsonc")));
 const [binding]=config.d1_databases;
 check(config.name===name&&config.d1_databases.length===1&&binding.binding==="DB"&&binding.database_id===uuid&&binding.database_name===database&&binding.migrations_dir==="migrations"&&config.keep_vars===true&&!config.workers_dev&&!config.preview_urls&&config.main==="./web/ui/worker/index.mjs"&&config.vars.APP_ORIGIN==="https://licita.lunaris.dev.br","CONFIG");
 check(existsSync(join(root,config.assets.directory,"index.html"))&&JSON.parse(read(join(root,"web/ui/node_modules/wrangler/package.json"))).version==="4.158.0","BUILD");
 check(!verifyProvenance(root,commit),"PROVENIENCIA");
 if(c1a){generalConfig(config,general,read(join(root,general.arquivoTravaF11)));const ui=Number(git("log","-1","--format=%ct","--","web/ui"))*1000;check(Number.isFinite(ui)&&ui>0&&statSync(join(root,config.assets.directory,"index.html")).mtimeMs>=ui,"C1A_ASSETS");}
 const policy=join(root,config.assets.directory,"privacidade/index.html");
 check(existsSync(policy)&&read(policy).includes('id="extensao"')&&read(policy).includes("Na versão 0.8"),"POLITICA_AUSENTE");
 const backup=mkdtempSync(join(process.env.LOCALAPPDATA||homedir(),"Licita-Backup-"));
 const env={...process.env,CI:"true",WRANGLER_SEND_METRICS:"false",NO_COLOR:"1",CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV:"false"};
 for(const k of Object.keys(env))if(/^(CF_|CLOUDFLARE_|LICITA_|WRANGLER_(CONFIG|API|ENV|PROFILE))/.test(k))delete env[k];
 const run=(...args)=>{
  const out=execFileSync(process.execPath,[cli,...args,"--config",cfg],{env,cwd:root,encoding:"utf8",
   timeout:420000,maxBuffer:48*1024*1024,stdio:["ignore","pipe","pipe"]});
  return args.includes("--json")?JSON.parse(out):out;
 };
 const save=()=>writeFileSync(cfg,JSON.stringify(config),{mode:0o600});
 save();
 stage="SESSAO";
 const w=run("whoami","--json"),a=w.accounts?.filter(x=>hash(x.id)===accountHash);
 check(w.loggedIn&&a?.length===1,"SESSAO_LUNARIS");
 env.CLOUDFLARE_ACCOUNT_ID=config.account_id=a[0].id;
 save();
 const list=run("d1","list","--json");
 check(list.filter(x=>x.name===database&&x.uuid===uuid).length===1,"DB");
 const query=sql=>{
  const r=run("d1","execute","DB","--remote","--json","--command",sql);
  check(r.length===1&&r[0].success&&Array.isArray(r[0].results),"LEITURA");
  return r[0].results;
 };
 const version=()=>{
  const v=run("deployments","list","--name",name,"--json").at(-1)?.versions;
  check(v?.length===1&&v[0].percentage===100&&/^[0-9a-f-]{36}$/.test(v[0].version_id),"VERSAO");
  return v[0].version_id;
 };
 const bindings=id=>{
  const d=run("versions","view",id,"--name",name,"--json");
  if(c1a)generalVersion(d,general);
  const b=d.resources?.bindings||d.bindings||[];
  check(b.some(x=>x.name==="DB"&&x.type==="d1"&&(x.id||x.database_id)===uuid),"BINDING");
  for(const key of ["ACCESS_TEAM_DOMAIN","ACCESS_AUD","GOOGLE_DRIVE_CLIENT_ID","GOOGLE_DRIVE_CLIENT_SECRET","DRIVE_TOKEN_ENCRYPTION_KEY","LICITA_DRIVE_CONNECT_ENABLED","LICITA_PROD_F8_DRIVE_ENABLED"])
   check(b.some(x=>x.name===key),"FALTA_"+key);
  checkFlags(b);
  return b;
 };
 stage="WORKER_ATUAL";
 const old=version();
 if(["corrigir-painel","corrigir-drive","corrigir-c1a"].includes(action)){
  // Require the observed full-traffic publication and an unambiguous prefix.
  const prefix=c1a?"61c98a91":action==="corrigir-drive"?"d1462af6":"f48b8c0f";
  const matches=run("deployments","list","--name",name,"--json").flatMap(d=>d.versions).map(v=>v.version_id).filter(v=>v.startsWith(prefix));
  check(old.startsWith(prefix)&&new Set(matches).size===1&&matches[0]===old,"VERSAO_HOTFIX_DIVERGENTE");
 }
 const prior=bindings(old);
 if(action==="ativar")validatePrior(action,prior);
 writeFileSync(join(backup,"anterior.txt"),old);
 emit("CONTA_OK",{versao:old.slice(0,8)});
 stage="ACCESS";
 await checkAccess(config.vars.APP_ORIGIN);
 emit("ACCESS_OK");
 stage="BACKUP";
 const file=join(backup,"antes.sql");
 run("d1","export","DB","--remote","--output",file);
 const digest=hash(readFileSync(file));
 writeFileSync(join(backup,"antes.sha256"),digest+"  antes.sql\n");
 const db=restore(read(file));
 const n=db.prepare("SELECT count(*) n FROM d1_migrations").get().n;
 check(c1a?n===23:n===22||n===23,"MIGRACOES");
 validate(db,n);
 verifyRemote(db,query);
 const fingerprints=pins(db,emails);
 validatePrior(action,prior,n,fingerprints);
 emit("BACKUP_OK",{sha256:digest,migracoes:n,empresas:2,pastas:2});
 stage="ENSAIO";
 if(n===22)emit("ENSAIO_OK",rehearsal(db));
 Object.assign(config.vars,{LICITA_PILOT_PINS:fingerprints,LICITA_PILOT_CLIENTS:storeClient,LICITA_PILOT_ENABLED:"pncp_v1",LICITA_PILOT_PANEL:"prospect_v1"});
 save();
 stage="BUILD_WORKER";
 if(c1a){
  generalConfig(config,general,read(join(root,general.arquivoTravaF11)));
  const out=mkdtempSync(join(tmpdir(),"licita-c1a-dry-"));
  try{
   const dry=run("deploy","--name",name,"--dry-run","--keep-vars","--outdir",out);
   check(/env\.DB \(lunaris-licita-prod\)/.test(dry),"C1A_DRY_DB");
   const bundle=readdirSync(out).filter(f=>f.endsWith(".js")).map(f=>read(join(out,f))).join("\n");
   const modes=[...bundle.matchAll(/F11_GATE_MODE\s*=\s*"([A-Z0-9_]+)"/g)].map(m=>m[1]);
   check(modes.length&&modes.every(m=>m===general.modoF11),"C1A_DRY_F11");
   emit("C1A_DRY_OK",{bundleSha256:hash(bundle),commit});
  }finally{rmSync(out,{recursive:true,force:true});}
 }else run("deploy","--dry-run","--keep-vars");
 check(git("rev-parse","HEAD")===commit&&!git("status","--porcelain","--untracked-files=no"),"CHECKOUT");
 check(hash(readFileSync(file))===digest&&version()===old,"MUDANCA");
 if(n===22){
  stage="RECONFERENCIA";
  const original=restore(read(file));
  verifyRemote(original,query);
  original.close();
  stage="M023";
  changed=true;
  run("d1","migrations","apply","DB","--remote");
 }
 stage="POS_M023";
 verifyRemote(db,query);
 const afterFile=join(backup,"apos.sql");
 run("d1","export","DB","--remote","--output",afterFile);
 const postDigest=hash(readFileSync(afterFile));
 writeFileSync(join(backup,"apos.sha256"),postDigest+"  apos.sql\n");
 const after=restore(read(afterFile));
 validate(after,23);
 check(pins(after,emails)===fingerprints,"DESTINOS");
 const preserved=verifyContents(db,after);
 db.close();
 after.close();
 emit("M023_OK",{migracoes:23,tabelasConferidas:preserved});
 stage="PUBLICACAO";
 check(hash(readFileSync(file))===digest&&hash(readFileSync(afterFile))===postDigest,"BACKUP_ALTERADO");
 check(version()===old&&!verifyProvenance(root,commit)&&!git("status","--porcelain","--untracked-files=no"),"VERSAO_ALTERADA");
 if(c1a){
  check(JSON.stringify(verifyC1a())===JSON.stringify(evidence),"C1A_EVIDENCIA_ALTERADA");
  validatePrior(action,bindings(old),23,fingerprints);
  check(version()===old,"VERSAO_ALTERADA");
  emit("C1A_AUTORIZADO",{commit,...evidence});
 }
 changed=true;
 const output=run("deploy","--name",name,"--keep-vars","--message",c1a?"AUD03 C1A "+commit:"Piloto PNCP "+commit.slice(0,12));
 stage="VERIFICACAO";
 const current=version();
 check(current!==old,"SEM_PUBLICACAO");
 if(c1a)published(old,current,output);
 writeFileSync(join(backup,"publicada.txt"),current);

 const active=bindings(current);
 for(const k of ["LICITA_PILOT_ENABLED","LICITA_PILOT_CLIENTS","LICITA_PILOT_PINS","LICITA_PILOT_PANEL"])
  check(active.some(x=>x.name===k&&x.text===config.vars[k]),"CONFIG_PILOTO");
 await checkAccess(config.vars.APP_ORIGIN);
 stage="PRIVACIDADE";
 await checkPolicy(config.vars.APP_ORIGIN);
 emit("PRIVACIDADE_OK");
 emit("PUBLICADO",{versao:current.slice(0,8),aguardando:"TESTE_REAL",...(c1a?{commit,rollbackVersion:old,activeVersion:current}:{})});
}catch(e){
 const motivo=/^[A-Z0-9_]{2,90}$/.test(e.message)?e.message:"FALHA_LOCAL_OU_REMOTA";
 emit("INTERROMPIDO",{fase:stage,motivo,possivelAlteracao:changed});
 process.exitCode=1;
}finally{rmSync(cfg,{force:true});}
