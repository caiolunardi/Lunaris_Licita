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
