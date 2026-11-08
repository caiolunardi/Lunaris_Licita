# ADR F0/001 — React/Vite + Worker isolado + orçamento de desempenho

**Corte:** 2026-11-08 · **Estado:** IMPLEMENTADA EM BRANCH, ACEITE FINAL PENDENTE · **Referência:** PR #20, rodada 022. Sem deploy ou alteração da API R7.

## Decisão

Adotar React 19 + TypeScript 5.9 + Vite 8 com plugin Cloudflare Vite estável, como **SPA administrativa autenticada**. Next.js não é necessário para as vistas F0–F10 (SEO público/SSR são irrelevantes para o aplicativo de gestão); adaptaremos elementos React visuais do Órbita, não seus Server Actions, Supabase, Next/Image ou camada de credenciais. F0 implementa `web/ui/` separado, com `web/ui/wrangler.jsonc` e `web/ui/worker/index.ts`. A raiz, `web/src/index.js`, HML 503 e production build permanecem os mesmos.

**Evolução segura:** na F1, Worker BFF same-origin com JWT Cloudflare Access validado, RBAC e consulta read-only autorizada; F2–F10 usarão comandos R7 sem duplicar regras no navegador. A API financeira remota depende da homologação E5/E6 em fluxo separado. F0 não contém binding, D1/R2, secrets ou fetch de dados; seu Worker só responde /health `connected=false` e APIs com 404.

## Metas e orçamento

- CI verifica `web/ui/dist/client` (ou `dist`) após build do plugin Cloudflare, somando gzip de JS necessário na entrada, **excluindo somente chunk lazy Gabi** (<=120 KiB), CSS total (<=32 KiB). Usar medição real e comparar com baseline histórico; o script falha fechado se não houver arquivos.
- LCP p75 <=2,5 s, INP p75 <=200 ms, CLS p75 <=0,1 como metas *futuras*, **não comprovadas**. Testar em perfil móvel e desktop; registrar hardware, rede, rota, cold/warm cache e SHA.
- Evitar bibliotecas grandes de gráfico e form desnecessário, imports globais do Órbita, fontes CDN, atualizações de estado em massa e rerender da tabela inteira a cada tecla; adotar paginação autorizada/cancelamento por navegação/tenant antes da F3.
- UI: tokens navy/copper/ivory do Órbita adaptados, temas dark/light/system, `prefers-reduced-motion`, foco visível, inputs rotulados; testar navegadores reais 390/768/1280 px, VoiceOver/NVDA e contraste antes do aceite.
- Gabi G0 é só launcher e painel `React.lazy`, sem ferramentas/IA/telemetria. F10 G1 terá autorizações por entidade e leitura apenas.

## Provas e bloqueios

`npm run check` dentro de `web/ui`: typecheck, Vitest/jsdom, build Vite com plugin Cloudflare, budget gzip. `.github/workflows/f0-ui.yml` roda somente local no GitHub Actions sem Cloudflare secrets. Testes jsdom verificam navegação client-side, busca de fixtures, identidade dos dados, tema e Gabi; **não medem** LCP/INP nem integração D1. No mínimo revisar funcionalmente em navegador e fazer auditoria de a11y antes de dar `ACEITA_NO_ESCOPO`.

**Concluído:** `package-lock.json` v3 gerado e versionado, CI passa a instalar com `npm ci`. **Pendências:** validar npm audit/licenças; eventualmente validar built Worker via `vite preview` sob Access real somente quando autorizado. Nenhuma alteração automática do Cloudflare Builds/produção, ou merge de PRs empilhadas. `READY_PARA_D1_REMOTO=NO` para release.

## Atualização de continuidade após F1 (08/11/2026)

Na PR #22, o entrypoint de laboratório F0 `worker/index.ts` foi substituído por `worker/index.mjs` para reutilizar módulos MJS da R7, **sem ativá-los remotamente**. Esta atualização não reclassifica a F0 retroativamente nem altera seu gate de produção. Ver [Decisão de segurança F1](ADR_F1_IDENTIDADE_SHELL_V1.md).
