// Só no Worker HML Drive, ocultar o binding R2 dos handlers sem desconfigurar o
// recurso existente no Cloudflare. Não muda o binding real nem o ambiente PROD.
// Nenhuma chamada de request no modo Drive poderá obter env.R2.
export function requestEnvironment(request,env){
 let u;try{u=new URL(request.url);}catch{return env;}
 if(u.origin!=="https://licita-hml.lunaris.dev.br"||
  env?.APP_ORIGIN!==u.origin||
  env?.LICITA_DRIVE_HML_ENABLED!=="f8_drive_hml_only"||
  env?.LICITA_PROD_F8_ENABLED!==undefined||
  env?.LICITA_PROD_F8_DRIVE_ENABLED!==undefined||
  env?.LICITA_DRIVE_CONNECT_ENABLED!==undefined||
  env?.A3_HML_ENABLED!==undefined||env?.A3_HML_STAGE!==undefined||
  env?.A3_HML_SCOPE!==undefined)return env;
 return {...env,R2:undefined};
}
