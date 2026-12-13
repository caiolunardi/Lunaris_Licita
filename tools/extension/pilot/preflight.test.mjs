import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {checkAccess,checkPolicy,checkFlags} from "./preflight.mjs";
const site="https://licita.lunaris.dev.br";
test("Piloto · exige Access no edital e política atual acessível sem login",async()=>{
 const access=async (url,options)=>{
  assert.equal(url.searchParams.get("client"),"ogomjlkpncpcecpkpgmkobgaikkflgjp");
  assert.equal(options.redirect,"manual");
  assert.equal(options.credentials,"omit");
  return Response.redirect("https://test.cloudflareaccess.com/cdn-cgi/access/login/"+url.host+"?k=example");
 };
 await checkAccess(site,access);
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
