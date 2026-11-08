# Lunaris Licita — F0/F1/F2 (laboratório isolado)

F0 é uma demonstração visual, F1 acrescenta API de identidade e F2 cadastra órgãos/fornecedores somente em Workerd/D1 local. **Ainda não é o app financeiro**. Contém React + TypeScript + Vite, `@cloudflare/vite-plugin` estável, Worker de laboratório isolado, sistema visual responsivo, Gabi G0 e dados **estritamente fictícios**. Reusa módulos R7 de JWT/IAM **somente dentro da identidade F1 local**, sem montar a API financeira. O manifest não possui binding D1/R2 nem variáveis de habilitação remota, não executa migrations nem utiliza credenciais reais.

## Executar localmente

```bash
cd web/ui
npm ci
npm run dev
npm run check
npm run preview
```

O `package-lock.json` foi gerado com npm no GitHub Actions e está versionado; use `npm ci` para instalações reproduzíveis.

**Não usar `npm run deploy` nem substituir o `wrangler.jsonc` da raiz.** O build é local e nenhum CI desta pasta publica recursos Cloudflare. Para navegar: `/`, `/identidade`, `/orgaos`, `/fornecedores`, `/componentes`, `/desempenho`. A F2 tem formulário e desativação de dados sintéticos em memória, sem guardar nada no servidor. A identidade fica indisponível no laboratório padrão; os cenários fictícios são opt-in, não autenticam ninguém. Teste Workerd/D1 local: `node --test web/integration/f1-miniflare.test.mjs` depois de instalar Miniflare apenas na raiz (a CI faz isso).

A versão em produção continua com o Worker `web/src/index.js` e o website bootstrap. O Worker HML permanece `web/src/hml/index.mjs` fail-closed. O laboratório usa `web/ui/wrangler.jsonc` (nome distinto, `workers_dev=false`, `preview_urls=false`, sem D1/R2/Drive e sem flag F1). A API F2 exige também `F2_RUNTIME_ENABLED=test_local_only` no Workerd + D1 local; nenhuma flag no manifest padrão. A API F1 exige hostname local (`licita.local.test`/localhost/127.0.0.1), `F1_RUNTIME_ENABLED=test_local_only` e D1 **somente em testes locais**; não definir em Cloudflare. Domínio remoto devolve 503 mesmo que alguém injete a flag. O Miniflare pinado usa `compatibilityDate=2026-08-06` no teste; validar compatibilidade de runtime de produção em gate próprio.

## Política de desempenho

- React puro com imports específicos; sem biblioteca de gráficos, sem fontes de rede, sem framework CSS ou pacote de roteamento na F0.
- Navegação via History API com `popstate` (sem full reload); Gabi carregada apenas sob clique.
- Gráficos construídos com CSS; `useDeferredValue` no filtro da fixture.
- Estilos com variáveis, temas claro/escuro/sistema, `prefers-reduced-motion`, layout responsivo 390/768/1280.
- CI calcula gzip real do build e falha acima de **120 KiB JS inicial** (exclui chunk lazy Gabi) ou **32 KiB CSS**.
- Esses tetos não provam LCP/INP. Exigem browser/perf lab específico e medições de campo antes de liberar produção.
- Em F2–F10, listas de produção deverão usar paginação, cache por empresa, cancelamento de requisições, invalidação explícita e virtualização somente se medida.
- A F0 permanece `VISUAL_COM_FIXTURES`; identidade F1 tem `API_LOCAL_VERIFICADA` apenas com JWT sintético/Workerd/D1 local, sem HML.

Não importar componentes do Órbita diretamente sem auditoria de dependências/licenças e teste do bundle.
