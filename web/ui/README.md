# Lunaris Licita — F0 (laboratório isolado)

F0 é um **protótipo visual**, não o app financeiro. Contém React + TypeScript + Vite, `@cloudflare/vite-plugin` estável, Worker de laboratório isolado, sistema visual responsivo, Gabi G0 e dados **estritamente fictícios**. Não importa R7, não monta API financeira, não possui binding D1/R2, não executa migrations e não utiliza credenciais.

## Executar localmente

```bash
cd web/ui
npm ci
npm run dev
npm run check
npm run preview
```

O `package-lock.json` foi gerado com npm no GitHub Actions e está versionado; use `npm ci` para instalações reproduzíveis.

**Não usar `npm run deploy` nem substituir o `wrangler.jsonc` da raiz.** O build é local e nenhum CI desta pasta publica recursos Cloudflare. Para ver os fluxos de navegação: `/`, `/componentes`, `/desempenho`.

A versão em produção continua com o Worker `web/src/index.js` e o website bootstrap. O Worker HML permanece `web/src/hml/index.mjs` fail-closed. O laboratório usa `web/ui/wrangler.jsonc` (nome distinto, `workers_dev=false`, `preview_urls=false`, sem D1/R2/Drive).

## Política de desempenho

- React puro com imports específicos; sem biblioteca de gráficos, sem fontes de rede, sem framework CSS ou pacote de roteamento na F0.
- Navegação via History API com `popstate` (sem full reload); Gabi carregada apenas sob clique.
- Gráficos construídos com CSS; `useDeferredValue` no filtro da fixture.
- Estilos com variáveis, temas claro/escuro/sistema, `prefers-reduced-motion`, layout responsivo 390/768/1280.
- CI calcula gzip real do build e falha acima de **120 KiB JS inicial** (exclui chunk lazy Gabi) ou **32 KiB CSS**.
- Esses tetos não provam LCP/INP. Exigem browser/perf lab específico e medições de campo antes de liberar produção.
- Em F2–F10, listas de produção deverão usar paginação, cache por empresa, cancelamento de requisições, invalidação explícita e virtualização somente se medida.
- Até existir API segura, telas permanecem etiquetadas `VISUAL_COM_FIXTURES`.

Não importar componentes do Órbita diretamente sem auditoria de dependências/licenças e teste do bundle.
