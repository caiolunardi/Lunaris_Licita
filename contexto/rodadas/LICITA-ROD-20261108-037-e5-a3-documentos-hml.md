# LICITA-ROD-20261108-037 — A3.1 F8 candidata HML

- **Sistema:** licita
- **Protocolo:** context/v1
- **ID:** LICITA-ROD-20261108-037
- **Estado da rodada:** EM_EXECUCAO — arquivos de código e testes escritos; execução e aceite pendentes.
- **Corte:** 08/11/2026, America/Sao_Paulo.
- **Base:** A2 4a4f9d3, PR #35; A1 PR #34. Main visual 406c679 intacta.
- **Âncora:** Licita-Round: LICITA-ROD-20261108-037.

## Entrega
Candidato A3 F8 com D1/R2 HML sintético, JWT Access/sessão/tenant/ACL, controles de nome e intenção fictícios, bytes/versionamento SHA existentes em F8 e recusa de archive-copy. A2 recebe env sem R2. Entrada HML original, Wrangler produção/HML, deploys, migrações remotas, dados Sheets/Drive/legado e arquivos reais NÃO mudaram.

## Limites e provas
Testes Node e Miniflare/D1/R2 criados; nenhuma execução do CI ou teste na máquina do usuário foi observada neste incremento. A2 tinha gate Node 4/4 aprovado por captura humana, mas sua bateria Workerd completa segue pendente. A3.2 Drive OAuth + backup independente + restauração não implementada. E5 58/58 e E6 seguem abertas.

## Retomada
[ADR A3.1](../../docs/architecture/ADR_R7_E5_A3_DOCUMENTOS_HML_V1.md) · [Runbook Windows](../../docs/operations/R7_E5_A3_HML_RUNBOOK_V1.md) · [Handoff A2→A3](../HANDOFF_E5_A2_A3_20261108.md) · [Handoff A3.1→A3.2](../HANDOFF_E5_A3_PARCIAL_20261108.md).

**Veredito:** A3_1_CODIGO=PREPARADO; A3_1_TESTES=NOT_RUN; A3_REMOTE=OPEN; A3_2_DRIVE_BACKUP=OPEN; A4_MIGRADOR=OPEN; E5/E6=OPEN; MAIN_PROD=INTACTA.
