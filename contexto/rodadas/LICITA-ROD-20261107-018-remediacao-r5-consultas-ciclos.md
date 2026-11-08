# LICITA-ROD-20261107-018 — R5: consultas, ciclos e higiene

- **Sistema:** `licita`.
- **Protocolo:** `context/v1`.
- **ID:** `LICITA-ROD-20261107-018`.
- **Corte/fuso:** 2026-11-07, America/Sao_Paulo.
- **Estado da rodada:** `PREPARADA` — implementação SQL e provas locais; reauditoria independente pendente.
- **Mandato:** o responsável autorizou expressamente seguir para R5 após R4, solicitando manter contexto atualizado continuamente.
- **Base:** [PR #16](https://github.com/caiolunardi/Lunaris_Licita/pull/16), `9b99cf267ef9e9092b2d0500e18686644cddc39f`.
- **Implementação:** [PR #17](https://github.com/caiolunardi/Lunaris_Licita/pull/17), draft empilhada sobre R4; branch `fix/ddl-v1r-r5-projecoes-ciclos-higiene-20261107`.
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261107-018`.
- **D1 remoto HML/PROD, Worker publicado, R2, Google Drive, Sheets, Apps Script e `main`:** `NAO_ALTERADOS`.
- **Ready para D1 remoto:** `NO`.

## Entrega e testes

1. [Relatório R5](../../docs/architecture/REMEDIACAO_R5_CONSULTAS_CICLOS_HIGIENE_V1R.md): N12/N13/N16–N19 e A03/A12 parciais, com resultados e obrigações que permanecem fora do SQL.
2. Migration `migrations/0003_ddl_v1r_r5.sql` sobre a sequência local `0001` e `0002`. O CHECK de datas de `0001` foi corrigido exclusivamente antes da primeira implantação D1 remota para permitir formatos UTC com milissegundos e ordem temporal real.
3. 30 testes R5 positivos/negativos; total de **239 testes SQLite**. Esquema local esperado: **40 tabelas, 49 índices, 186 triggers, 3 views**.
4. [Execução técnica](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42376047723): SQLite, Node/contexto e Wrangler D1 local; conferir conclusão e novo SHA de CI final após os commits documentais.
5. Regressões R1–R4 preservadas. Testes antigos de ações legítimas foram adaptados com justificativa, revisão ou operação e autoria, não removidos.
6. Se uma segunda quitação LEGADO conflitar, a DDL rejeita o vínculo operacional; só o futuro importador poderá preservar e reconciliar o registro bruto em quarentena. Não afirmar migração real.

## Ressalvas e próxima etapa

- O SQL não comprova token Google/Access, autenticidade do ator, hashes/bytes/backup, condições temporais do serviço nem dados reais. `origem_dado` não constitui autorização.
- Os 58 contratos de domínio do Worker e W1–W7 não foram implementados; R6/R7 e auditoria externa são gates obrigatórios.
- Sem merge ou implantação: a PR permanece draft. A migração final será integral após homologação.
- **Veredito:** `R5_LOCAL_TESTADA_COM_RESSALVAS`; não usar `READY=YES` por CI verde.
