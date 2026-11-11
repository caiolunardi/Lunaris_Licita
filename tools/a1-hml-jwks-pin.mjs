// HML A1: gera pin TEMPORARIO de chaves PUBLICAS do Access.
// Nenhuma credencial, JWT, ID de usuario ou segredo e' solicitado.
// Nao faz deploy nem grava Cloudflare. A saida LOCAL e' ignorada pelo Git.
//
// Uso: node tools/a1-hml-jwks-pin.mjs --team-domain=https://seu-time.cloudflareaccess.com
// Se o HTTP local nao funcionar, baixar manualmente o JWKS como JSON em disco
// e usar: node tools/a1-hml-jwks-pin.mjs --file=C:\caminho\certs.json
// Conferir antes de colar a saida em Worker HML > Secrets > ACCESS_JWKS_PIN.
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {resolve,dirname,isAbsolute} from "node:path";
import {fileURLToPath} from "node:url";
import {parsePinnedAccessJwks} from "../web/src/r7/security.mjs";

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const OUT=resolve(ROOT,".wrangler/a1-hml-jwks-pin.json");
const TEAM=/^https:\/\/[a-z0-9][a-z0-9-]*\.cloudflareaccess\.com$/;
const CHECK=/^[a-f0-9]{64}$/;
function createPin(source,now=Date.now()){
 if(!source||!Array.isArray(source.keys)||
    source.keys.length<1||source.keys.length>4)
   throw Error("RESPOSTA_JWKS_INVALIDA");
 const keys=source.keys.map(key=>({
  kid:key.kid,kty:key.kty,alg:key.alg,use:key.use,e:key.e,n:key.n
 }));
 const pin={expiresAt:new Date(now+6*24*60*60*1000).toISOString(),keys};
 parsePinnedAccessJwks(JSON.stringify(pin),now);
 return pin;
}
async function main(){
 const args=process.argv.slice(2);
 if(args.length!==1)throw Error("USO: --team-domain=https://seu-time.cloudflareaccess.com OU --file=caminho-local");
 let data;
 if(args[0].startsWith("--team-domain=")){
  const origin=args[0].slice("--team-domain=".length);
  if(!TEAM.test(origin))throw Error("ORIGEM_ACCESS_INVALIDA");
  const response=await fetch(origin+"/cdn-cgi/access/certs",{
   headers:{accept:"application/json"},redirect:"error",cache:"no-store"
  });
  if(!response.ok)throw Error("BUSCA_JWKS_LOCAL_FALHOU: use a opcao --file");
  const body=await response.text();
  if(body.length>65536)throw Error("RESPOSTA_JWKS_MUITO_GRANDE");
  data=JSON.parse(body);
 }else if(args[0].startsWith("--file=")){
  const path=resolve(args[0].slice("--file=".length));
  if(path===OUT)throw Error("NAO_USAR_SAIDA_COMO_ENTRADA");
  data=JSON.parse(readFileSync(path,"utf8"));
 }else throw Error("USO_INVALIDO");
 const pin=createPin(data);
 mkdirSync(dirname(OUT),{recursive:true});
 // Nao sobrescrever pino ainda valido acidentalmente.
 writeFileSync(OUT,JSON.stringify(pin),{encoding:"utf8",flag:"wx",mode:0o600});
 console.log("JWKS_PIN_HML_PREPARADO: .wrangler/a1-hml-jwks-pin.json");
 console.log("Chaves publicas:",pin.keys.length);
 console.log("Validade maxima deste pin:",pin.expiresAt);
 console.log("NENHUM DEPLOY. Colar somente no Secret ACCESS_JWKS_PIN do Worker HML.");
 console.log("Nunca usar pin temporario como solucao de rotacao permanente em producao.");
}
main().catch(err=>{console.error(err instanceof Error?err.message:"ERRO_PIN");process.exitCode=1;});
