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

test("Piloto · migração explícita do cliente local para o da loja, sem trocar os destinos",()=>{
 const pins="a".repeat(64)+","+"b".repeat(64);
 const client="pjbdiomghcbjofgkhgkelakeibnmnbjp";
 const store="ogomjlkpncpcecpkpgmkobgaikkflgjp";
 const prior=(text=client)=>[{name:"LICITA_PILOT_ENABLED",text:"pncp_v1"},
  {name:"LICITA_PILOT_CLIENTS",text},{name:"LICITA_PILOT_PINS",text:pins}];
 const mode="migrar-cliente";
 validatePrior(mode,prior(),23,pins);
 assert.throws(()=>validatePrior("atualizar",prior(),23,pins),/DIVERGENTE/);
 assert.throws(()=>validatePrior("ativar",prior(),23,pins),/JA_ATIVO/);
 assert.throws(()=>validatePrior(mode,prior(),22,pins),/M023/);
 assert.throws(()=>validatePrior(mode,prior(),23,pins.split(",").reverse().join(",")),/DIVERGENTE/);
 for(const invalid of [[],prior(store),prior("x".repeat(32)),prior(client+","+store),prior().slice(1),
  [...prior(),{name:"LICITA_PILOT_PANEL",text:"prospect_v1"}],
  [...prior(),prior()[0]],prior().map(x=>({...x,text:undefined}))]){
  assert.throws(()=>validatePrior(mode,invalid,23,pins),/DIVERGENTE/);
 }
});

test("R165D · correção exclusiva de painel ativo M023 com os quatro parâmetros e destinos intactos",()=>{
 const pins="a".repeat(64)+","+"b".repeat(64);
 const ok=Object.entries({LICITA_PILOT_ENABLED:"pncp_v1",LICITA_PILOT_CLIENTS:"ogomjlkpncpcecpkpgmkobgaikkflgjp",LICITA_PILOT_PINS:pins,LICITA_PILOT_PANEL:"prospect_v1"}).map(([name,text])=>({name,text}));
 validatePrior("corrigir-painel",ok,23,pins);
 assert.throws(()=>validatePrior("corrigir-painel",ok,22,pins),/M023/);
 for(const bad of [ok.slice(0,3),[...ok,ok[0]],...ok.map((_,i)=>ok.map((x,j)=>i===j?{...x,text:"outro"}:x))])
  assert.throws(()=>validatePrior("corrigir-painel",bad,23,pins),/DIVERGENTE/);
 assert.throws(()=>validatePrior("atualizar",ok,23,pins),/DIVERGENTE/);
});

test("R165E · atualização apenas do piloto ativo M023 e destinos idênticos",()=>{
 const pins="a".repeat(64)+","+"b".repeat(64);
 const ok=Object.entries({LICITA_PILOT_ENABLED:"pncp_v1",LICITA_PILOT_CLIENTS:"ogomjlkpncpcecpkpgmkobgaikkflgjp",LICITA_PILOT_PINS:pins,LICITA_PILOT_PANEL:"prospect_v1"}).map(([name,text])=>({name,text}));
 validatePrior("corrigir-drive",ok,23,pins);
 assert.throws(()=>validatePrior("corrigir-drive",ok,22,pins),/M023/);
 for(const bad of [ok.slice(0,3),[...ok,ok[0]],...ok.map((_,i)=>ok.map((x,j)=>i===j?{...x,text:"outro"}:x))])
  assert.throws(()=>validatePrior("corrigir-drive",bad,23,pins),/DIVERGENTE/);
});
