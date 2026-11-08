# LICITA-ROD-20261106-011 — Remediação DDL V1 após auditoria transversal

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261106-011`
- **Corte/fuso:** 2026-11-06, America/Sao_Paulo
- **Estado da rodada:** `PREPARADA` — SQL remediado, só validação local; revisão externa ainda pendente.
- **Origem e autorização:** responsável confirmou manter a capacidade histórica de registrar boletos sem compra e autorizou corrigir os achados e delinear regras.
- **Base da correção:** PR #7, commit `81212c206d0c6b4d8f05f005b8dc4424f3b963f9` auditado pela PR #8.
- **Código de remediação:** PR #9, `fix/ddl-v1-auditoria-regras-boletos-20261106`.
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261106-011`.
- **Independência da reauditoria:** `NAO_VERIFICADO`.
- **Ready D1 remoto:** `NO`.
- **Deploy, banco remoto, Drive, R2 ou Sheets alterados:** `NENHUM`.

## Evidências

1. [Contrato de negócio V1-R](../../docs/architecture/CONTRATO_NEGOCIO_V1_R.md): boleto FORNECEDOR avulso sem compra, boleto com compra validada e fornecedor compatível, conta DIVERSO avulsa/recorrente com PDF opcional e identidade mensal permanente.
2. [Remediação mapeada](../../docs/architecture/REMEDIACAO_AUDITORIA_DDL_V1_R.md): 12 achados A01–A12 tratados na DDL, com obrigações remanescentes no Worker; 39 tabelas, 47 índices, **36 triggers**, 3 views.
3. [Regressões](../../tests/test_ddl_v1_regressoes_auditoria.py): 17 cenários que **negam estados inválidos** e aceitam legítimos; total 101/101 testes locais nas quatro suítes.
4. [Execução de CI 42311006484](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42311006484): SQLite e Wrangler D1 `--local` com 39 tabelas, sem credenciais de produção.
5. [Parecer adversarial original](https://github.com/caiolunardi/Lunaris_Licita/blob/audit/ddl-v1-transversal-20261106/docs/auditorias/PARECER_TRANSVERSAL_DDL_V1_20261106.md): 12 provas de risco, CI verde como demonstração **do defeito** da versão anterior.

## Limites e continuidade

- Os 58 testes funcionais acordados anteriormente **não equivalem** aos 101 testes SQL locais. Faltam domínio Worker, concorrência, autorização Google/Cloudflare Access, somatórios por item, R2→Drive com bytes comprovados, regra de temporalidade 24 meses +30 dias, e auditoria externa independente.
- A matriz 350/350 cobre campos documentados no código Apps Script, **não inventário real** das planilhas e anexos; migração integral no final do app pronto.
- **Manter PR #9 draft**, sem merge e sem `wrangler d1 execute --remote`. Dar nova auditoria independente com SHA da PR #9; só depois decidir sobre aplicação ao D1 de homologação.
