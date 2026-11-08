# Lunaris Licita — F0/F1/F2/F3/F4/F5/F6/F7/F8/F9/F10 (laboratório isolado)

F0 é uma demonstração visual, F1 acrescenta API de identidade e F2 cadastra órgãos/fornecedores e F3 adiciona contas/recorrências/comandos financeiros R7, e F4 licitações/itens/resultado parcial e F5 empenhos/compras/custos de pedidos somente em Workerd/D1 local. **Ainda não é um sistema financeiro remoto em produção**. Contém React + TypeScript + Vite, `@cloudflare/vite-plugin` estável, Worker de laboratório isolado, sistema visual responsivo, Gabi G0 e dados **estritamente fictícios**. Reusa JWT/IAM da R7 em F1/F2/F3/F4/F5 e os comandos financeiros R7 somente dentro do Worker de laboratório. Nenhum endpoint financeiro remoto está liberado. O manifest não possui binding D1/R2 nem variáveis de habilitação remota, não executa migrations nem utiliza credenciais reais.

## Executar localmente

```bash
cd web/ui
npm ci
npm run dev
npm run check
npm run preview
```

O `package-lock.json` foi gerado com npm no GitHub Actions e está versionado; use `npm ci` para instalações reproduzíveis.

**Não usar `npm run deploy` nem substituir o `wrangler.jsonc` da raiz.** O build é local e nenhum CI desta pasta publica recursos Cloudflare. Para navegar: `/`, `/identidade`, `/orgaos`, `/fornecedores`, `/licitacoes`, `/financeiro`, `/contas-pagar`, `/recorrencias`, `/componentes`, `/desempenho`. A F2 tem formulário e desativação de dados sintéticos em memória, sem guardar nada no servidor. A identidade fica indisponível no laboratório padrão; os cenários fictícios são opt-in, não autenticam ninguém. Teste Workerd/D1 local: `node --test web/integration/f1-miniflare.test.mjs` depois de instalar Miniflare apenas na raiz (a CI faz isso).

A versão em produção continua com o Worker `web/src/index.js` e o website bootstrap. O Worker HML permanece `web/src/hml/index.mjs` fail-closed. O laboratório usa `web/ui/wrangler.jsonc` (nome distinto, `workers_dev=false`, `preview_urls=false`, sem D1/R2/Drive e sem flag F1). A F3 exige adicionalmente `F3_RUNTIME_ENABLED=test_local_only`, com JWT, D1 e hostname locais; nenhum binding no manifest. Teste: `node --test web/integration/f3-miniflare.test.mjs` na raiz após instalar Miniflare como a CI. O painel F3 mostra compromissos de saída, não saldo bancário ou receitas F7. A API F2 exige também `F2_RUNTIME_ENABLED=test_local_only` no Workerd + D1 local; nenhuma flag no manifest padrão. A API F1 exige hostname local (`licita.local.test`/localhost/127.0.0.1), `F1_RUNTIME_ENABLED=test_local_only` e D1 **somente em testes locais**; não definir em Cloudflare. Domínio remoto devolve 503 mesmo que alguém injete a flag. O Miniflare pinado usa `compatibilityDate=2026-08-06` no teste; validar compatibilidade de runtime de produção em gate próprio.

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

## F3 — contrato e continuidade
A implantação remota não está habilitada. Consulte [contrato de API financeiro](../../docs/frontend/F3_API_CONTRACT_V1.md), [decisão de arquitetura](../../docs/frontend/ADR_F3_FINANCE_LOCAL_V1.md), [handoff de desenvolvimento](../../contexto/HANDOFF_F3_F4_20261108.md). A implementação local F3 passou em [CI F3 25/25](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42495723271) e [UI 23 Vitest/16 Chromium](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42495723301) no commit `2975933442da7e8d74592c77c522b2780acb6d34`. Não usar `wrangler deploy` sem autorização e gates remotos específicos.

## F4 — Licitações e resultados locais
A tela React lazy `/licitacoes` integra lista com cursor e filtros, fichas com itens, resultado por item (ganho parcial, perda e cancelamento), documentos tipados e referências de empenhos, além de ciclo comercial. Ela **não emite empenho nem transforma vitória em receita**. Dados da demonstração são fictícios e ficam somente em memória.

O Worker `f4-tenders.mjs` exige hostname de laboratório, `F1_RUNTIME_ENABLED=F4_RUNTIME_ENABLED=test_local_only`, JWT+sessão R7 e D1 sintético local; caso contrário, devolve 503. `web/ui/wrangler.jsonc` não contém binding remoto ou flags. Metadados de documentos já vinculados podem ser consultados; é possível vincular referência existente com ACL, mas nenhum PDF é enviado/baixado nesta etapa. Use `node --test web/integration/f4-miniflare.test.mjs` na raiz com Miniflare de CI, ou workflow `.github/workflows/f4-licitacoes.yml`.

[Contrato F4](../../docs/frontend/F4_API_CONTRACT_V1.md) · [decisão técnica F4](../../docs/frontend/ADR_F4_LICITACOES_V1.md) · [matriz de testes](../../docs/frontend/F4_TEST_MATRIX_V1.md) · [handoff F4→F5](../../contexto/HANDOFF_F4_F5_20261108.md). E5/E6 e release remoto **não** foram autorizados.

