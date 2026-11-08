// NUNCA publicar: entrada Miniflare com JWKS RSA sintético e D1 efêmero.
import {createF1Handler} from "./f1-identity.mjs";
import {createF2Handler} from "./f2-cadastros.mjs";
export default {
 async fetch(request,env){
   const localKeys=async()=>new Response(env.F1_TEST_JWKS_PUBLIC,{
     status:200,headers:{"content-type":"application/json"}
   });
   const f2=await createF2Handler({fetchKeys:localKeys})(request,env);
   return f2 ?? createF1Handler({fetchKeys:localKeys})(request,env);
 }
};
