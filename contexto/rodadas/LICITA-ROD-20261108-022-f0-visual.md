# LICITA-ROD-20261108-022 — F0 fundação visual e desempenho

- **Sistema:** licita; **Protocolo:** context/v1; **Corte:** 08/11/2026 (America/Sao_Paulo).
- **Estado:** IMPLEMENTAÇÃO EM BRANCH / TESTES EM ANDAMENTO — não homologada para produção.
- **Origem:** PR #20 plano F0–F10 no SHA `836780451acbd8ac88da37b177fd0b3d59d2f174`; base inclui R7 draft PR #19 no SHA `f1ee52fe684a8f38cf79105c4690e48467881e68`.
- **Branch:** `feat/frontend-f0-performance-foundation-20261108`, PR draft separada de F0.
- **Escopo:** UI de laboratório `web/ui/`, sistema de tokens, tema claro/escuro/sistema, roteamento mínimo, Dashboard com fixtures, biblioteca de componentes, orçamento e screen de desempenho, Gabi G0 visual com lazy loading, testes jsdom e CI sem deploy.
- **Guarda:** não altera `main`, `web/src/index.js`, `web/src/hml/index.mjs`, `wrangler.jsonc` de produção, migrations 0001–0013, D1/R2 remoto, credenciais ou dados reais. Não liga roteador R7 `test_local_only`.
- **Desempenho:** build Vite/Cloudflare, teto JS de entrada <=120 KiB gzip e CSS <=32 KiB gzip; esses números são metas verificáveis em CI, não resultados Lighthouse. Gabi é chunk separado, não importação eagerly.
- **Documentação:** [ADR](../../docs/frontend/ADR_F0_STACK_PERFORMANCE_V1.md), [projeto](../../web/ui/README.md), `STATUS.md`, `CONTINUIDADE.md`, pendências P096–P098.
- **Próximo gate:** CI no commit final, instalar lockfile e auditoria de dependências, teste real de navegação/teclado/390–1280 px e orçamento. `F0_ACEITA_NO_ESCOPO` somente após evidências e decisão humana. F1 não herda autorização para serviços reais.