## F5 — Empenhos, compras e custos no laboratório
Rotas React lazy `/empenhos` e `/compras`, seleção do processo de origem, fornecedor ativo da empresa, controle por item do saldo `ganho – empenhado` e `empenhado – comprado`, com criação de vários empenhos/compras fracionados, custos adicionais da compra (frete, outras despesas, condição/prazos) e consulta de fichas. A demonstração usa dados sintéticos somente na memória e não carrega dados reais. Não gera boleto, nota fiscal, conta a receber, baixa ou pagamento automaticamente.

Worker `web/ui/worker/f5-commercial.mjs` só funciona em hostname local com `F1_RUNTIME_ENABLED=F5_RUNTIME_ENABLED=test_local_only` e D1 sintético configurado; JWT/ACL R7 são exigidos. O frontend nunca liga Worker remoto. A criação usa `createCommitment`/`createPurchase` R7 e triggers R7 W5 de limites quantitativos; PATCH custos usa CAS+D1.batch+journal+auditoria. **Correção de bug real R7:** `web/src/r7/commercial-steps.mjs` foi alterado pontualmente para incluir `fornecedorId` no hash de `CRIAR_PURCHASE`, evitando replay trocando fornecedor após revisão de custos. Não desfazer na integração.

Executar suite local: `node --test web/integration/f5-miniflare.test.mjs` com `miniflare` instalado pela CI; workflow `.github/workflows/f5-commercial.yml`. Navegador: `web/ui/tests/e2e/f5.spec.ts` (390/768/1280). Referências: [ADR F5](../../docs/frontend/ADR_F5_EMPENHOS_COMPRAS_V1.md), [contrato F5](../../docs/frontend/F5_API_CONTRACT_V1.md), [matriz de testes F5](../../docs/frontend/F5_TEST_MATRIX_V1.md), [handoff F5→F6](../../contexto/HANDOFF_F5_F6_20261108.md). Cloudflare remoto, D1/R2 reais, E5/E6 e merge NÃO autorizados.

## F6 — Remessas, entregas e notas fiscais
UI lazy /envios e /notas-fiscais, remessas parciais, aceites/recusas com motivo, rastreio, NF de venda com parcelas, conciliação e retificação ADMIN; Worker f6-fulfillment.mjs com JWT, ACL por empresa, CAS, idempotência e D1 sintético local. F6 cria contas_receber nas notas mas NÃO recebimentos, que são F7. Worker só localhost mais flags F1/F6 test_local_only e DB local; sem binding/deploy remoto. Checkpoint c86d32a2: F6 18/18 Workerd, UI 28/28 Chromium e oito workflows verdes; reconferir HEAD da PR #27. [decisão](../../docs/frontend/ADR_F6_ENVIOS_NOTAS_V1.md) · [contrato](../../docs/frontend/F6_API_CONTRACT_V1.md) · [handoff](../../contexto/HANDOFF_F6_F7_20261108.md).

## F7 — Fluxo de caixa para leigos e recebíveis
Home / com empresa ativa: ainda pagar, já pagou, realmente entrou e previsto, agenda e limite conservador (saldo atual INFORMADO pelo usuário em memória menos contas abertas e reserva). /contas-receber usa parcelas F6 sem duplicação, R7 crédito parcial, estorno/atestado, prazo CAS com Worker local JWT/ACL/D1. Sem banco conectado, sem saldo no localStorage, sem deploy. Testes node --test web/integration/f7-miniflare.test.mjs web/integration/f7-cashflow-math.test.mjs e Chromium 390/768/1280. No SHA f3dea2ff1d6c00fa11eec6a7a477023c77205f8b houve 9 workflows verdes, F7 25 testes, 32 Chromium. Performance passou limites de entry 120KiB, lazy 40KiB, total JS 240KiB, CSS 32KiB gzip. Reconfirmar HEAD final. [decisão](../../docs/frontend/ADR_F7_CAIXA_RECEBIVEIS_USABILIDADE_V1.md), [handoff](../../contexto/HANDOFF_F7_F8_20261108.md). E5/E6, UX real e auditoria ainda abertas.

## F8 — Biblioteca e arquivos com versões sem apagar o histórico
A rota /documentos inclui biblioteca, filtro, 3 passos para escolher dono/role/arquivo, versionamento e histórico, download SHA-256 e apresentação conservadora de guarda administrativa. Backend web/ui/worker/f8-files.mjs + f8-version-stream.mjs reusa upload R7 e D1/R2 sintéticos Miniflare, JWT/sessão/ACL negativa, hash/read-back, CAS/journal idempotente, limite 8MiB PDF/XML/PNG/JPEG/TXT, no-store/attachment. Sem URL pública, R2.delete ou Drive/backup conectado. F8 só funciona com host local, F1/F8 test_local_only e D1/R2 local; publicada sem bindings.

