// Laboratory-only adapter for the pinned Miniflare 4/5 versions.
// v5 no longer discovers modules automatically; provide an explicit manifest
// using the documented v4 converter with an explicit modules array.
import * as MF from "miniflare";
import {readFileSync,readdirSync} from "node:fs";
import {resolve} from "node:path";
const entry="web/ui/worker/index.mjs";
function enumerate(dir){
 return readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
  const p=dir+"/"+e.name;
  if(e.isSymbolicLink())throw Error("Unexpected symlink in laboratory module inventory");
  return e.isDirectory()?enumerate(p):e.isFile()&&p.endsWith(".mjs")?[p]:[];
 });
}
export function makeParityMiniflare(options){
 if(options.scriptPath!==entry||typeof options.outboundService!=="function"||options.cf!==false)
  throw Error("Parity requires exact entry and intercepted outbound service");
 const exact=process.env.LICITA_PARITY_DEPLOY_DATE==="1";
 const expected=exact?JSON.parse(readFileSync("wrangler.jsonc","utf8")).compatibility_date:"2026-08-06";
 if(options.compatibilityDate!==expected)throw Error("Unexpected parity compatibility date");
 if(!exact)return new MF.Miniflare(options);
 if(typeof MF.convertV4MiniflareOptions!=="function")throw Error("Miniflare v5 converter unavailable");
 const {scriptPath,modulesRules,modules,...rest}=options;
 const paths=[entry,...[...enumerate("web/ui/worker"),...enumerate("web/src")].filter(p=>p!==entry).sort()];
 const config=MF.convertV4MiniflareOptions({...rest,modulesRoot:resolve("."),modules:paths.map(p=>({type:"ESModule",path:resolve(p),contents:readFileSync(p,"utf8")}))});
 if(config.workers?.length!==1||config.workers[0].config?.compatibilityDate!==expected||!config.workers[0].dev?.outboundService)
  throw Error("Converted configuration lost runtime or outbound isolation");
 config.enableDevRegistry=false;
 console.log(JSON.stringify({result:"R164C1_EXACT_DATE_CONFIG",compatibilityDate:expected,moduleCount:paths.length}));
 return new MF.Miniflare(config);
}
