# LICITA-ROD-20261107-017 — R4: propriedade, imutabilidade e proveniência

- **Sistema:** `licita`.
- **Protocolo:** `context/v1`.
- **ID:** `LICITA-ROD-20261107-017`.
- **Rodada:** `LICITA-ROD-20261107-017`.
- **Corte/fuso:** 2026-11-07, America/Sao_Paulo.
- **Estado da rodada:** `PREPARADA` — SQL e regressões locais aprovados, sem reauditoria externa.
- **Mandato:** responsável autorizou expressamente seguir para R4 após R3.
- **Base congelada:** PR #15, SHA `839126d05f4c277a2bb3a4f38a5a745c37380023`.
- **Implementação:** [PR #16](https://github.com/caiolunardi/Lunaris_Licita/pull/16), branch `fix/ddl-v1r-r4-propriedade-proveniencia-20261107`, draft, base PR #15.
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261107-017`.
- **D1 remoto HML/PROD, Worker PROD, bucket R2, Google Drive, Sheets, Apps Script e `main`:** `NAO_ALTERADOS`.
- **Ready para D1 remoto:** `NO`.

## O que foi entregue

1. [Relatório R4](../../docs/architecture/REMEDIACAO_R4_PROPRIEDADE_PROVENIENCIA_V1R.md) cobre N07–N11 e A04/A10 parcialmente: chave de R2 global e namespace, ID Drive global, empresa imutável em 38 tabelas, origem imutável em 35, título pago imutável e DELETE físico vedado em 21 outras tabelas.
2. Duas migrations sequenciais locais: [migration 0001](../../migrations/0001_ddl_v1.sql) e [migration 0002](../../migrations/0002_ddl_v1r_r4.sql). Resultado combinado: **40 tabelas, 49 índices, 173 triggers e 3 views**. Nenhuma aplicada remotamente.
3. [Testes R4](../../tests/test_ddl_v1_r4_propriedade.py) — **33** cenários novos positivos/negativos. Total **209 testes SQLite**.
4. [execução 42373660712](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42373660712) passou com `npm run check`, SQLite e `wrangler d1 execute --local` das duas migrations.
5. Foram adicionados **53 triggers anti-REPLACE** (32 INSERT, 21 UPDATE) e **oito cenários adversariais** para impedir que `INSERT OR REPLACE` apague linhas quando `recursive_triggers=OFF`; os totais finais são **173 triggers e 209 testes SQLite**. A execução [execução final 42373660712](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42373660712) confirmou essas 33 provas e o D1 local no SHA de checkpoint técnico.
6. [CI anterior 42372431240](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42372431240) falhou **somente no smoke Wrangler** com `SQLITE_TOOBIG` ao executar a DDL monolítica, motivando a divisão em 0001+0002. Falha foi tratada, não omitida.

## Riscos explicitamente fora da R4

- `origem_dado='LEGADO'` **na inserção** não prova que o usuário tem autorização para importar; Worker deverá derivar origem e empresa de identidade/escopo verificados.
- O banco não pode provar bytes do R2/Drive, titularidade do Google Drive nem restauração de backup. Nenhum objeto real foi examinado.
- Proteção financeira completa W2/W5, os 58 contratos, testes de concorrência, idempotência real e CAS permanecem em aberto.
- Nova auditoria adversarial independente do SHA consolidado é obrigatória após R7; **CI verde não substitui revisor externo**.

**Veredito:** `R4_LOCAL_TESTADA_COM_RESSALVAS`; PR #16 segue draft. Próximo escopo: **R5**, sem merge ou implantação remota por inferência.
