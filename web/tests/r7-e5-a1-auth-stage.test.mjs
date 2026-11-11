import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync,sign,webcrypto} from "node:crypto";
import {createA1HmlHandler} from "../src/hml/a1-candidate.mjs";

if(!globalThis.crypto)globalThis.crypto=webcrypto;
const origin="https://licita-hml.lunaris.dev.br";
const issuer="https://a1-stage-logging-test.cloudflareaccess.com";
const audience="a1-test-aud";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"safe-test-key",alg:"RS256",use:"sig"};
const env={
 A1_HML_ORIGIN:origin,APP_ORIGIN:origin,
 A1_HML_STAGE:"a1_hml_synthetic_only",A1_HML_ENABLED:"f1_f2_only",
 ACCESS_TEAM_DOMAIN:issuer,ACCESS_AUD:audience,
 DB:{prepare(){throw Error("SENTINEL_PRIVATE_DB_ERROR");},batch(){}}
};
const path=origin+"/api/v1/a1/bootstrap-identity";
function token(){
 const now=Math.floor(Date.now()/1000);
 const b64=s=>Buffer.from(JSON.stringify(s)).toString("base64url");
 const body=b64({iss:issuer,sub:"SENTINEL_PRIVATE_USER",aud:[audience],iat:now-1,exp:now+600});
 const header=b64({alg:"RS256",kid:"safe-test-key"}),data=header+"."+body;
 return data+"."+sign("RSA-SHA256",Buffer.from(data),privateKey).toString("base64url");
}
async function capture(call){
 const messages=[],original=console.warn;
 console.warn=(...args)=>{messages.push(args);};
 try{return {response:await call(),messages};}
 finally{console.warn=original;}
}
test("A1: falta JWT devolve 401 e log com etapa/codigo, sem dados",async()=>{
 const req=new Request(path);
 const {response,messages}=await capture(()=>createA1HmlHandler()(req,env));
 assert.equal(response.status,401);
 assert.deepEqual(await response.json(),{error:"invalid_token"});
 assert.deepEqual(messages,[["A1_HML_AUTH_DIAG","jwt","access_token_required"]]);
});
test("A1: erro inesperado no DB retorna 503 e somente codigo seguro nos logs",async()=>{
 const req=new Request(path,{headers:{"cf-access-jwt-assertion":token()}});
 const handler=createA1HmlHandler({
  fetchKeys:async()=>new Response(JSON.stringify({keys:[jwk]}),{headers:{"content-type":"application/json"}})
 });
 const {response,messages}=await capture(()=>handler(req,env));
 assert.equal(response.status,503);
 assert.deepEqual(await response.json(),{error:"identity_unavailable"});
 assert.deepEqual(messages,[["A1_HML_AUTH_DIAG","session_revocation","unexpected_error"]]);
 const serialized=JSON.stringify(messages);
 assert.equal(serialized.includes("SENTINEL_PRIVATE_USER"),false);
 assert.equal(serialized.includes("SENTINEL_PRIVATE_DB_ERROR"),false);
 assert.equal(serialized.includes("cf-access-jwt-assertion"),false);
});
