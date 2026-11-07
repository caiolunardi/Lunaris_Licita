# LICITA-ROD-20261107-019 — R6: portas de extensão Órbita/PNCP

- **Sistema:** `licita`.
- **Protocolo:** `context/v1`.
- **ID:** `LICITA-ROD-20261107-019`.
- **Corte/fuso:** 2026-11-07, America/Sao_Paulo.
- **Estado da rodada:** `PREPARADA` — concluída tecnicamente no ambiente local, com ressalvas; sem auditoria independente de remediação R1–R6.
- **Mandato:** responsável autorizou explicitamente a execução da R6 após a R5.
- **Base:** [PR #17](https://github.com/caiolunardi/Lunaris_Licita/pull/17), SHA `71103d76ca6d0196c2c75b30df58be2b3cbf5f9a`.
- **Implementação:** [PR #18](https://github.com/caiolunardi/Lunaris_Licita/pull/18), draft, branch `fix/ddl-v1r-r6-portas-extensao-20261107`, base R5.
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261107-019`.
- **D1 remoto HML/PROD, Worker publicado, R2, Google Drive, Sheets, Apps Script e `main`:** `NAO_ALTERADOS`.
- **Ready para D1 remoto:** `NO`.

## Entrega e evidências

1. [Relatório R6](../../docs/architecture/REMEDIACAO_R6_PORTAS_EXTENSAO_V1R.md): contrato de identidade externa, snapshots imutáveis, vínculos documentais tipados e separação entre o núcleo e Órbita/PNCP.
2. Migration aditiva `migrations/0004_ddl_v1r_r6.sql` após `0001`→`0002`→`0003`: **3 tabelas, 5 índices explícitos, 17 triggers novos e 1 view**. A R6 não altera `origem_dado` para ORBITA, não exige PNCP no registro manual e não introduz Supabase/Next.js.
3. Regressões `tests/test_ddl_v1_r6_extensibilidade.py`: **44 casos** positivos e negativos, inclusive isolamento empresa/fornecedor, anti-REPLACE, JSON bruto, vínculo revisado, classe documental e recorrência sem PDF.
4. Somatório local: **43 tabelas, 54 índices, 203 triggers e 4 views**; **283/283** testes SQLite, Node/contexto e smoke Wrangler D1 `--local` aprovados na [execução técnica 42377469553](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42377469553).
5. Falhas intermediárias documentadas: [primeira CI 42377354346](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42377354346) (ordem de CHECK em CREATE TABLE) e [segunda CI 42377397362](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42377397362) (herança de gatilhos de escopo da R4). Corrigidas antes do parecer técnico.
6. O checkpoint documental produz SHA e CI novos; **conferir run final do HEAD da PR #18** antes de encerrar a rodada.

## Fronteiras e continuidade

Não houve importação PNCP real, qualquer execução de Radar/Gabi/Agenda, cópia de runtime Órbita, atualização de licitação por snapshot ou acesso ao banco Cloudflare remoto. Identidade externa e normalizador são contratos para futuro Worker, não autenticação; a conferência e a decisão de vincular exigirão autorização real. Todos os contratos funcionais de R7 ainda abertos; reauditoria independente é obrigatória antes do D1 remoto.

**Próxima ação:** R7 focada em integração Worker segura (W1–W7), testes negativos, concorrência, autorização, idempotência e tratamento de falhas R2/Drive; posteriormente reauditoria independente do SHA consolidado. Migração integral real somente na última fase do app homologado.
