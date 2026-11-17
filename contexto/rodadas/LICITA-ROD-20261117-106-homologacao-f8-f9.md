# LICITA-ROD-20261117-106 — Homologação progressiva e preparação de novo deploy

**Decisão:** gestor autorizou homologar e publicar as integrações F8/F9, preservando F11 sem merge, Gabi congelada e dados produtivos.

**Fonte verificável:** logs Windows do dia: TS PASS, Vitest 81/81 PASS, build Vite/limites PASS; `wrangler deploy` da versão `be1e7691-4c88-42d2-8551-f941c25f017b` e status 100%. Não havia binding EMAIL, cron, flags Drive/OAuth, migration 0014 aplicada.

**Produto desta rodada:** documentação de rollout F8/F9, manifest candidato HML com D1/R2 separados de PROD e flags sintéticas; script de preflight offline e testes/consulta HML somente leitura opcionais. O candidato **não será publicado automaticamente**, e não armazena secrets. Preserva os gates negativos.

**Homologação pendente:** instalar/configurar Google OAuth/Pickers e sender de domínio na Cloudflare exige console e credenciais do operador. D1 HML 0014 apenas após backup e restauração conferidos; depois smoke Drive PDF sintético/tenant/JWT/hash. F9 real somente após provider verificado e cron sob flags explicitamente autorizadas, confirmando envio aceito com `messageId`. Não operar com dados reais HML.

**Evidência de testes:** prova 81/81 UI/TS/build vem do operador antes desta rodada. O novo preflight e candidato precisam ser executados no clone Windows; registrar saída. Nenhuma alteração de produção, banco, secrets, Google Cloud ou cron causada pelo commit.
