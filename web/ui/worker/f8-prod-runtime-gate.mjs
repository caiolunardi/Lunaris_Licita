// F8 PROD: gate separado de A3/HML. O binding R2 deve apontar a bucket
// EXCLUSIVA de producao, comprovada pelo operador antes da ativacao.
// Nao adiciona R2, migration ou flags ao wrangler.jsonc automaticamente.
import {a1RuntimeMode,LICITA_PROD_ORIGIN} from "./a1-runtime-gate.mjs";
import {a2RuntimeMode,LICITA_PROD_F3F7_ENABLE} from "./a2-runtime-gate.mjs";

export const F8_PROD_BUCKET_NAME="lunaris-licita-docs-prod";
export const F8_PROD_READ_ONLY="f8_r2_read_only";
export const F8_PROD_WRITE="f8_r2_write_live";

/** Retorna null / prod_read / prod_write. Flags nao sao prova de backup externo. */
export function f8ProdRuntimeMode(request,env){
 let url;
 try{url=new URL(request.url);}catch{return null;}
 if(url.username||url.password||url.hash||url.origin!==LICITA_PROD_ORIGIN||
  url.protocol!=="https:"||!env?.DB?.prepare||!env.DB.batch||
  !env?.R2?.get||!env.R2.put||env.APP_ORIGIN!==LICITA_PROD_ORIGIN||
  env.LICITA_PROD_F8_BUCKET!==F8_PROD_BUCKET_NAME||
  env.LICITA_PROD_F3F7_ENABLED!==LICITA_PROD_F3F7_ENABLE||
  env.F8_RUNTIME_ENABLED!==undefined||env.LICITA_PROD_F8_DRIVE_ENABLED!==undefined||
  env.A1_HML_ORIGIN!==undefined||env.A1_HML_ENABLED!==undefined||
  env.A1_HML_STAGE!==undefined||env.A2_HML_ENABLED!==undefined||
  env.A2_HML_STAGE!==undefined||env.A2_HML_SCOPE!==undefined||
  env.A3_HML_ENABLED!==undefined||env.A3_HML_STAGE!==undefined||
  env.A3_HML_SCOPE!==undefined||env.ACCESS_JWKS_PIN!==undefined||
  env.R7_RUNTIME_ENABLED!==undefined||env.DRIVE_ACCESS_TOKEN!==undefined||
  env.BACKUP_API_TOKEN!==undefined)return null;

 // Reutiliza o gate produtivo F1 e F3-F7, sem permitir combinações híbridas
 // com o laboratorio ou desativar financeiro ao adicionar R2.
 if(a1RuntimeMode(request,env,"F1")!=="prod"||
    a2RuntimeMode(request,env,"F7")!=="prod")return null;

 if(env.LICITA_PROD_F8_ENABLED===F8_PROD_READ_ONLY)return "prod_read";
 if(env.LICITA_PROD_F8_ENABLED===F8_PROD_WRITE)return "prod_write";
 return null;
}
