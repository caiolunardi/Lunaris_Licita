import {check} from "../h0/plan.mjs";
import {storeClient} from "../../../web/ui/worker/pilot-client.mjs";
const origin="https://licita.lunaris.dev.br";
const probe=async (target,send)=>{
 check(target.origin===origin,"ORIGEM");
 return send(target,{redirect:"manual",credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(15000)});
};
export async function checkAccess(site,send=fetch){
 for(const route of ["edital","conectar","painel"]){
 const target=new URL("/api/v1/piloto/"+route,site);
 target.search=new URLSearchParams({client:storeClient,pncpId:"04071106000137-1-000073/2026"});
 const r=await probe(target,send);
 const redirect=new URL(r.headers.get("location")||"/",target);
 await r.body?.cancel();
 check([302,303,307].includes(r.status)&&redirect.protocol==="https:"&&
  !redirect.port&&!redirect.username&&!redirect.password&&redirect.hostname.endsWith(".cloudflareaccess.com")&&
  redirect.pathname==="/cdn-cgi/access/login/"+target.hostname,"ACCESS_NAO_CONFIRMADO");
 }
}
export async function checkPolicy(site,send=fetch){
 const r=await probe(new URL("/privacidade/",site),send);
 check(r.status===200&&/^text\/html\b/i.test(r.headers.get("content-type")||""),"POLITICA_NAO_PUBLICA");
 const html=await r.text();
 check(html.includes('id="extensao"')&&html.includes("Extensão Lunaris Licita")&&html.includes("Na versão 0.8"),"POLITICA_DESATUALIZADA");
}
export function checkFlags(bindings){
 const flags={LICITA_DRIVE_CONNECT_ENABLED:"f8_drive_connect_v1",LICITA_PROD_F8_DRIVE_ENABLED:"f8_drive_live"};
 for(const [name,value] of Object.entries(flags)){
  const entries=bindings.filter(b=>b.name===name);
  check(entries.length===1&&(entries[0].type==="secret_text"||entries[0].text===value),"FLAG_DRIVE");
 }
 check(!bindings.some(b=>["LICITA_PROD_F8_ENABLED","LICITA_DRIVE_HML_ENABLED","F8_RUNTIME_ENABLED","A1_HML_ENABLED","A2_HML_ENABLED","ACCESS_JWKS_PIN"].includes(b.name)),"AMBIENTE_DIVERGENTE");
}

// Initial activation and updating the existing two-account pilot are distinct.
// Updating cannot migrate, rotate a destination, or repeat a panel rollout.
// Only as the source of an explicit upgrade from 51787f7. Never a runtime client.
const previousLocalClient="pjbdiomghcbjofgkhgkelakeibnmnbjp";
export function validatePrior(mode,bindings,migrations,pins){
 const pilot=bindings.filter(b=>b.name?.startsWith("LICITA_PILOT_"));
 if(mode==="ativar"){
  check(!pilot.length,"JA_ATIVO");
  return;
 }
 check((["atualizar","migrar-cliente","corrigir-painel","corrigir-drive","corrigir-c1a","atualizar-piloto"].includes(mode))&&migrations===23,"ATUALIZACAO_EXIGE_M023");
 const expected={LICITA_PILOT_ENABLED:"pncp_v1",LICITA_PILOT_CLIENTS:mode==="migrar-cliente"?previousLocalClient:storeClient,LICITA_PILOT_PINS:pins};
 check(typeof pins==="string"&&/^[a-f0-9]{64},[a-f0-9]{64}$/.test(pins)&&new Set(pins.split(",")).size===2,"DESTINOS");
 if(["corrigir-painel","corrigir-drive","corrigir-c1a","atualizar-piloto"].includes(mode))expected.LICITA_PILOT_PANEL="prospect_v1";
 check(pilot.length===Object.keys(expected).length&&Object.entries(expected).every(([name,value])=>
  pilot.some(b=>b.name===name&&b.text===value)),"PILOTO_DIVERGENTE");
}
