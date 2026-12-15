// Shared R160 retry primitives; JSON defaults remain unchanged.
export function retryAfterSeconds(h,now=Date.now){
 if(!h)return null;const n=Number(h);if(Number.isFinite(n)&&n>=0)return n;
 const t=Date.parse(h);return Number.isNaN(t)?null:Math.max(0,Math.ceil((t-now())/1000));
}
export function retryDelay(attempt,retryAfterSec,{maxRetryAfterMs=30000,random=Math.random,bases=null,jitter=0.3}={}){
 if(retryAfterSec!=null&&Number.isFinite(retryAfterSec)&&retryAfterSec>=0)return Math.min(retryAfterSec*1000,maxRetryAfterMs);
 if(bases)return Math.round(bases[attempt-1]*(1-jitter+2*jitter*random()));
 return Math.min(1000*2**(attempt-1),8000)+Math.floor(random()*200);
}
