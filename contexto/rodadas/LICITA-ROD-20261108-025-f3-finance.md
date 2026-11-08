# LICITA-ROD-20261108-025 — F3 financeiro local, títulos e recorrências

- **Sistema:** `licita`.
- **Protocolo:** `context/v1`.
- **ID:** `LICITA-ROD-20261108-025`.
- **Corte/fuso:** 2026-11-08, America/Sao_Paulo.
- **Estado da rodada:** `EM_EXECUCAO` — código financeiro e UI preparados, Workerd 25/25 e UI 23 Vitest + 16 Chromium aprovados no checkpoint; aceite humano e revisão independente ainda em aberto.
- **Mandato:** usuário autorizou expressamente implementar F3 e destacou o financeiro como principal para prevenção de desorganização e controle de caixa.
- **PR:** [#24](https://github.com/caiolunardi/Lunaris_Licita/pull/24), draft, `feat/frontend-f3-contas-recorrencias-20261108`, base F2 PR #23.
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261108-025`.
- **Ready Cloudflare remote:** `NO`.
- **main, PROD, HML, D1/R2 remotos, migrations, legado:** `NAO_ALTERADOS`.

## Implementado
- `web/ui/worker/f3-finance.mjs`: BFF com JWT Access e sessão IAM R7, RBAC/ACL negativa, listas paginadas, fichas e baixas, criação título DIVERSO/FORNECEDOR sem compra, criação regra mensal, comandos R7 de quitação/undo/revisão/cancelamento/materialização/reajuste/fim, prévia R7 que não duplica a recorrência. Escritas novas em D1.batch com journal e auditoria; paginador <=50, filtro temporal e nome. Falha fechado sem flag/hostname/binding D1.
- `web/ui/src/finance/`: painel de compromissos do mês, lista de contas, recorrências; valores digitados com parsing inteiro BRL, histórico, CRUD/ações no Worker local, preview separado no estado fixture. Backend remoto/publicação não habilitados.
- Provas: `web/integration/f3-miniflare.test.mjs` com 25 cenários (auth, cross-tenant, ACL, LEGADO, criação, replay, CAS, pagamento/undo, regra, prévia sem dupla contagem, cursor restrito e reajuste histórico fail-closed) em [execução Workerd](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42495554726). [UI 23 Vitest e 16 Chromium](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42495297918) aprovada no checkpoint `3a0b5c9`. Confirmar no SHA documental final.

## Intencionalmente não incluído
- R7 E5 funcional e E6 auditoria, deploy remoto, subida de boleto PDF e comprovantes R2/Drive, cron de materialização automática, fluxo de receitas/contas a receber e saldo bancário F7.
- Prévia mensal distingue `totalConhecidoCent`, `completo` e `incompletos`; jamais chamar esse valor de saldo ou dinheiro recebido.
- Revisão adversarial independente e análise de acessibilidade/performance em dados de produção são pendências de aceite.

## Próximo passo
Concluir Vitest/Playwright, orçamento gzip e CI raiz no SHA final. Se verde, entregar código em PR draft para avaliação, **sem merge ou deploy**. Prosseguir F4 licitações após aceite da fase ou ajustes de alto risco.
