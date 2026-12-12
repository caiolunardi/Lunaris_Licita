import {SecurityError} from "../r7/security.mjs";
const headers={"cache-control":"no-store","referrer-policy":"no-referrer","x-content-type-options":"nosniff","x-frame-options":"DENY","content-security-policy":"default-src 'none'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'"};
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{...headers,"content-type":"application/json; charset=utf-8"}});
const html=v=>new Response("<!doctype html><html lang='pt-BR'><meta charset='utf-8'><title>Lunaris Licita</title><main>"+v+"</main></html>",{headers:{...headers,"content-type":"text/html; charset=utf-8"}});
const escape=v=>String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const bad=(code="invalid_extension_request",status=400)=>new SecurityError(code,status);
const bearer=r=>{const m=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(r.headers.get("authorization")||"");if(!m)throw bad("invalid_extension_credential",401);return m[1];};
async function body(r,type,maxBytes=4096){
 if((r.headers.get("content-type")||"").split(";")[0]!==type)throw bad("invalid_content_type",415);
 const reader=r.body?.getReader();if(!reader)throw bad();
 const chunks=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes){await reader.cancel();throw bad("payload_too_large",413);}chunks.push(value);}}
 finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
 let raw;try{raw=new TextDecoder("utf-8",{fatal:true}).decode(bytes);}catch{throw bad();}
 if(type==="application/json"){try{return JSON.parse(raw);}catch{throw bad();}}
 const p=new URLSearchParams(raw);if(new Set(p.keys()).size!==[...p.keys()].length)throw bad();return Object.fromEntries(p);
}
export {headers,json,html,escape,bad,bearer,body};