**Checkpoint de F8 no SHA 3c71f747b1cc8c43757005771cfbb56c5132370f:** [F8 R2/Workerd/D1 15/15](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594453); [F0 UI 42/42 Vitest, Chromium 36/36 em 390/768/1280 e performance](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594259); [Fase 1](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594277), [Fase 2](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594286), [Fase 3](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594357), [Fase 4](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594287), [Fase 5](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594208), [Fase 6](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594218), [Fase 7](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594285) e [CI raiz/context/v1](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594290) **10/10 workflows SUCCESS**. Raiz 165/165 testes Node, 130/130 Workerd, zero erros de contexto. Transferência gzip: 71399/122880 JS inicial, 11247/40960 maior chunk sob demanda, 143013/245760 JS total, 9426/32768 CSS. **Revalidar também os 10 CIs no SHA documental final.**

Testes web/integration/f8-miniflare.test.mjs, web/ui/src/documents/types.test.ts, web/ui/tests/e2e/f8.spec.ts; workflow .github/workflows/f8-documents.yml. [decisão](../../docs/frontend/ADR_F8_DOCUMENTOS_ARQUIVO_V1.md) · [API](../../docs/frontend/F8_API_CONTRACT_V1.md) · [roteiro UX](../../docs/frontend/F8_USABILIDADE_DOCUMENTOS_V1.md) · [handoff](../../contexto/HANDOFF_F8_F9_20261108.md). R7 E5/E6, OAuth Drive real, backup independente, cron automático, AV e pesquisa humana pendentes.

## F9 — cotações, avisos, equipe, configurações, auditoria e ajuda
Rotas lazy /cotacoes, /notificacoes, /configuracoes, /equipe, /auditoria e /ajuda; BFF `web/ui/worker/f9-tools.mjs` e `f9-price-math.mjs` locais. Fórmula BigInt em centavos, quantidade milésima, margem de venda e markup claramente separados; preços estimados não alteram contas bancárias. Cotações em D1 com intent/idempotência e audit. Envio externo de avisos **NÃO HABILITADO**: prefs e destinatários D1, ativo=0, remetente NULL, preview de títulos verificados, sem SMTP, cron ou outbox despachado. Administração apenas ADMIN, revogação de membros não ADMIN confirmada, bloqueios negativos R7, auditoria paginada. Help local versionado sem IA. JWT RS256/sessão/tenant, Origin, flags F1/F9 test_local_only; manifest público não contém bindings.

**Checkpoint funcional F9 SHA `a3fe0002fc6d4ae4f2f772e847462360cd790e22`:** [F9 6/6 testes BigInt/margem + 17/17 Workerd/D1/JWT/ACL](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919225); [Fase 1](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919321), [Fase 2](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919181), [Fase 3](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919163), [Fase 4](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919183), [Fase 5](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919222), [Fase 6](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919206), [Fase 7](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919203), [Fase 8](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919337) SUCCESS; [CI raiz 165/165 testes Node + 130/130 Workerd + verificador context/v1 zero erros no checkpoint pré-rodada](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919246). [F0/UI Chromium e orçamento](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919226) devem ser reconfirmados no HEAD final. **Para F10, exigir 11/11 workflows verdes no SHA documental definitivo, e não inferir de um checkpoint parcial.**

[ADR](../../docs/frontend/ADR_F9_FERRAMENTAS_ADMIN_V1.md) · [API](../../docs/frontend/F9_API_CONTRACT_V1.md) · [matriz](../../docs/frontend/F9_TEST_MATRIX_V1.md) · [UX](../../docs/frontend/F9_USABILIDADE_INICIANTES_V1.md) · [handoff](../../contexto/HANDOFF_F9_F10_20261108.md). R7 E5/E6 e Gabi F10 read-only pendentes. Sem deploy.

## F10 — Gabi + release visual seguro

Interface React Gabi: chat sem histórico persistido, exemplos sintéticos com empresa ativa, fontes internas permitidas e proteção contra alterar ou enviar qualquer registro. Worker `f10-gabi.mjs` com GET capabilities/POST ask apenas host Miniflare + `F1_RUNTIME_ENABLED=F10_RUNTIME_ENABLED=test_local_only`, JWT Access RS256, sessão, membership READ e negativas por registro/agregado. `f10-gemini.mjs`: modelo fixo Gemini 2.5 Flash e segredo `GEMINI_API_KEY` só no Worker, habilitação adicional `F10_GEMINI_ENABLED=test_local_only`; nenhum egress real sem gate.

A raiz é preparada para deploy visual `npm run build:visual` gerando `web/ui/dist/client`; raiz `wrangler.jsonc` entrega SPA e Worker de URLs API, sem D1/R2/vars e com Access externo obrigatório. O build do Cloudflare deve ser configurado no painel. [runbook](../../docs/operations/RELEASE_VISUAL_F10_V1.md), [decisão](../../docs/frontend/ADR_F10_GABI_READONLY_V1.md), [API](../../docs/frontend/F10_API_CONTRACT_V1.md), [testes](../../docs/frontend/F10_TEST_MATRIX_V1.md). Release visual e migração/release financeira são coisas separadas.
