import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync,sign,webcrypto} from "node:crypto";
import {authenticateAccess,parsePinnedAccessJwks,SecurityError} from "../src/r7/security.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;

const issuer="https://a1-pin-test.cloudflareaccess.com";
const audience="a1-pin-audience";
const origin="https://licita-hml.lunaris.dev.br";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={
 ...publicKey.export({format:"jwk"}),kid:"a".repeat(64),alg:"RS256",use:"sig"
};
const now=Date.now();
const pin=(expiry=new Date(now+4*24*3600*1000).toISOString(),keys=[jwk])=>
 JSON.stringify({expiresAt:expiry,keys});
const env={
 A1_HML_ENABLED:"f1_f2_only",A1_HML_STAGE:"a1_hml_synthetic_only",
 A1_HML_ORIGIN:origin,APP_ORIGIN:origin,
 ACCESS_TEAM_DOMAIN:issuer,ACCESS_AUD:audience,
 ACCESS_JWKS_PIN:pin()
};
function jwt(subject="test-pinned-user",options={}){
 const t=Math.floor(Date.now()/1000);
 const b64=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
 const head=b64({alg:"RS256",kid:jwk.kid});
 const payload=b64({sub:subject,iss:issuer,aud:[audience],iat:t-1,exp:t+120,...options});
 const data=head+"."+payload;
 return data+"."+sign("RSA-SHA256",Buffer.from(data),privateKey).toString("base64url");
}
const request=token=>new Request(origin+"/api/v1/me",{
 headers:{"cf-access-jwt-assertion":token}
});
const failedFetch=async()=>{throw Error("PRIVATE_NETWORK_DETAIL_NEVER_LOG");};
async function quiet(run){
 const old=console.warn,logs=[];
 console.warn=(...args)=>logs.push(args);
 try{return {value:await run(),logs};}finally{console.warn=old;}
}
test("A1 pin: fetch falha mas assina RS256 e valida issuer/audience, sem PII em logs",async()=>{
 const {value,logs}=await quiet(()=>authenticateAccess(request(jwt()),env,failedFetch));
 assert.equal(value.subject,"test-pinned-user");
 assert.equal(value.issuer,issuer);
 assert.equal(value.tokenSha256.length,64);
 assert.deepEqual(logs,[["A1_HML_JWKS_FALLBACK","fetch_rejected","short_lived_pin"]]);
 assert.equal(JSON.stringify(logs).includes("PRIVATE_NETWORK_DETAIL"),false);
 assert.equal(JSON.stringify(logs).includes("test-pinned-user"),false);
});
test("A1 pin: HTTP 403 também aceita assinatura válida, registra status somente",async()=>{
 const {value,logs}=await quiet(()=>authenticateAccess(request(jwt()),env,
  async()=>new Response("private response content",{status:403})));
 assert.equal(value.subject,"test-pinned-user");
 assert.deepEqual(logs,[["A1_HML_JWKS_FALLBACK","http_403","short_lived_pin"]]);
 assert.equal(JSON.stringify(logs).includes("private response content"),false);
});
test("A1 pin: assinatura, aud e exp falsos continuam 401",async()=>{
 for(const token of [
  jwt("user",{aud:"wrong"}),
  jwt("user",{exp:Math.floor(Date.now()/1000)-30}),
  jwt("user").split(".").map((part,index)=>
   index===2?(part[0]==="A"?"B":"A")+part.slice(1):part).join(".")
 ]){
  await assert.rejects(
   ()=>quiet(()=>authenticateAccess(request(token),env,failedFetch)),
   error=>error instanceof SecurityError&&error.status===401&&error.code==="invalid_token"
  );
 }
});
test("A1 pin: fora de HML e sem pin falham fechados",async()=>{
 for(const overrides of [
  {A1_HML_ENABLED:"off"},{A1_HML_STAGE:"prod"},
  {APP_ORIGIN:"https://licita.lunaris.dev.br"},
  {ACCESS_JWKS_PIN:undefined}
 ]){
  await assert.rejects(
   ()=>authenticateAccess(request(jwt()),{...env,...overrides},failedFetch),
   error=>error instanceof SecurityError&&error.status===503&&error.code==="access_keys_unavailable"
  );
 }
});
test("A1 pin: expirado, >7 dias, chave privada, algoritmo e JWK inválidos rejeitados",async()=>{
 const invalid=[
  pin(new Date(now-1000).toISOString()),
  pin(new Date(now+8*24*3600*1000).toISOString()),
  pin(undefined,[{...jwk,d:"private"}]),
  pin(undefined,[{...jwk,alg:"none"}]),
  pin(undefined,[{...jwk,kty:"oct"}]),
  pin(undefined,[{...jwk,n:"bad"}]),
  pin(undefined,[jwk,jwk]),
  "{broken",
  JSON.stringify({keys:[jwk]})
 ];
 for(const value of invalid){
  assert.throws(()=>parsePinnedAccessJwks(value,now),
   error=>error instanceof SecurityError&&error.code==="access_keys_invalid");
 }
});
test("A1 pin: sem rede com JWT real errado nunca autoriza",async()=>{
 const bogus=request("bogus.header.signature");
 await assert.rejects(
  ()=>quiet(()=>authenticateAccess(bogus,env,failedFetch)),
  error=>error instanceof SecurityError&&error.code==="invalid_token"
 );
});
