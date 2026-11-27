// R160 — cache D1 de respostas públicas do PNCP (tabela pncp_cache, M019).
// Concorrência: escrita idempotente por chave (INSERT ... ON CONFLICT DO UPDATE só se a nova
// expiração for posterior); leitura ignora expirados. Falha de cache nunca derruba a consulta.
import {NORMALIZADOR_PNCP_VERSAO} from "./normalize.mjs";
export const CACHE_LIMITS=Object.freeze({maxBytes:1_000_000,maxRows:5000,cleanupBatch:100,
 minTtlMs:60_000,maxTtlMs:24*60*60_000});
async function sha(text){
 const d=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text)));
 return Array.from(d,b=>b.toString(16).padStart(2,"0")).join("");
}
export function createD1PncpCache(db,{now=()=>Date.now(),version=NORMALIZADOR_PNCP_VERSAO}={}){
 const key=url=>sha(url+"\n"+version);
 return {
  async get(url){
   try{
    const row=await db.prepare("SELECT conteudo_json FROM pncp_cache WHERE chave=? AND url=? AND versao_normalizador=? AND expira_em>?")
     .bind(await key(url),url,version,new Date(now()).toISOString()).first();
    if(!row)return null;
    return {json:JSON.parse(row.conteudo_json),rawText:row.conteudo_json};
   }catch{return null;}
  },
  async put(url,{rawText,endpoint="pncp"},ttlMs){
   const text=typeof rawText==="string"?rawText:"";
   const bytes=new TextEncoder().encode(text).byteLength;
   if(!text||bytes>CACHE_LIMITS.maxBytes)return false;
   const ttl=Math.min(CACHE_LIMITS.maxTtlMs,Math.max(CACHE_LIMITS.minTtlMs,ttlMs|0));
   const t=now(),created=new Date(t).toISOString(),expires=new Date(t+ttl).toISOString();
   try{
    await db.batch([
     db.prepare("DELETE FROM pncp_cache WHERE chave IN (SELECT chave FROM pncp_cache WHERE expira_em<=? ORDER BY expira_em LIMIT ?)")
      .bind(created,CACHE_LIMITS.cleanupBatch),
     db.prepare("INSERT INTO pncp_cache(chave,endpoint,url,versao_normalizador,conteudo_json,bytes,criado_em,expira_em) "+
      "VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(chave) DO UPDATE SET conteudo_json=excluded.conteudo_json,bytes=excluded.bytes,"+
      "criado_em=excluded.criado_em,expira_em=excluded.expira_em WHERE excluded.expira_em>pncp_cache.expira_em")
      .bind(await key(url),String(endpoint).slice(0,80),url,version,text,bytes,created,expires),
     // teto de linhas: remove as que expiram primeiro, sem varrer a tabela inteira
     db.prepare("DELETE FROM pncp_cache WHERE (SELECT count(*) FROM pncp_cache)>? AND chave IN "+
      "(SELECT chave FROM pncp_cache ORDER BY expira_em LIMIT ?)").bind(CACHE_LIMITS.maxRows,CACHE_LIMITS.cleanupBatch)
    ]);
    return true;
   }catch{return false;}
  }
 };
}
/** Cache em memória (testes e execução isolada). */
export function createMemoryPncpCache({now=()=>Date.now()}={}){
 const m=new Map();
 return {async get(url){const e=m.get(url);if(!e||e.exp<=now())return null;return {json:JSON.parse(e.raw),rawText:e.raw};},
  async put(url,{rawText},ttl){if(!rawText)return false;m.set(url,{raw:rawText,exp:now()+ttl});return true;},size:()=>m.size};
}
