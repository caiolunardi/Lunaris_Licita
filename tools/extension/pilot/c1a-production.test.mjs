import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {reference,pins} from "./rehearsal.mjs";
import {preparePilot} from "./c1a-production.mjs";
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
 let drift=false;
 const wr=(...args)=>{
  calls.push(args);
  if(args[0]==="d1"&&args[1]==="export"){writeFileSync(args[args.indexOf("--output")+1],dump());return "";}
  if(args[0]==="d1"&&args[1]==="execute")return JSON.stringify([{success:true,results:db.prepare(args[args.indexOf("--command")+1]).all()}]);
  if(args[0]==="deployments")return JSON.stringify(drift?[{versions:[{version_id:next,percentage:100}]}]:deps);
  if(args[0]==="versions")return JSON.stringify(prior);
  throw Error("unapproved command");
 };
 const send=async url=>new URL(url).pathname==="/privacidade/"?new Response(readFileSync("web/ui/public/privacidade/index.html","utf8"),{headers:{"content-type":"text/html"}}):Response.redirect("https://test.cloudflareaccess.com/cdn-cgi/access/login/"+new URL(url).hostname);
 return {db,prior,calls,drift:()=>{drift=true;},input:{wr,policy,prior,active,deployments:deps,ctx:{emails,recheck:()=>{}},send,repo:join(dir,"repo"),env:{LOCALAPPDATA:dir}}};
}
test("C1A-R1: procedimento específico restaura M023 duas vezes e não publica nem migra",async t=>{
 const f=await fixture(t),p=await preparePilot(f.input),result=await p.verify();
 assert.equal(result.tables,73);assert.match(result.backupSha256,/^[0-9a-f]{64}$/);
 await p.post(f.prior,next);
 assert.equal(f.calls.filter(a=>a[0]==="d1"&&a[1]==="export").length,2);
 assert.ok(f.calls.every(a=>a[0]!=="deploy"&&a[1]!=="migrations"));
});
test("C1A-R1: mudança de conteúdo ou versão ativa bloqueia antes da publicação",async t=>{
 const f=await fixture(t),p=await preparePilot(f.input);
 f.db.exec("UPDATE empresas SET nome='Mudou' WHERE id='a'");
 await assert.rejects(p.verify(),/CONTEUDO_DIVERGENTE/);
 f.db.exec("UPDATE empresas SET nome='A' WHERE id='a'");
 f.drift();await assert.rejects(p.verify(),/C1A_VERSAO_ALTERADA/);
});
