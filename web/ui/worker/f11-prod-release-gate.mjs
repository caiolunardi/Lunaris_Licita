// Direct-to-production F11 rollout gate (R148 -> R154 -> R155 -> R156).
// Build-time locks: cannot be overridden by Cloudflare dashboard vars, secrets,
// stale keep_vars, JWT, ADMIN role, host headers or API requests. Only the
// compile-time constant F11_GATE_MODE selects one of the closed modes below;
// every F11 route or method outside the mode's EXACT allowlist (unknown, trailing
// slash, nested, case-changed, HEAD/OPTIONS/PUT...) is refused fail-closed with 503
// before env/JWT/D1. Handlers still require Access JWT, session, ADMIN/operator
// ACL, single-operator company, flags, fingerprint and idempotency.
//
//  R155_IMPORTACAO  (historic, R155): PROGRESS, PREVIEW, BEGIN, NEXT, FINISH and
//                   F11D list/progress/upload/recover; RELEASE locked.
//  R156_VERIFICACAO read-only: PROGRESS, F11D list/progress and the read-only
//                   F11D content download (independent byte check of the migrated
//                   PDFs). RELEASE and every write locked.
//  R156_RELEASE     R156_VERIFICACAO + exactly POST legacy-import-batch/release.
//                   BEGIN/NEXT/FINISH/PREVIEW/upload/recover/atomic import locked.
//  ENCERRADO        F11 closed (post-RELEASE): every F11 route -> 503
//                   f11_production_routes_locked.
// The existing F1-F9 routes must continue unmodified.
const F11_GATE_MODE="R156_VERIFICACAO";
const F11_PATH=/^\/api\/v1\/companies\/[A-Za-z0-9_-]{1,128}\/legacy-(?:import|import-batch|attachments)(?:\/|$)/;
const F11_SUBPATH=/^\/api\/v1\/companies\/[A-Za-z0-9_-]{1,128}\/(legacy-.*)$/;
const CONTENT=/^legacy-attachments\/content\/[A-Za-z0-9_-]{1,128}$/;
const RELEASE=/(?:^|\/)release(?:\/|$)/i;
const READ_ONLY=Object.freeze({
 "legacy-import-batch/progress":"GET",
 "legacy-attachments/list":"GET",
 "legacy-attachments/progress":"GET"
});
export const F11_GATE_MODES=Object.freeze({
 R155_IMPORTACAO:Object.freeze({routes:Object.freeze({
  "legacy-import-batch/progress":"GET","legacy-import-batch/preview":"POST",
  "legacy-import-batch/begin":"POST","legacy-import-batch/next":"POST","legacy-import-batch/finish":"POST",
  "legacy-attachments/list":"GET","legacy-attachments/progress":"GET",
  "legacy-attachments/upload":"POST","legacy-attachments/recover":"POST"}),content:false,release:false,closed:false}),
 R156_VERIFICACAO:Object.freeze({routes:READ_ONLY,content:true,release:false,closed:false}),
 R156_RELEASE:Object.freeze({routes:Object.freeze({...READ_ONLY,"legacy-import-batch/release":"POST"}),
  content:true,release:true,closed:false}),
 ENCERRADO:Object.freeze({routes:Object.freeze({}),content:false,release:false,closed:true})
});
const HEADERS={
 "content-type":"application/json; charset=utf-8",
 "cache-control":"private, no-store, max-age=0",
 "x-content-type-options":"nosniff"
};
const locked=error=>new Response(JSON.stringify({error}),{status:503,headers:HEADERS});

// Pure decision: null = pass to the handlers; string = 503 error code.
export function f11GateDecision(mode,method,pathname){
 const m=Object.prototype.hasOwnProperty.call(F11_GATE_MODES,mode)?F11_GATE_MODES[mode]:F11_GATE_MODES.ENCERRADO;
 if(!F11_PATH.test(pathname))return null;
 if(m.closed)return "f11_production_routes_locked";
 const sub=F11_SUBPATH.exec(pathname)?.[1]||"";
 const allowed=Object.prototype.hasOwnProperty.call(m.routes,sub)?m.routes[sub]:
  (m.content&&CONTENT.test(sub)?"GET":null);
 if(RELEASE.test(sub)&&!(m.release&&allowed&&method===allowed))return "f11_production_release_locked";
 if(!allowed||method!==allowed)return "f11_production_write_locked";
 return null;
}

export function f11ProdReleaseGate(request){
 let pathname;
 try{pathname=new URL(request.url).pathname;}
 catch{return null;}
 const error=f11GateDecision(F11_GATE_MODE,request.method,pathname);
 return error?locked(error):null;
}

export function f11ProdReleaseLockInfo(){
 const m=F11_GATE_MODES[F11_GATE_MODE];
 return {mode:F11_GATE_MODE,locked:m.closed,releaseLocked:!m.release,bypassableByEnv:false,
  allowed:[...Object.entries(m.routes).map(([route,method])=>method+" "+route),
   ...(m.content?["GET legacy-attachments/content/:id"]:[])]};
}
