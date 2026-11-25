// Direct-to-production F11 rollout gate (R148 -> R154 -> R155).
// Build-time locks: cannot be overridden by Cloudflare dashboard vars, secrets,
// stale keep_vars, JWT, ADMIN role, host headers or API requests.
// R155: EXPLICIT allowlist of route + HTTP method for the authorized migration
// operations (PROGRESS, PREVIEW, BEGIN, NEXT, FINISH, F11D list/progress/upload/
// recover). The handlers still require Access JWT, active session, ADMIN/operator
// ACL, single-operator company, approved fingerprint, transactional checkpoints
// and idempotency. RELEASE stays blocked here regardless of any flag
// (F11_PRODUCTION_RELEASE_LOCKED); the atomic legacy-import alternative and any
// other F11 route or method (unknown, trailing slash, nested, HEAD/OPTIONS/PUT...)
// are refused fail-closed before env/JWT/D1. Only a new, separately authorized
// deploy (R156) may change F11_PRODUCTION_RELEASE_LOCKED.
// The existing F1-F9 routes must continue unmodified.
const F11_PRODUCTION_ROUTES_LOCKED=false;
const F11_PRODUCTION_WRITES_LOCKED=false;
const F11_PRODUCTION_RELEASE_LOCKED=true;
const F11_PATH=/^\/api\/v1\/companies\/[A-Za-z0-9_-]{1,128}\/legacy-(?:import|import-batch|attachments)(?:\/|$)/;
const F11_SUBPATH=/^\/api\/v1\/companies\/[A-Za-z0-9_-]{1,128}\/(legacy-.*)$/;
// R154 (writes locked): read-only subset.
const F11_READ_ONLY=new Set(["legacy-import-batch/preview","legacy-import-batch/progress",
 "legacy-attachments/list","legacy-attachments/progress"]);
// R155: exact route -> method allowlist. Anything else is a refused write.
const F11_ALLOWED=Object.freeze({
 "legacy-import-batch/progress":"GET",
 "legacy-import-batch/preview":"POST",
 "legacy-import-batch/begin":"POST",
 "legacy-import-batch/next":"POST",
 "legacy-import-batch/finish":"POST",
 "legacy-attachments/list":"GET",
 "legacy-attachments/progress":"GET",
 "legacy-attachments/upload":"POST",
 "legacy-attachments/recover":"POST"
});
const RELEASE=/(?:^|\/)release(?:\/|$)/i;
const HEADERS={
 "content-type":"application/json; charset=utf-8",
 "cache-control":"private, no-store, max-age=0",
 "x-content-type-options":"nosniff"
};
const locked=error=>new Response(JSON.stringify({error}),{status:503,headers:HEADERS});

export function f11ProdReleaseGate(request){
 let pathname;
 try{pathname=new URL(request.url).pathname;}
 catch{return null;}
 if(!F11_PATH.test(pathname))return null;
 const sub=F11_SUBPATH.exec(pathname)?.[1]||"";
 if(F11_PRODUCTION_ROUTES_LOCKED)return locked("f11_production_release_locked");
 if(F11_PRODUCTION_RELEASE_LOCKED&&RELEASE.test(sub))return locked("f11_production_release_locked");
 if(F11_PRODUCTION_WRITES_LOCKED)
  return F11_READ_ONLY.has(sub)?null:locked("f11_production_write_locked");
 const method=Object.prototype.hasOwnProperty.call(F11_ALLOWED,sub)?F11_ALLOWED[sub]:null;
 if(!method||request.method!==method)return locked("f11_production_write_locked");
 return null;
}

export function f11ProdReleaseLockInfo(){
 return {locked:F11_PRODUCTION_ROUTES_LOCKED,writesLocked:F11_PRODUCTION_WRITES_LOCKED,
  releaseLocked:F11_PRODUCTION_RELEASE_LOCKED,bypassableByEnv:false,
  mode:"PRODUCTION_F11_IMPORT_ALLOWLIST_RELEASE_LOCKED",
  allowed:Object.entries(F11_ALLOWED).map(([route,method])=>method+" "+route)};
}
