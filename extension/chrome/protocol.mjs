// Local-only protocol; no configurable host, remote code or import.
export const ORIGIN="https://licita.local.test";
const ID=/^[a-zA-Z0-9_-]{1,128}$/;
const SECRET=/^[A-Za-z0-9_-]{43}$/;
const REDIRECT=/^https:\/\/[a-p]{32}\.chromiumapp\.org\/$/;
const b64=b=>btoa(String.fromCharCode(...b)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
export const randomSecret=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
export async function challenge(v){return b64(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v))));}
export const fail=code=>Object.assign(new Error(code),{code});
export async function authorization(companyId,redirect){
 if(typeof companyId!=="string"||!ID.test(companyId)||!REDIRECT.test(redirect))throw fail("invalid_request");
 const state=randomSecret(),verifier=randomSecret(),u=new URL("/extensao/autorizar",ORIGIN);
 u.search=new URLSearchParams({companyId,redirectUri:redirect,state,challenge:await challenge(verifier),method:"S256"});
 return {url:u.href,state,verifier,redirect};
}
export function callback(raw,flow){
 let u;try{u=new URL(raw);}catch{throw fail("invalid_callback");}
 const p=u.searchParams;
 if(u.origin+u.pathname!==flow.redirect||u.username||u.password||u.hash||
  [...p.keys()].sort().join(",")!=="code,state"||p.get("state")!==flow.state||!SECRET.test(p.get("code")||""))throw fail("invalid_callback");
 return {code:p.get("code"),code_verifier:flow.verifier,redirect_uri:flow.redirect};
}
export function tokenResponse(v,now){
 if(!v||!SECRET.test(v.access_token||"")||v.token_type!=="Bearer"||!Number.isInteger(v.expires_in)||v.expires_in<1||v.expires_in>28800||
 !Array.isArray(v.scopes)||!v.scopes.includes("extension:identify")||v.scopes.some(s=>!["extension:identify","pncp:status","pncp:preview","pncp:import"].includes(s)))throw fail("invalid_response");
 return {token:v.access_token,expires:now+v.expires_in*1000};
}
export function identity(v,company){
 if(!v||typeof v.userId!=="string"||!ID.test(v.userId)||typeof v.companyId!=="string"||!ID.test(v.companyId)||v.companyId!==company||!["ADMIN","OPERADOR","CONSULTA"].includes(v.role))throw fail("invalid_response");
 return {userId:v.userId,companyId:v.companyId,role:v.role};
}
export function allowedMessage(m,sender,extensionId){
 if(!sender||sender.id!==extensionId||sender.url!=="chrome-extension://"+extensionId+"/popup.html"||sender.tab||!m||typeof m!=="object"||Array.isArray(m))return false;
 const keys=Object.keys(m).sort().join(",");
 return m.type==="connect"?keys==="companyId,type"&&typeof m.companyId==="string"&&ID.test(m.companyId):["state","disconnect"].includes(m.type)&&keys==="type";
}
