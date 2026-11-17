# LICITA-ROD-20261116-096 — F7 integrada à main, teste local integral e promoção pendente

- **ID:** `LICITA-ROD-20261116-096`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ENCERRADA`

## Eventos e evidências

Em 17/11/2026, o responsável executou no checkout Windows `feat/f7-preparacao-financeira-20261117` atualizado até `abcd66e`, após a integração prévia da F6 da PR #47:

- **Vitest:** `npm --prefix web/ui test` — **18 arquivos, 75/75 testes PASS**, 0 falhas ou ignorados. Inclui `web/ui/src/cash/CashPage.test.tsx` (2 testes) e `web/ui/src/finance/FinancePage.test.tsx` (1 teste).
- **TypeScript/Vite:** `npm --prefix web/ui run build` — `tsc --noEmit`, build Worker/cliente e `F0_BUDGET_PASS`, JS total gzip 175320/245760, CSS gzip 11092/32768.
- **Miniflare F6 + F7:** `node --test web/integration/f6-miniflare.test.mjs web/integration/f7-miniflare.test.mjs` — **37/37 PASS**, 19 cenários F6 e 18 F7, sem falhas, skips ou cancelamentos. Cobertura sintética inclui fluxo de nota interna F6 → parcela de conta a receber F7 (sem lançamento bancário duplicado), vencimentos versionados, crédito parcial, limite monetário, retenção atestada, estorno, projeção conservadora, permissões hierárquicas, JWT e isolamento por empresa.
- **Playwright F7 Chromium:** `npm --prefix web/ui run test:e2e -- f7.spec.ts` — **4/4 PASS**, resoluções **390/768/1280 pixels** e rota fail-closed sem DB/flags.
- O `web/ui/package-lock.json` permaneceu marcado `M` no computador do operador. A atualização da branch não alterou esse arquivo.

**Git:** a PR [#48](https://github.com/caiolunardi/Lunaris_Licita/pull/48) foi integrada à `main` no commit **`ddc1928d9594d6a194128606cee82518c147ba90`**, depois de reconciliar a base F6 e manter as rodadas 094 e 095. A PR #47 já estava integrada no commit `8d4eb3e5`.

## Escopo de aceite

A **F6 está validada no escopo funcional local** (72/72 Vitest, 37/37 Miniflare, build e 4/4 Playwright em seu próprio gate). A F7 está **validada localmente para o incremento de navegação e preparação financeira**, com 75/75 Vitest, 37/37 Miniflare, build e 4/4 Playwright. O Worker F7, contas a receber, crédito parcial, estorno, retenções e dashboard conservador já existiam no baseline e foram novamente exercitados nos testes.

**Este marco não representa:** publicação do commit de merge no Cloudflare; prova de funcionamento da versão F7 ativa no domínio; operação financeira real em D1 PROD; saldo bancário sincronizado; emissão de NF-e na SEFAZ; saneamento dos dados fictícios da Anagato; auditoria final R7 E5/E6; migração do Apps Script ou revisão de produção integral. Nenhuma migration, operação D1 remoto, alteração de Access, secrets, bindings ou R2 foi executada nesta rodada.

## Próximos passos seguros

1. No checkout do operador: `git switch main` e `git pull --ff-only` (preservar o lockfile modificado), publicar pelo fluxo existente do Cloudflare após conferir branch e build, sem migration/bootstrap.
2. Conferir implantação efetiva com `npx wrangler deployments status --name lunaris-licita` e UI autenticada. Em `/financeiro` deve aparecer o encaminhamento **Ver parcelas a receber (F7)** e em `/contas-receber` o cabeçalho de acesso autenticado; confirmar ligação F6 `/notas-fiscais` → F7 sem iniciar mutações.
3. Inspecionar os relatórios/recebíveis somente em **leitura** e verificar que registros fictícios PROD não estejam sendo usados como base de decisões de caixa. **Não registrar créditos, estornos, depósitos, remessas, notas nem retenções fictícios no D1 PROD**. Ensaios de escrita financeira somente local/HML sob controles R7.
4. Após smoke, avançar com homologação operacional F7 de dados verdadeiros e auditáveis, organizada por recebíveis, vencimentos, crédito parcial, retenções, estornos e estimativa conservadora. R7 E5/E6 e P244 ficam para sua etapa final independente.

O aceite deste incremento é **local, não produtivo**, e não antecipa os gates financeiros posteriores.
