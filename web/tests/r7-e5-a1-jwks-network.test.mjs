import test from "node:test";
import assert from "node:assert/strict";
import {authenticateAccess,SecurityError} from "../src/r7/security.mjs";

const issuer="https://a1-network-error-test.cloudflareaccess.com";
const env={ACCESS_TEAM_DOMAIN:issuer,ACCESS_AUD:"a1-hml-aud-test"};
const request=new Request("https://licita-hml.lunaris.dev.br/api/v1/me",{
 headers:{"cf-access-jwt-assertion":"synthetic.not-a.jwt"}
});

test("A1 JWKS: rejeicao de rede vira 503 codigo sanitizado, sem exibir dados",async()=>{
 await assert.rejects(
  ()=>authenticateAccess(request,env,async()=>{throw Error("private_url_or_secret_must_not_leak");}),
  error=>error instanceof SecurityError &&
   error.status===503 && error.code==="access_keys_unavailable" &&
   !String(error.message).includes("private_url_or_secret_must_not_leak")
 );
});
test("A1 JWKS: resposta HTTP nao-ok vira 503, sem revelar corpo externo",async()=>{
 await assert.rejects(
  ()=>authenticateAccess(request,env,async()=>new Response("secret", {status:502})),
  error=>error instanceof SecurityError && error.status===503 && error.code==="access_keys_unavailable"
 );
});

async function captureProductionJwksLogs(call){
 const events=[],saved=console.warn;
 console.warn=(...args)=>events.push(args);
 try{
   await assert.rejects(call,error=>error instanceof SecurityError &&
     error.code==="access_keys_unavailable"&&error.status===503);
 }finally{console.warn=saved;}
 return events;
}
const productionEnv={
 ...env,
 APP_ORIGIN:"https://licita.lunaris.dev.br",
 LICITA_PROD_F1F2_ENABLED:"f1_f2_live"
};
test("PROD: erro de egress gera somente diagnóstico estático, sem token ou exceção",async()=>{
 const events=await captureProductionJwksLogs(()=>
  authenticateAccess(request,productionEnv,async()=>{
   throw Error("PRIVATE_NETWORK_DETAIL_DO_NOT_LOG");
  }));
 assert.deepEqual(events,[["LICITA_PROD_JWKS_FETCH","fetch_rejected"]]);
 assert.ok(!JSON.stringify(events).includes("PRIVATE_NETWORK_DETAIL"));
 assert.ok(!JSON.stringify(events).includes(issuer));
 assert.ok(!JSON.stringify(events).includes("synthetic.not-a.jwt"));
});
test("PROD: erro HTTP revela só status numérico; não libera autenticação",async()=>{
 const events=await captureProductionJwksLogs(()=>
  authenticateAccess(request,productionEnv,async()=>new Response(
   "SENSITIVE_RESPONSE_DO_NOT_LOG",{status:403}
  )));
 assert.deepEqual(events,[["LICITA_PROD_JWKS_FETCH","http_403"]]);
 assert.ok(!JSON.stringify(events).includes("SENSITIVE_RESPONSE"));
});
test("HML e ambientes sem flags PROD não emitem diagnóstico do PROD",async()=>{
 const events=await captureProductionJwksLogs(()=>
  authenticateAccess(request,env,async()=>{throw Error("network");}));
 assert.deepEqual(events,[]);
});

test("PROD: Workerd usa redirect manual suportado e recusa HTTP 302",async()=>{
 const events=await captureProductionJwksLogs(()=>
  authenticateAccess(request,productionEnv,async(url,init)=>{
   assert.equal(url,issuer+"/cdn-cgi/access/certs");
   assert.equal(init.redirect,"manual");
   assert.equal(init.method,"GET");
   assert.equal(init.headers.accept,"application/json");
   return new Response(null,{status:302,headers:{location:"https://redirect.invalid/test"}});
  }));
 assert.deepEqual(events,[["LICITA_PROD_JWKS_FETCH","http_302"]]);
});
