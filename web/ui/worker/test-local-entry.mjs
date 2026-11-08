// Apenas Miniflare + dados sintéticos: chave pública fornecida pelo runner local.
// NUNCA configurar este entrypoint em Cloudflare real ou em wrangler.jsonc.
import { createF1Handler } from "./f1-identity.mjs";
export default {
  async fetch(request, env) {
    const fetchKeys=async () => new Response(env.F1_TEST_JWKS_PUBLIC,{status:200,
      headers:{"content-type":"application/json"}});
    return createF1Handler({fetchKeys})(request,env);
  }
};
