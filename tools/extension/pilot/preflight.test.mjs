import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {checkAccess,checkPolicy,checkFlags,validatePrior} from "./preflight.mjs";
const site="https://licita.lunaris.dev.br";
test("Piloto · exige Access no edital e política atual acessível sem login",async()=>{
 const routes=[];
 const access=async (url,options)=>{
  routes.push(url.pathname);
  assert.equal(url.searchParams.get("client"),"ogomjlkpncpcecpkpgmkobgaikkflgjp");
  assert.equal(options.redirect,"manual");
  assert.equal(options.credentials,"omit");
  return Response.redirect("https://test.cloudflareaccess.com/cdn-cgi/access/login/"+url.host+"?k=example");
 };
 await checkAccess(site,access);
 assert.deepEqual(routes,["edital","conectar","painel"].map(path=>"/api/v1/piloto/"+path));
 for(const miss of [...routes])await assert.rejects(checkAccess(site,(u,opts)=>u.pathname===miss?new Response("aberta"):access(u,opts)),/ACCESS/);
 await assert.rejects(checkAccess(site,async()=>Response.redirect("https://test.cloudflareaccess.com/cdn-cgi/access/login/licita.lunaris.dev.br.other")),/ACCESS/);
 await assert.rejects(checkAccess(site,async()=>new Response("aberta")),/ACCESS/);
 await assert.rejects(checkPolicy(site,async()=>Response.redirect(site+"/login")),/NAO_PUBLICA/);
 const html=s=>new Response(s,{headers:{"content-type":"text/html; charset=UTF-8"}});
 await assert.rejects(checkPolicy(site,async()=>html("SPA")),/DESATUALIZADA/);
 await checkPolicy(site,async url=>{
  assert.equal(url.href,site+"/privacidade/");
  return html(readFileSync("web/ui/public/privacidade/index.html","utf8"));
 });
});
test("Piloto · bloqueia flags conflitantes do Worker prévio",()=>{
 const ok=[{name:"LICITA_DRIVE_CONNECT_ENABLED",text:"f8_drive_connect_v1"},{name:"LICITA_PROD_F8_DRIVE_ENABLED",text:"f8_drive_live"}];
 checkFlags(ok);
 assert.throws(()=>checkFlags([...ok,{name:"LICITA_PROD_F8_ENABLED"}]),/AMBIENTE/);
 assert.throws(()=>checkFlags([ok[0],{...ok[1],text:"disabled"}]),/FLAG/);
});
test("R165A · atualização exclusiva da M023, piloto anterior intacto e destinos iguais",()=>{
 const pins="a".repeat(64)+","+"b".repeat(64);
 const prior=[{name:"LICITA_PILOT_ENABLED",text:"pncp_v1"},
  {name:"LICITA_PILOT_CLIENTS",text:"ogomjlkpncpcecpkpgmkobgaikkflgjp"},
  {name:"LICITA_PILOT_PINS",text:pins}];
 validatePrior("ativar",[]);
 validatePrior("atualizar",prior,23,pins);
 assert.throws(()=>validatePrior("ativar",prior),/JA_ATIVO/);
 assert.throws(()=>validatePrior("atualizar",prior,22,pins),/M023/);
 assert.throws(()=>validatePrior("atualizar",prior,23,pins.replaceAll("b","a")),/DESTINOS/);
 for(const invalid of [[],prior.slice(1),[...prior,{name:"LICITA_PILOT_PANEL",text:"prospect_v1"}],
  ...prior.map((_,i)=>prior.map((b,j)=>i===j?{...b,text:"outro"}:b))]){
  assert.throws(()=>validatePrior("atualizar",invalid,23,pins),/DIVERGENTE/);
 }
});
