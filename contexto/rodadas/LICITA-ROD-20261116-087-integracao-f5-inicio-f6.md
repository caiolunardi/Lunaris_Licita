# LICITA-ROD-20261116-087 — integração F5 e início da ativação operacional F6

- **ID:** `LICITA-ROD-20261116-087`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `PREPARADA`


- Data: 16/11/2026, America/Sao_Paulo.
- Repositório canônico: `caiolunardi/Lunaris_Licita` (privado).
- Branch `main` após PR #44: `ca4087f9039ff73e730c82d126d76cf9c35c208b`.
- Branch F6: `feat/f6-transicao-operacional-20261116`; PR #45. Reconciliada por merge commit `45355e3f701aed42de86f0f9c35c29a6a8f4cdf7` (parentes PR45 + main PR44).
- Estado: **F5 PATCH INTEGRADO NA MAIN, DEPLOY E TESTES NOVOS PENDENTES; F6 INICIADA EM BRANCH, SEM DEPLOY/HOMOLOGAÇÃO REMOTA.**

## F5 — o que está integrado

A PR [#44](https://github.com/caiolunardi/Lunaris_Licita/pull/44) foi integrada à `main` pelo merge SHA `ca4087f`.

- Empenho usa o preço de venda da licitação; compra sempre inicia com custo unitário vazio, exigindo valor explícito informado pelo operador.
- Formulário e ficha F5 distinguem preço de venda e custo de aquisição; explicam que simulação F4 não altera `compra_itens` existente.
- Nenhuma mudança de backend R7, transação D1, migration, Access, segredo, bindings ou dado financeiro foi realizada nesse PR.
- Na revisão estática feita no HEAD da PR #44, **11/11 verificações estruturais passaram** (defaults por tipo, bloqueio de submissão sem custo, diferença semântica, regressões unitárias e e2e presentes). Isso **não é Vitest, build, Miniflare nem Playwright executado**.
- Vitest, TypeScript/Vite/build, Miniflare F5, Chromium e inspeção do deploy PROD do HEAD novo permanecem pendentes; GitHub Actions privadas não possuem provas recentes do SHA.
- A compra 534534543 e o empenho 908080 com fornecedor `Anagato Informática` foram declarados **inteiramente fictícios** pelo responsável, apesar de estarem gravados no D1 PROD. Não são operações reais, não justificam retificação econômica e não devem compor emissão F6, contas a receber ou fluxo de caixa reais. P244 cobre classificação/saneamento auditável posterior; P243 é funcionalidade genérica futura para retificar custos reais se necessário. Não rodar SQL UPDATE/DELETE para “limpar”.
- O `web/ui/package-lock.json` regenerado no clone do operador permanece fora do Git remoto e deve ser preservado.

## F6 — preparação para transição real

A F6 já existe como frontend/Worker, com base R7, ACL/JWT, controle de quantidades, expedição e recebimento por item, notas internas de venda, parcelas e retificação. O gate de produção em `a2-runtime-gate.mjs` permite F3–F7 com Access/D1/flags corretos; **não há evidência de teste remoto F6 nesse SHA**.

A PR [#45](https://github.com/caiolunardi/Lunaris_Licita/pull/45) prepara:
- Rótulo funcional F6 sem qualificador `local` na UI verificada.
- Preço de venda ao órgão identificado na nota interna.
- Aviso visível de que cadastrar nota interna/parcelas **não emite NF-e pela SEFAZ**. NFs oficiais, se houver, são emitidas externamente.
- Mensagem de aceite/recusa sem alegar execução exclusivamente local.
- Regressão Playwright corrigida: conferir a coluna de preço somente **após selecionar o empenho**, quando há tabela.
- Contexto unificado F5/F6 na branch, preservando os dois históricos e sem duplicar pendência P244.

## Entrega, testes e próximos gates

1. Em checkout Windows atualizado da `main` após integração, preservar o `web/ui/package-lock.json` local e executar `npm --prefix web/ui test`, `npm --prefix web/ui run build` e `node --test web/integration/f5-miniflare.test.mjs`; configurar `LICITA_PYTHON` e Miniflare apenas se necessário. Chromium F5 é validação adicional se disponível.
2. Inspecionar no browser autenticado os campos de uma **nova compra sem gravar no D1 PROD**: custo unitário inicialmente vazio, quantidade/valor exigidos para habilitar confirmação. Conferir `/empenhos` e `/compras` após atualização/publicação. Não inferir publicação apenas do merge no GitHub.
3. Para F6, executar `npm --prefix web/ui test`, `npm --prefix web/ui run build`, `node --test web/integration/f6-miniflare.test.mjs` e Playwright F6 se instalado. Somente depois promover a PR #45 com evidência, atualizar checkout, publicar Worker explicitamente se não houver deploy automático comprovado e inspecionar `/envios` e `/notas-fiscais` **em leitura na empresa correta**.
4. **Sem novos lançamentos fictícios no D1 PROD**, sem NF-e/SEFAZ, sem migração, sem mudanças de schema/bindings/secrets. Homologação operacional completa da F6 só com dados legitimamente autorizados; testes sintéticos devem ocorrer local/HML.
5. R7 E5/E6, migração do legado, backup externo/restore, retenção e auditoria abrangente ficam para seus gates finais, conforme política de entrega contínua. Não reabrir F0–F10 visual.

## Observação sobre provas

Nesta rodada foram executadas somente inspeções estáticas do código via conector GitHub e integração Git PR #44. **Não houve execução de comandos npm, Node/Workerd/Miniflare, Playwright ou Wrangler, nem verificação remota Cloudflare ou D1.** Evitar reportar esses gates como PASS.
