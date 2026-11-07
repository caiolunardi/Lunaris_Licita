# LICITA-ROD-20261107-016 — R3: integridade NATIVO e guardas de estado parental

- **Sistema:** `licita`.
- **Protocolo:** `context/v1`.
- **ID:** `LICITA-ROD-20261107-016`.
- **Corte/fuso:** 2026-11-07, America/Sao_Paulo.
- **Estado da rodada:** `PREPARADA` — testes locais aprovados; reauditoria externa ainda pendente.
- **Mandato:** usuário autorizou expressamente R3 após R1/R2.
- **Base:** [PR #13](https://github.com/caiolunardi/Lunaris_Licita/pull/13) @ `bb61c407b7ad5fe426b9532ee9fbf796291d01c7`.
- **Implementação:** [PR #15](https://github.com/caiolunardi/Lunaris_Licita/pull/15), `fix/ddl-v1r-r3-integridade-nativa-20261107`, draft, empilhada sobre PR #13.
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261107-016`.
- **D1 remoto, Worker produção, R2, Drive, Sheets e Apps Script:** `NAO_ALTERADOS`.
- **Ready para D1 remoto:** `NO`.

## Entrega e provas

1. [Relatório R3](../../docs/architecture/REMEDIACAO_R3_INTEGRIDADE_NATIVA_V1R.md): N03 (quatro CHECKs, sete índices), N15 (compra com título nativo ativo), A08/W2 parcial (NF/empenho/licitacao com crédito NATIVO).
2. [Migration bootstrap](../../migrations/0001_ddl_v1.sql): **40 tabelas, 48 índices explícitos, 57 triggers, 3 views** — ainda só local.
3. [Testes R3](../../tests/test_ddl_v1_r3_integridade.py): **26 cenários** novos, com prova do bloqueio de entradas NATIVO PENDENTE inválidas e de permissividade controlada para dados LEGADO pendentes.
4. [CI aprovada](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42369882876) no commit de implementação `d33d23125e87fe5db9e3ee6196fdb6788620b9a0`: 176 testes SQLite (8+61+15+17+21+28+26), `npm run check` e `wrangler d1 --local`.
5. Nenhuma reexecução do parecer externo inicial sobre este novo SHA; nenhuma prova de concorrência, Worker ou bytes reais.

## Limites e decisão

- A exceção `origem_dado='LEGADO'` é para fatos históricos migrados; somente serviço de importação com autorização deve poder usá-la. SQL não autentica sua proveniência.
- N15 corrigido no escopo testado; A08 parcialmente remediado; W2/W5 continuam exigindo implementação adicional.
- Dados e anexos **não** foram consultados nem importados do Apps Script; migração integral e cutover permanecem como última fase.
- Próximo escopo: R4 sobre imutabilidade/escopo e novas regressões, depois R5–R7 e reauditoria independente.

**Veredito:** `R3_LOCAL_COM_RESSALVAS`, não `READY` nem apto a merge/deploy remoto.
