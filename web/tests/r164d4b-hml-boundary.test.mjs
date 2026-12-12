import test from "node:test";
import assert from "node:assert/strict";
import {classifyHmlRequest,HML_AUTH,HML_API} from "../../tools/extension/r164d4b-hml-boundary.mjs";
const id="a".repeat(32),origin="chrome-extension://"+id;
const jwt={"cf-access-jwt-assertion":"synthetic-not-a-verified-JWT"};
const bearer={authorization:"Bearer "+"b".repeat(43),"content-type":"application/json",origin};
const check=(host,path,method="GET",headers={},extensionId=id)=>classifyHmlRequest(new Request(host+path,{method,headers}),extensionId);
const deny=(r,status)=>{assert.equal(r.eligible,false);assert.equal(r.status,status);};
test("R164D.4B: exact proposed HML hosts; production, old HML and loopback never eligible",()=>{
 for(const host of ["https://licita.lunaris.dev.br","https://licita-hml.lunaris.dev.br","https://licita.local.test","http://licita-ext-api-hml.lunaris.dev.br",HML_API+".invalid",HML_API+":8443"])
  deny(check(host,"/api/v1/extension/me","GET",bearer),404);
 deny(check(HML_API,"/api/v1/extension/me","GET",bearer,"invalid"),503);
});
test("R164D.4B: web only through Access JWT verification; bearer cannot replace Access",()=>{
 for(const path of ["/extensao/autorizar","/extensao/receber","/extensao/conectados"]){
  deny(check(HML_AUTH,path),401);deny(check(HML_AUTH,path,"GET",bearer),401);
  assert.deepEqual(check(HML_AUTH,path,"GET",jwt),{eligible:true,gate:"VERIFY_ACCESS_JWT_AND_ROUTE_CONTRACT"});
 }
 deny(check(HML_AUTH,"/extensao/autorizar","POST",jwt),403);
 deny(check(HML_AUTH,"/extensao/revogar","POST",{...jwt,origin:HML_API}),403);
 assert.equal(check(HML_AUTH,"/extensao/autorizar","POST",{...jwt,origin:HML_AUTH}).eligible,true);
 deny(check(HML_AUTH,"/extensao/revogar","GET",jwt),405);
 deny(check(HML_AUTH,"/extensao/autorizar?x=1","POST",{...jwt,origin:HML_AUTH}),403);
});
test("R164D.4B: no cross-surface, commercial import, arbitrary path or global bypass",()=>{
 for(const path of ["/","/health","/api","/api/v1/companies/e1/files","/api/v1/extension/pncp/import","/api/v1/extension/me/","/api/v1/extension/%6de","/api/v1/extension/other","/extensao/autorizar"])
  deny(check(HML_API,path,"GET",bearer),404);
 for(const path of ["/api/v1/extension/me","/api/v1/extension/auth/exchange","/api/v1/companies/e1","/","/health"])
  deny(check(HML_AUTH,path,"GET",jwt),404);
});
test("R164D.4B: exchange requires PKCE handler, JSON and rate limit; no token or cookie fallback",()=>{
 const path="/api/v1/extension/auth/exchange";
 assert.deepEqual(check(HML_API,path,"POST",{"content-type":"application/json",origin}),{eligible:true,gate:"VERIFY_ONE_TIME_CODE_PKCE_AND_RATE_LIMIT"});
 deny(check(HML_API,path,"POST",bearer),401);
 deny(check(HML_API,path,"POST",{cookie:"CF_Authorization=synthetic"}),401);
 deny(check(HML_API,path,"GET"),405);
 deny(check(HML_API,path,"POST"),415);
 deny(check(HML_API,path,"POST",{"content-type":"application/json",origin:"https://pncp.gov.br"}),403);
});
test("R164D.4B: protected API only passes candidate bearer to actual verification",()=>{
 for(const [path,method] of [["me","GET"],["auth/revoke","POST"],["pncp/status","POST"],["pncp/preview","POST"],["pncp/documents-import","POST"],["pncp/documents-reconcile","POST"],["pncp/documents-status","POST"],["pncp/documents-pending","POST"],["pncp/documents-abandon","POST"],["compras/resolve","POST"]]){
  const p="/api/v1/extension/"+path;
  deny(check(HML_API,p,method),401);
  deny(check(HML_API,p,method,jwt),401);
  deny(check(HML_API,p,method,{...bearer,cookie:"session=synthetic"}),401);
  deny(check(HML_API,p,method,{...bearer,"cf-access-client-secret":"synthetic"}),401);
  deny(check(HML_API,p,method,{...bearer,origin:"chrome-extension://"+"c".repeat(32)}),403);
  deny(check(HML_API,p+"?token=synthetic",method,bearer),401);
  assert.deepEqual(check(HML_API,p,method,bearer),{eligible:true,gate:"VERIFY_BEARER_SCOPE_SESSION_TENANT_ACL"});
  deny(check(HML_API,p,"OPTIONS",bearer),405);
 }
});
test("R164D.4B: Origin is not a credential and missing Origin does not waive bearer",()=>{
 const p="/api/v1/extension/me";
 deny(check(HML_API,p,"GET",{origin}),401);
 assert.equal(check(HML_API,p,"GET",{authorization:bearer.authorization}).gate,"VERIFY_BEARER_SCOPE_SESSION_TENANT_ACL");
 deny(check(HML_API,p,"GET",{authorization:"Bearer invalid"}),401);
});
