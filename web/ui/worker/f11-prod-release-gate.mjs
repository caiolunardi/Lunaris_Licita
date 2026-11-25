// Direct-to-production F11 rollout gate (R148 -> R154).
// Build-time locks: cannot be overridden by Cloudflare dashboard vars, secrets,
// stale keep_vars, JWT, host headers or API requests.
// R154: F11 READ-ONLY routes (preview/status/progress/list) may reach their
// handlers, which still require Access JWT, active session, ADMIN/operator ACL,
// single-operator company and F11 flags. EVERY other F11 route (BEGIN, NEXT,
// FINISH, RELEASE, atomic apply, attachment upload/recover or any unknown
// sub-path) stays blocked here, fail-closed, before env/JWT/D1. Only a new,
// separately authorized deploy (R155) may set F11_PRODUCTION_WRITES_LOCKED=false.
// The existing F1-F9 routes must continue unmodified.
const F11_PRODUCTION_ROUTES_LOCKED=false;
const F11_PRODUCTION_WRITES_LOCKED=true;
const F11_PATH=/^\/api\/v1\/companies\/[A-Za-z0-9_-]{1,128}\/legacy-(?:import|import-batch|attachments)(?:\/|$)/;
// Allowlist: anything F11 not listed here is treated as a write.
const F11_READ_ONLY=/^\/api\/v1\/companies\/[A-Za-z0-9_-]{1,128}\/(?:legacy-import\/(?:preview|status)|legacy-import-batch\/(?:preview|progress)|legacy-attachments\/(?:list|progress))$/;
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
 if(F11_PRODUCTION_ROUTES_LOCKED)return locked("f11_production_release_locked");
 if(F11_PRODUCTION_WRITES_LOCKED&&!F11_READ_ONLY.test(pathname))
  return locked("f11_production_write_locked");
 return null;
}

export function f11ProdReleaseLockInfo(){
 return {locked:F11_PRODUCTION_ROUTES_LOCKED,writesLocked:F11_PRODUCTION_WRITES_LOCKED,
  bypassableByEnv:false,mode:"PRODUCTION_F11_READ_ONLY"};
}
