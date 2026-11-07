# LICITA-ROD-20261107-020 — R7: fundação Worker e testes de integração parciais

- **Sistema:** `licita`.
- **Protocolo:** `context/v1`.
- **ID:** `LICITA-ROD-20261107-020`.
- **Corte/fuso:** 2026-11-07, America/Sao_Paulo.
- **Estado da rodada:** `PREPARADA` — incremento local provado; **rodada de integração NÃO encerrada**, faltam W1–W7 e 58 contratos completos.
- **Mandato:** responsável autorizou expressamente prosseguir com a R7 após R6.
- **Base:** [PR #18](https://github.com/caiolunardi/Lunaris_Licita/pull/18), SHA `44d49d73e26a785a1ded60eb80ed80f4a16722a0`.
- **Entrega:** [PR #19](https://github.com/caiolunardi/Lunaris_Licita/pull/19), draft empilhada sobre R6, branch `fix/ddl-v1r-r7-worker-seguranca-20261107`.
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261107-020`.
- **Ready para D1 remoto:** `NO`.
- **Worker publicado, HML/PROD D1, R2/Drive/Sheets/Apps Script reais, `main`:** `NAO_ALTERADOS`.

## Evidências

- [Relatório técnico R7 parcial](../../docs/architecture/REMEDIACAO_R7_FUNDACAO_WORKER_PARCIAL.md) e [matriz de 58 contratos](../../docs/architecture/MATRIZ_R7_58_CONTRATOS.md).
- Migrations locais em ordem `0001`→`0002`→`0003`→`0004`→`0005`; 0005 impede duplicata de referência bancária NATIVO ativa no mesmo destino e preserva o bruto LEGADO pendente.
- `security.mjs`: RSA/RS256 + JWKS + issuer/audience/exp + empresa/papel via D1. `domain.mjs`: um fluxo de recebimento transacional e um CAS de nota de título, ambos idempotentes, calendário 29–31. `documents.mjs`: verifica tamanho/hash de bytes de R2 sintético, **sem expurgo**. **Nenhum módulo está conectado à API publicada.**
- Provas: **28 testes Node novos**, **12 regressões SQLite W1**, **9 testes SQLite executando SQL emitido pelo Worker**. Totais **304 testes SQLite** e smoke Wrangler D1 `--local`; **43 tabelas, 54 índices, 205 triggers, 4 views**.
- [execução 42379689098](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42379689098) aprovada no SHA anterior à documentação final. Executar e conferir CI do HEAD final.
- Falhas intermediárias de geração de fixture (WebCrypto ausente no Node e IDs curtos do legado negados) corrigidas; logs e commits no histórico da PR, sem testes suprimidos.

## Bloqueios não negociáveis

**R7 não concluída.** Matriz: 15 casos parcialmente provados, 43 pendentes, nenhum E2E aprovado. Falta Worker real local com HTTP/D1/R2, concorrência real, W2/W3/W4/W5 completos, idempotência global e transações em todos os comandos, verificação de bytes R2+Drive e backup restaurável, calendário 24 meses + 30 dias, autorização por dono, Windows/Workers Builds, revisão independente R1–R7, plano de retorno e aceite humano. **D1 HML permanece intocado.**

**Próximo passo ao retomar:** continuar a PR #19 na própria rodada 020, primeiro Worker HTTP local com token verificável e autorização por empresa para consultas, depois completar serviços/casos do domínio e provas adversariais. Não iniciar uma nova R8 como substituição informal da R7 nem declarar R7 concluída com base em 304 testes físicos. Dados reais somente no cutover final do app completo/homologado.
