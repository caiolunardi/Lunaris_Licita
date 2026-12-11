// R163B: primitive PKCE e redirect exato, adaptados do Órbita. Web Crypto.
import {SecurityError} from "../r7/security.mjs";
const enc=new TextEncoder();
const invalid=()=>new SecurityError("invalid_extension_request",400);
export const ID=/^[a-zA-Z0-9_-]{1,128}$/;
export const SECRET=/^[A-Za-z0-9_-]{43}$/;
export function randomSecret(){
 return base64url(crypto.getRandomValues(new Uint8Array(32)));
}
function base64url(bytes){
 return btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
}
export async function sha256(value){
 return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(value))),x=>x.toString(16).padStart(2,"0")).join("");
}
export async function challenge(verifier){
 if(typeof verifier!=="string"||!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier))throw invalid();
 return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(verifier))));
}
export function validChallenge(v){
 return typeof v==="string"&&/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(v);
}
export function redirectUri(raw,allowlist){
 if(typeof raw!=="string"||!/^https:\/\/[a-p]{32}\.chromiumapp\.org\/$/.test(raw)||
  !Array.isArray(allowlist)||!allowlist.includes(raw))throw invalid();
 return raw;
}
export function authorizationRequest(body,allowlist){
 if(!body||typeof body!=="object"||Array.isArray(body)||
  Object.keys(body).sort().join(",")!=="challenge,companyId,method,redirectUri,state"||
  typeof body.companyId!=="string"||!ID.test(body.companyId)||body.method!=="S256"||
  !validChallenge(body.challenge)||typeof body.state!=="string"||!SECRET.test(body.state))throw invalid();
 return {...body,redirectUri:redirectUri(body.redirectUri,allowlist)};
}
