# LICITA-ROD-20261107-014 — R1: preservação documental e retenção

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261107-014`
- **Corte/fuso:** 2026-11-07, America/Sao_Paulo
- **Estado da rodada:** `PREPARADA` — implementada e testada localmente, sem parecer independente sobre o novo SHA.
- **Autorização:** pedido explícito do responsável para executar remediação **R1** do parecer externo PR #9.
- **Base da implementação:** `1554b5e4ed9f4d0952123225618db40dd2ab769f` (PR #9, preservada).
- **Branch/PR:** `fix/ddl-v1r-r1-documentos-20261107` / [PR #12](https://github.com/caiolunardi/Lunaris_Licita/pull/12), draft.
- **Âncora:** `Licita-Round: LICITA-ROD-20261107-014`.
- **Banco remoto / arquivos reais / Worker PROD:** `NAO_ALTERADOS`.
- **Ready para D1 remoto:** `NO`.

## Evidências e alcance

- [Relatório R1](../../docs/architecture/REMEDIACAO_R1_DOCUMENTOS_V1R.md): guardas de versão, localização, transferência, bloqueio legal, arquivo e backup.
- [Migration SQL](../../migrations/0001_ddl_v1.sql): 39 tabelas e 47 triggers; bloqueio de toda origem nasce ativo com alegação histórica de liberação preservada; transferência de toda origem começa PENDENTE e preserva estados alegados pelo legado separadamente; cronômetro real 30x24h gerado no SQLite; proibição de `DELETE` físico e de mutação de identidade de cópias; Drive preservado.
- [Regressões novas](../../tests/test_ddl_v1_r1_documentos.py) (21 cenários) e [A06 adaptada](../../tests/test_ddl_v1_regressoes_auditoria.py) (17 cenários, sem datas falsas como condição de êxito).
- [CI local com Wrangler](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42334411637): **122 testes SQLite** e build local D1 completos, sem `--remote`. Conferir próximo run de checkpoint para último SHA.
- [Reauditoria externa anterior](https://github.com/caiolunardi/Lunaris_Licita/pull/11) permaneceu **reprovação da versão anterior**; não extrapolar para aprovação desta versão.

## Bloqueios vigentes

- R1 protege o **registro SQL** e documenta atestações; somente backend poderá verificar bytes, backup independente e elegibilidade de 24 meses + 30 dias para exclusão.
- N01/N02/N14 e demais achados aguardam R2–R7.
- Dados reais do Apps Script/Sheets/Drive não foram consultados, importados ou apagados; cutover integral permanece última fase.
- A PR #12 **não substitui** a PR #11 e não deve ser mesclada até encerrar os gates e emitir uma nova reauditoria de SHA congelado.
