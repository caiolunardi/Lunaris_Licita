# LICITA-ROD-20261107-015 — R2: fidelidade histórica sem recriar movimentos

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261107-015`
- **Data/fuso:** 2026-11-07, America/Sao_Paulo
- **Estado da rodada:** `PREPARADA` — remediação SQL e testes locais; próxima reauditoria independente pendente.
- **Mandato humano:** autorização explícita para executar a R2 após a R1.
- **Origem:** parecer externo da PR #11 (N01/N02/N14); **base R1:** PR #12 @ `2c2548401c67574c539ee42164392fc3cc17e717`.
- **Branch/PR:** `fix/ddl-v1r-r2-fidelidade-legado-20261107` / [PR #13](https://github.com/caiolunardi/Lunaris_Licita/pull/13), draft, empilhada sobre PR #12.
- **Âncora:** `Licita-Round: LICITA-ROD-20261107-015`.
- **Banco remoto, R2, Google Drive, Apps Script e Worker publicados:** `NAO_ALTERADOS`.
- **Ready D1 remoto:** `NO`.

## Evidência e decisão

1. [Contrato físico R2](../../docs/architecture/REMEDIACAO_R2_FIDELIDADE_LEGADO_V1R.md): N01 aceita parcelas substituídas históricas com número reutilizado pela ativa, sem permitir duas ativas.
2. N02 aceita boleto `LEGADO` cancelado ligado a compra `CANCELADA`, **somente vínculo real da mesma empresa e fornecedor**, com conferência `PENDENTE/INCONSISTENTE`. Compra sem relação, novo boleto e título ativo continuam negados.
3. N14 preserva crédito bancário imutável e permite conferência mediante atestado próprio. Estado original declarado é preservado em campo próprio; revisão de atestado é append-only, exige cadeia válida e registra evento de auditoria.
4. Estrutura: **40 tabelas/48 índices/53 triggers/3 views**. Testes: [28 novas regressões R2](../../tests/test_ddl_v1_r2_legado.py) mais 122 anteriores = **150** casos SQLite locais. [Execução de referência](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42367324424).
5. Smoke Wrangler usa banco de teste **--local**, sem uso de D1 remoto. Nenhum dado real foi carregado.

## Riscos e continuidade

- Reauditoria independente do novo SHA: `NAO_VERIFICADO`.
- Ainda faltam R3–R7, N15 guardando mudanças na compra, N10 de imutabilidade global, e regras efetivas do Worker, inclusive autorização, concorrência e prova bancária/documental externa.
- A migração de 100% do Sheets e anexos Drive continua a **última fase** após aplicação pronta e homologada. Inventário real não realizado.
- A PR #9 original, PR #11 parecer e PR #12 R1 permanecem intactas. **Não fazer merge nem D1 `--remote`** por consequência desta rodada.
