# LICITA-ROD-20261120-129 — F11C: resultado definitivo de schema PROD e decisão de não iniciar BEGIN

- **ID:** `LICITA-ROD-20261120-129`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`
- **Corte:** `2026-11-20`
- **PR:** #70 `ops/f11c-precutover-20261120` (draft, base #69)
- **Origem:** log real Windows PowerShell 5.1 fornecido pelo gestor, executado no SHA `105815dde941fe638c55e88b386d3a4b715db260`.

## Execução e resultado

O operador fez `git pull --ff-only`, atualizando a branch `74a542c..105815d`, e executou:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/f11-prod-readonly-check.ps1
```

O Wrangler 4.135.0 conectou-se explicitamente ao D1 remoto `lunaris-licita-prod` (ID `8f844480-af15-4917-9d48-1a0b40e9f7ec`), com **somente SELECT**.

**Prova conclusiva de ausência de schema F11 PROD:** `sqlite_master` relatou `tabelas_encontradas:0` para as quatro tabelas esperadas (`legado_linhas`, `legado_anexos_pendentes`, `f11_migracao_jobs`, `f11_migracao_passos`) e `estado_f11: F11_SCHEMA_MISSING`. A resposta registra `changed_db:false`, `changes:0`, `rows_written:0`.

**Empresa de destino da operadora:** `Comercial Lunardi - ME` (`42330517-cb75-4bae-954a-11fb3df99d53`) está `ativo=1` e com papel `ADMIN` para `lunaris.licitacoes@gmail.com`. Todas as **23 tabelas operacionais** consultadas têm 0 linhas para essa empresa. A ausência das quatro tabelas novas não contradiz os zeros nas tabelas existentes.

Marcadores reais:
```text
F11_PREFLIGHT_READ_ONLY_FINISHED: consultas SELECT executadas; nenhuma escrita
F11_PROD_NOT_READY_M016_M017: faltam tabelas do importador. Nao rodar BEGIN.
```

O texto corrompido por codificação na saída do Wrangler (“Ôøà...”) é cosmético e não altera a prova JSON/SQL; não demanda reexecução.

## Decisão e próximos gates

- **NO-GO para BEGIN PROD**: o Worker implantado em main não contém o conjunto F11B aprovado em PRs draft; as migrations M016/M017 não foram aplicadas; nenhuma flag autorizada. Aplicar M016/M017 agora não concluiria a migração nem resolveria `RELEASE`.
- **F11C preflight de dados já aprovado:** snapshot `rows.json` privado de 20/11 teve 486 linhas, 21 abas, 350 campos, 0 bloqueios, 17 referências documentais e 1 pagamento incompleto; 1485 SQL estimados, ~93 NEXT; a planilha original segue intacta.
- **Bloqueio financeiro antes de BEGIN:** `release` veta `summary.financial.paymentsReview>0` imutável no `f11_migracao_jobs.resumo_json`; somente um novo snapshot corrigido com prova na origem ou um mecanismo de revisão auditada D1 homologado pode oferecer caminho de desbloqueio. Não inventar valor de quitação.
- **Bloqueio documental:** 17 PDFs têm metadados Drive localizados em conexão Google distinta; não existe prova de bytes/sha256 e `documento_versoes/documento_localizacoes` verificados para uso do Worker pela conta alvo. Não classificar referências como anexos migrados.
- **Infra e transição:** falta validar CPU real de NEXT dentro do limite Free, Access JWT HTTP, backup e restauração D1, promoção consciente dos PRs empilhados, migrations aditivas com backup, flags temporárias e prévia PROD sem gravação.
- **Nenhuma ação de produção foi executada** nesta rodada; não houve merge, deploy, migration, alteração de dados, flags, e-mails ou importação.

## Próxima ação concreta sem risco

Resolver a única baixa incompleta com a operadora: **aba Boletos, linha 3 do snapshot** (`Pago` indicado, data preenchida e `ValorPago` ausente); confirmar se foi realmente pago e qual valor documentado. Após atualização legítima da planilha, exportar novo snapshot e recalcular fingerprint, pois o anterior é imutável. Em paralelo preparar a etapa técnica de cópia/verificação real dos 17 PDFs e o teste de CPU em homologação. Não repetir consultas PROD de ocupação sem mudança relevante.
