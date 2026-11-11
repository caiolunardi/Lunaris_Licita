// Cenários simulados apenas no laboratório local: nunca no domínio produtivo.
export function isIdentityDemoHost(hostname:string):boolean {
 return hostname==="localhost"||hostname==="127.0.0.1"||
   hostname==="licita.local.test";
}
