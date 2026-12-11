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

export function pncpId(raw){
 if(typeof raw!=="string")throw fail("invalid_request");
 const m=/^(\d{14})-1-(\d{1,10})\/(\d{4})$/.exec(raw);
 if(!m||Number(m[3])<2000||Number(m[3])>2100||Number(m[2])<1||Number(m[2])>99999999)throw fail("invalid_request");
 return m[1]+"-1-"+String(Number(m[2])).padStart(6,"0")+"/"+m[3];
}
export function pncpMessage(m,sender,extensionId){
 if(!m||typeof m!=="object"||Array.isArray(m)||sender?.id!==extensionId||sender.frameId!==0||!Number.isInteger(sender.tab?.id))return false;
 let u;try{u=new URL(sender.url); }catch{return false;}
 if(u.origin!=="https://pncp.gov.br"||!u.pathname.startsWith("/app/")||u.username||u.password)return false;
 if(m.type==="pncp-status"&&Object.keys(m).sort().join(",")==="pncpIds,type"&&Array.isArray(m.pncpIds)&&m.pncpIds.length<=50){
  try{m.pncpIds.forEach(pncpId);return true;}catch{return false;}
 }
 if(m.type==="pncp-open"&&Object.keys(m).sort().join(",")==="pncpId,type"){try{pncpId(m.pncpId);return true;}catch{return false;}}
 return false;
}
export function publicStatus(v,ids){
 if(!v||v.importacaoDisponivel!==false||!Array.isArray(v.items)||v.items.length!==ids.length)throw fail("invalid_response");
 const found=new Map();
 for(const item of v.items){
  const id=pncpId(item.pncpId);
  if(!ids.includes(id)||found.has(id)||!["VINCULADA","NAO_CONFIRMADA"].includes(item.estado))throw fail("invalid_response");
  found.set(id,{pncpId:id,estado:item.estado});
 }
 return ids.map(id=>found.get(id));
}
