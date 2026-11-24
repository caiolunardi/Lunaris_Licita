// Direct-to-production F11 rollout gate (R148).
// Build-time lock: cannot be overridden by Cloudflare dashboard vars, secrets,
// stale keep_vars, JWT, host headers or API requests.
// The existing F1-F9 routes must continue unmodified.
const F11_PRODUCTION_ROUTES_LOCKED=true;
const F11_PATH=/^\/api\/v1\/companies\/[A-Za-z0-9_-]{1,128}\/legacy-(?:import|import-batch|attachments)(?:\/|$)/;
const HEADERS={
 "content-type":"application/json; charset=utf-8",
 "cache-control":"private, no-store, max-age=0",
 "x-content-type-options":"nosniff"
};

export function f11ProdReleaseGate(request){
 if(!F11_PRODUCTION_ROUTES_LOCKED)return null;
 let pathname;
 try{pathname=new URL(request.url).pathname;}
 catch{return null;}
 if(!F11_PATH.test(pathname))return null;
 return new Response(JSON.stringify({error:"f11_production_release_locked"}),{
  status:503,headers:HEADERS
 });
}

export function f11ProdReleaseLockInfo(){
 return {locked:F11_PRODUCTION_ROUTES_LOCKED,
  bypassableByEnv:false,mode:"PRODUCTION_DARK_DEPLOY_ONLY"};
}
