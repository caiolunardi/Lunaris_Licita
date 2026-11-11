import test from "node:test";
import assert from "node:assert/strict";
import entry from "../src/hml/a1-ui-entry.mjs";
import {A1_HML_ORIGIN,A1_HML_STAGE,A1_HML_ENABLE} from "../ui/worker/a1-runtime-gate.mjs";

const calls=[];
const env={
 DB:{prepare(){},batch(){}},
 A1_HML_ORIGIN,APP_ORIGIN:A1_HML_ORIGIN,
 A1_HML_STAGE,A1_HML_ENABLED:A1_HML_ENABLE,
 ASSETS:{async fetch(req){
  calls.push(new URL(req.url).pathname);
  return new Response(req.url.includes("missing.js")?"<html>index</html>":"<html>ok</html>",{
   headers:{"content-type":req.url.includes("/assets/")?
     (req.url.includes("missing.js")?"text/html":"application/javascript"):"text/html"}
  });
 }}
};
const req=(path,origin=A1_HML_ORIGIN,method="GET")=>
 new Request(origin+path,{method});

test("A1 HML UI: HTML so no host correto, sem desligar gates",async()=>{
 assert.equal((await entry.fetch(req("/"),env)).status,302);
 for(const path of ["/identidade","/orgaos","/fornecedores","/assets/main.js"]){
  const response=await entry.fetch(req(path),env);
  assert.equal(response.status,200,path);
  assert.equal(response.headers.get("x-robots-tag"),"noindex, nofollow, noarchive");
 }
 assert.deepEqual(calls,["/identidade","/orgaos","/fornecedores","/assets/main.js"]);
});

test("A1 HML UI: hosts, metodos, rotas futuras e assets de fallback bloqueados",async()=>{
 const total=calls.length;
 for(const [path,origin,method] of [
  ["/identidade","https://licita.lunaris.dev.br","GET"],
  ["/assets/main.js","https://outro.lunaris.dev.br","GET"],
  ["/identidade",A1_HML_ORIGIN,"POST"],
  ["/financeiro",A1_HML_ORIGIN,"GET"],
  ["/licitacoes",A1_HML_ORIGIN,"GET"],
  ["/notas-fiscais",A1_HML_ORIGIN,"GET"],
  ["/api/v1/companies/e1/tenders",A1_HML_ORIGIN,"GET"],
  ["/__hml/d1-auditoria",A1_HML_ORIGIN,"GET"],
  ["/assets/..%2Fsecret",A1_HML_ORIGIN,"GET"],
  ["/assets/missing.js",A1_HML_ORIGIN,"GET"]
 ]){
  const response=await entry.fetch(req(path,origin,method),env);
  assert.equal(response.status,503,path);
 }
 assert.equal(calls.length,total+1); // apenas o asset inexistente chega ao binding.
});

test("A1 HML UI: fail closed sem binding, variaveis, D1 ou no host workers.dev",async()=>{
 for(const envChange of [
  {...env,ASSETS:null},
  {...env,DB:null},
  {...env,A1_HML_ENABLED:"off"},
  {...env,APP_ORIGIN:"https://licita.lunaris.dev.br"}
 ]){
  assert.equal((await entry.fetch(req("/identidade"),envChange)).status,503);
 }
 assert.equal((await entry.fetch(req("/identidade","https://lunaris-licita-hml.example.workers.dev"),env)).status,503);
 assert.equal((await entry.fetch(req("/api/v1/me"),{...env,A1_HML_ENABLED:"off"})).status,503);
});


test("A1 HML UI: revalidacao ETag 304 nao pode virar 503",async()=>{
 const assetEnv={...env,ASSETS:{async fetch(){
  return new Response(null,{status:304,headers:{etag:'"asset-v1"'}});
 }}};
 const conditional=new Request(A1_HML_ORIGIN+"/assets/index-abc.js",{
  headers:{"if-none-match":'"asset-v1"'}
 });
 const result=await entry.fetch(conditional,assetEnv);
 assert.equal(result.status,304);
 assert.equal(result.body,null);
 assert.equal(result.headers.get("etag"),'"asset-v1"');
 assert.equal(result.headers.get("x-content-type-options"),"nosniff");
 assert.equal(result.headers.get("x-robots-tag"),"noindex, nofollow, noarchive");
 // Sem pedido condicional, 304 sem motivo continua fail-closed.
 assert.equal((await entry.fetch(req("/assets/index-abc.js"),assetEnv)).status,503);
});

test("A1 HML UI: asset inexistente e HTML de fallback seguem 503",async()=>{
 const missingEnv={...env,ASSETS:{async fetch(){
  return new Response(null,{status:404});
 }}};
 assert.equal((await entry.fetch(req("/assets/index-absent.js"),missingEnv)).status,503);
 const htmlEnv={...env,ASSETS:{async fetch(){
  return new Response("<html>fallback</html>",{
   status:200,headers:{"content-type":"text/html"}
  });
 }}};
 assert.equal((await entry.fetch(req("/assets/index-absent.js"),htmlEnv)).status,503);
});
