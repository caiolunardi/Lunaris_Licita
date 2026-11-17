# LICITA-ROD-20261116-089 — F5/F6: testes verdes e upload Worker, confirmação de tráfego pendente

- **ID:** `LICITA-ROD-20261116-089`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `EM_EXECUCAO`

## Evidência fornecida pelo operador no Windows

O operador anexou saída do PowerShell no clone `D:\Projetos\Lunaris_Licita` (16/11/2026, America/Sao_Paulo). Não são comandos executados pelo agente.

- `git pull --ff-only` na `main` avançou o clone até `8718e719cef6dfd03f64708be9e55cb03568ae24` (checkpoint 088, incluindo PR #44 e PR #45), sem sobrescrever `web/ui/package-lock.json` local, que segue modificado.
- `npm --prefix web/ui test`: **15 arquivos, 65/65 testes PASS**, 0 falhas, Vitest 5.1.0.
- `npm --prefix web/ui run build`: TypeScript `tsc --noEmit`, Vite worker/client build **PASS** e `F0_BUDGET_PASS`; main JS gzip 72572/122880, JS total gzip 174337/245760, maior chunk lazy 13773/40960, CSS total gzip 11092/32768.
- `node --test web/integration/f5-miniflare.test.mjs web/integration/f6-miniflare.test.mjs`: **39/39 PASS, 0 fail/skip** (F5: 21; F6: 18). Exercitou token JWT/ACL/multiempresa, limites, compra, empenho, remessas, notas/parcelas, idempotência, retificação e conciliação sintéticos.
- `npx wrangler deploy --config wrangler.jsonc`: enviou assets (`/index.html` novo/modificado; 38 já presentes) e Worker `lunaris-licita`, versão retornada **`8202bc96-1fef-441b-b43e-7f5a4c4b75be`**; bindings declarados: D1 `lunaris-licita-prod`, ASSETS, APP_ORIGIN, F1F2 e F3F7; CLI terminou com `Uploaded lunaris-licita`, `No targets deployed for lunaris-licita`, sem indicação explícita de erro.
- No `wrangler.jsonc` repositório, `workers_dev:false`, `preview_urls:false`, sem `route/routes`; domínio foi antes vinculado no painel Cloudflare. **`No targets deployed` nessa configuração pode indicar ausência de triggers geridos pelo CLI, não necessariamente ausência de serviço**. A presença de uma versão gerada não é suficiente para provar qual versão atende o hostname público.
- **Próxima confirmação (somente leitura):** `npx wrangler deployments status --name lunaris-licita`; conferir versão `8202bc96-1fef-441b-b43e-7f5a4c4b75be` e percentual ativo (ideal 100%). Validar no navegador autenticado `https://licita.lunaris.dev.br/compras`, `/envios`, `/notas-fiscais`, sem criar novos documentos fictícios.

## Limites e pendências

F5 possui regressão local e build provados neste checkpoint, mas o teste produtivo visual da criação de compra com custo em branco permanece pendente. F6 possui 18 provas sintéticas de backend aprovadas, mas nenhuma escrita operacional remota F6 legitimamente homologada. Chromium/Playwright, verificador de contexto (legado documental conhecido), identificação/saneamento dos registros fictícios no D1 PROD e auditorias R7 E5/E6 permanecem pendentes. Não repetir migrações, bootstrap ou SQL de produção. A compra 534534543 e Anagato Informática são registros fictícios não apropriados para efeitos fiscais ou recebíveis reais.

## Retorno posterior — versão ativa confirmada, identidade do artefato divergente

O operador executou `npx wrangler deployments status --name lunaris-licita`. O Cloudflare respondeu deploy criado em `2026-11-17T00:45:01.664Z`, `Source: Unknown (deployment)`, com **100% do tráfego na versão `64a3f8ec-7094-4437-9695-cb1ca28646f7`**. Portanto há uma versão ativa em produção; **ela é diferente da versão `8202bc96-1fef-441b-b43e-7f5a4c4b75be` do upload manual**. Hipótese, não fato: uma publicação subsequente via Workers Builds, dashboard ou outro deploy. Não afirmar que o HEAD testado está ativo até comparar o histórico `npx wrangler deployments list --name lunaris-licita` e o comportamento visível do site. Não fazer novo deploy/rollback só pela diferença, nem criar documentos F6 fictícios no D1 PROD.
