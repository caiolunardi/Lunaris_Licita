// F1/F2: Workerd local, A1 HML sintética e operação produtiva explicitamente configurada.
// A autenticação JWT/ACL por empresa permanece obrigatória nos handlers F1/F2.
const LAB_HOSTS=new Set(["licita.local.test","localhost","127.0.0.1"]);
export const A1_HML_ORIGIN="https://licita-hml.lunaris.dev.br";
export const A1_HML_STAGE="a1_hml_synthetic_only";
export const A1_HML_ENABLE="f1_f2_only";
export const LICITA_PROD_ORIGIN="https://licita.lunaris.dev.br";
export const LICITA_PROD_F1F2_ENABLE="f1_f2_live";
const NEVER_IN_A1=["F3_RUNTIME_ENABLED","F4_RUNTIME_ENABLED","F5_RUNTIME_ENABLED",
 "F6_RUNTIME_ENABLED","F7_RUNTIME_ENABLED","F8_RUNTIME_ENABLED","F9_RUNTIME_ENABLED",
 "F10_RUNTIME_ENABLED","F10_GEMINI_ENABLED","R7_RUNTIME_ENABLED"];
export function a1RuntimeMode(request,env,phase){
 if(!["F1","F2"].includes(phase)||!env?.DB?.prepare||!env.DB.batch)return null;
 let url;try{url=new URL(request.url);}catch{return null;}
 if(url.username||url.password||url.hash)return null;
 if(LAB_HOSTS.has(url.hostname)){
  if(env.F1_RUNTIME_ENABLED==="test_local_only"&&
    (phase==="F1"||env.F2_RUNTIME_ENABLED==="test_local_only"))return "local";
  return null;
 }
 const validOtherPhases=NEVER_IN_A1.every(k=>env[k]===undefined);
 if(url.origin===LICITA_PROD_ORIGIN&&url.protocol==="https:"&&
    env.APP_ORIGIN===LICITA_PROD_ORIGIN&&
    env.LICITA_PROD_F1F2_ENABLED===LICITA_PROD_F1F2_ENABLE&&
    env.A1_HML_ORIGIN===undefined&&env.A1_HML_STAGE===undefined&&
    env.A1_HML_ENABLED===undefined&&env.ACCESS_JWKS_PIN===undefined&&
    env.F1_RUNTIME_ENABLED===undefined&&env.F2_RUNTIME_ENABLED===undefined&&
    validOtherPhases)return "prod";
 if(url.origin!==A1_HML_ORIGIN||url.protocol!=="https:"||
    env.A1_HML_ORIGIN!==A1_HML_ORIGIN||env.APP_ORIGIN!==A1_HML_ORIGIN||
    env.A1_HML_STAGE!==A1_HML_STAGE||env.A1_HML_ENABLED!==A1_HML_ENABLE||
    env.F1_RUNTIME_ENABLED!==undefined||env.F2_RUNTIME_ENABLED!==undefined||
    !validOtherPhases)return null;
 return "hml";
}
export function a1IsHmlReady(request,env){
 return a1RuntimeMode(request,env,"F1")==="hml"&&a1RuntimeMode(request,env,"F2")==="hml";
}
