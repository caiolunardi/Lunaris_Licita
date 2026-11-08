# LICITA-ROD-20261108-022 — F0 fundação visual e desempenho

- **Sistema:** `licita`.
- **Protocolo:** `context/v1`.
- **ID:** `LICITA-ROD-20261108-022`.
- **Corte/fuso:** 2026-11-08, America/Sao_Paulo.
- **Estado da rodada:** `EM_EXECUCAO` — implementação em branch com CI parcial; não homologada para produção.
- **Mandato:** responsável autorizou iniciar a F0, priorizando desempenho, fluidez e estética.
- **Origem:** PR #20 plano F0–F10 no SHA `836780451acbd8ac88da37b177fd0b3d59d2f174`; base inclui PR #19 R7 draft no SHA `f1ee52fe684a8f38cf79105c4690e48467881e68`.
- **Branch:** `feat/frontend-f0-performance-foundation-20261108`; PR #21 draft separada.
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261108-022`.
- **Ready para D1 remoto:** `NO`.
- **Worker PROD, HML, D1/R2 remoto, migrations, dados reais e main:** `NAO_ALTERADOS`.

## Entrega
Laboratório `web/ui/`, React/TS/Vite e Worker separado, tokens navy/copper/ivory, tema claro/escuro/sistema, três rotas SPA, dashboard com fixtures, componentes, demonstração de desempenho e Gabi G0 visual com lazy loading. Testes Vitest/jsdom, CI sem deploy e orçamento de bundle. Estes dados são expressamente fictícios; não habilitar operações financeiras.

## Evidências e limites
O orçamento de transferência é <=120 KiB gzip JS inicial, <=32 KiB gzip CSS; a CI F0 executa typecheck/testes/build e mede arquivos gerados. Isso não representa medição Lighthouse, INP, LCP, CLS nem testes em navegador real.

No SHA `bda71845`, a CI React/Vite passou com 10 testes Vitest, 4 testes Chromium reais (390/768/1280) e 67.540 bytes gzip de JS inicial e 4.403 bytes gzip CSS; a CI geral também passou. Lockfile npm v3 versionado para reproduzir versões transitivas; CI final do commit com `npm ci` ainda requer confirmação.

A PR F0 não modifica `main`, `web/src/index.js`, `web/src/hml/index.mjs`, `wrangler.jsonc` produtivo, migrations 0001–0013, D1/R2 remoto ou credenciais. O router R7 permanece `test_local_only`. [Decisão técnica F0](../../docs/frontend/ADR_F0_STACK_PERFORMANCE_V1.md) · [Projeto F0](../../web/ui/README.md).

## Próxima ação
Verificar CI do SHA final (incluindo verificador de contexto) e auditoria de dependências, navegador real 390/768/1280 px, teclado/foco/contraste e orçamento; só então solicitar aceite humano. A F1 não herda autorização para ativar operações remotas. R7 E5/E6 segue frente separada.
