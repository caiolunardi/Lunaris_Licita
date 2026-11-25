- **ID:** `LICITA-ROD-20261123-142`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ENCERRADA`

# R142 — FECHAMENTO FORMAL (23/11/2026)

**Estado final: `RESTORE_D1_DESCARTAVEL_LOGICALLY_VERIFIED_R142_CLOSED`.** O operador executou `git pull --ff-only` até `2d41c2b` e `py -3 .\tools\f11-r142-roundtrip-compare.test.py`: **9 testes executados, 9 PASS, 0 FAIL/ERROR**, em 0,050 s, no Windows PowerShell 5.1. A correção de `LF/CRLF` em fixture sintética está confirmada; a falha anterior não representa divergência no backup real.

**Prova combinada aceita:** 34/34 testes do executor inicial; D1 `lunaris-licita-r142-restore-20261123-2566ac5a` criado isolado, importado, consultado e reexportado; 49 tabelas, 255 triggers, 58 índices, 4 views, 10 registros em seis tabelas; comparação lógica de todas as definições e linhas/células entre SQL R141 e export do D1 temporário PASS, integridade SQLite local em ambos PASS. `PRAGMA quick_check` e `foreign_key_check` do D1 remoto PASS; `PRAGMA integrity_check` remoto foi recusado (`SQLITE_AUTH 7500`), não deve ser informado como PASS remoto. Journal privado de R142 contém `restoreCloudVerified=true` segundo a saída do executor; manifesto R141 original não foi alterado pelo script. **R142 concluída no escopo de prova de restauração; não significa HML F11 homologada ou PROD liberada.**

**Conduta:** não repetir CREATE/IMPORT/EXPORT, não apagar banco temporário, journal nem backups. PR #71 continua draft. Próximo trabalho é especificar e homologar H1/H2/H3 F11 com isolamento, observabilidade de CPU Workers Paid, 93 NEXT sintéticos, Access/Drive em ambiente de teste e revisão de promoção, sempre mediante autorização de cada alteração remota. M016–M018 HML/PROD, deploy, flags, BEGIN e migração real **NÃO AUTORIZADOS**.

---

# LICITA-ROD-20261123-142 — Plano para restaurar HML em D1 descartável separado

- **Data:** 23/11/2026
- **Estado:** `AUTORIZADO_EXECUTOR_PREPARADO_SEM_EXECUCAO_REMOTA` — gestor autorizou 1 D1 novo/import; aguardando execução do PowerShell
- **Branch:** `feat/f11d-reconciliacao-anexos-20261120`, PR #71 draft
- **Objetivo:** provar que o export SQL de R141 pode restaurar **em outro D1 Cloudflare**, sem sobrescrever/alterar `lunaris-licita-hml`, `lunaris-licita-prod`, qualquer Worker, binding, R2, Access ou Drive.

## DESPACHO DE AUTORIZAÇÃO DO GESTOR — 23/11/2026

O gestor autorizou expressamente **criar UM D1 temporário e importar o backup exclusivamente nele**. Escopo operacional AUTORIZADO somente para criar banco novo com prefixo F11 R142 restore e importar SQL R141 nesse banco. **Sem autorização** para escrita em produção/HML originais, exclusão de banco, Worker/binding/deploy, migrations M016–M018, Access, Drive ou dados reais. As proibições de criação/importação descritas abaixo são históricas e agora se aplicam a qualquer banco FORA do D1 temporário autorizado.

**Não existe ferramenta Cloudflare conectada na sessão do revisor**, portanto a execução remota é pelo Wrangler autenticado no Windows do operador. O revisor deixou scripts prontos no PR #71, mas NENHUM D1 remoto foi criado ou importado nesta atualização.

Executor: tools/f11-r142-create-import-restore.ps1, com switch -ExecuteAuthorizedRestore. Executa automaticamente 34 testes locais antes de permitir qualquer escrita remota. Usa tools/f11-r142-target-guard.mjs para reconfirmar nome+UUID de PROD e UUID diferente da HML, nome novo não existente, e que o UUID criado é exclusivo. Usa tools/f11-r142-verify.mjs para conferir estrutura, dez registros, quick_check, integrity_check e foreign_key_check, sem revelar PII ou consultas brutas.

A fonte é EXCLUSIVAMENTE o backup local R141 sob LOCALAPPDATA/LunarisLicita/HML-Backups, e nunca o SQL anexado a chat/GitHub. Exige tamanho 209011 bytes, SHA256 21af63c4065f62b7cf431a4203d588eb492e38b423b488d3910800aa1e1fe725 e manifesto correspondente. Cria journal antes de provisionar, em LOCALAPPDATA/LunarisLicita/R142/restore-state.json. Caso exista journal de tentativa anterior, aborta, nunca cria um segundo banco ou reaplica parcialmente a importação. Não apaga o banco depois. Força --update-config=false no Wrangler e verifica hashes dos arquivos de configuração.

O único DDL/DML autorizado é a importação por Wrangler D1 execute --remote --file no D1 temporário NOVO; nenhuma SQL de escrita ocorre em HML ou PROD. O relatório após import confirma apenas contagens estruturais (49 tabelas, 255 triggers, 58 índices, quatro views, dez linhas em seis tabelas) e integridade do banco; **não é comparação lógica linha-a-linha**. O journal mantém restoreCloudVerified=false e migrationApproved=false até futura prova lógica independente. Erros ou interrupções deixam o journal e o novo banco intactos, sem retry automático.

**Comando do operador após git pull --ff-only:** powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\f11-r142-create-import-restore.ps1 -ExecuteAuthorizedRestore. NÃO repetir automaticamente após falhas. Enviar somente linhas F11_R142 de saída; não enviar SQL, UUIDs nem conteúdo do journal.

Documentação Cloudflare: https://developers.cloudflare.com/d1/wrangler-commands/ e https://developers.cloudflare.com/d1/best-practices/import-export-data/.

## Evidência existente (sem inferir cloud restore)

- 23/11: operador Windows executou `f11-hml-export-local.ps1 -ConfirmHmlExport`, 6/6 testes PASS; D1 HML UUID distinto de PROD, arquivo local **209011 bytes**, SHA256 `21af63c4065f62b7cf431a4203d588eb492e38b423b488d3910800aa1e1fe725` correspondente ao manifesto. Arquivos SQL privados ficam fora do repo em `%LOCALAPPDATA%\LunarisLicita\HML-Backups`. Criado em `2026-11-23T23:24:52.1413571Z`; `restoreTested=false`, `migrationApproved=false`.
- O SQL e manifesto foram fornecidos ao revisor exclusivamente para verificação pontual; **não foram versionados e não devem ser copiados como fixtures**. O SHA e tamanho foram recalculados e conferidos.
- **Restauração de fato executada somente em SQLite `:memory:` no ambiente isolado do revisor:** `executescript` bem-sucedido com FKs habilitadas e proibição de ATTACH/DETACH; **49 tabelas, 255 triggers, 58 índices, 4 views**, **10 linhas em 6 tabelas**, igual R140; `PRAGMA quick_check=ok`, `integrity_check=ok`, `foreign_key_check` com 0 violações. **Isto NÃO demonstra importação D1 Cloudflare**, nem modifica `restoreTested` do manifesto.
- Origem dos 10 registros não é garantida como descartável; há 3 empresas, 3 vínculos, 1 usuário, 1 fornecedor, 1 operação, 1 evento de auditoria. Preservar backup original e HML sem alterações.

## Gate R142 — procedimentos PROPOSTOS, nenhum executado

1. **Aprovação operacional separada**: autorizar especificamente criação de **um** D1 descartável com nome único prefixado `lunaris-licita-r142-restore-` e importação do backup HML nele. Até lá, só pré-planejamento/documentação. A aprovação de `-ConfirmHmlExport` na R141 **não autoriza R142**.
2. **Preflight fail-closed**: revalidar `wrangler d1 list --json` e UUID PROD exato; HML UUID distinto. Nome do D1 descartável não pode existir na conta; não reutilizar recursos. Verificar que não está associado a Worker/roteamento/recursos empresariais ou dashboard de produção.
3. **Cópia privada intacta**: calcular SHA256 do SQL na máquina do operador e exigir igual ao manifesto de R141 e tamanho 209011, sem imprimir dados do SQL nem enviar a GitHub. Não usar a cópia anexada ao chat como origem operacional.
4. **Provisionamento isolado condicionado**: usar `wrangler d1 create <nome-descartavel>` evitando a alteração dos arquivos `wrangler.jsonc`/HML. Registrar somente a identidade necessária em relatório privado; se CLI alterar configuração, abortar e revisar antes de continuar. **Não ligar o banco a Worker**.
5. **Restauração apenas no novo D1** com `wrangler d1 execute <nome-descartavel> --remote --file=<arquivo-local-privado>`. **Nunca** usar `lunaris-licita-prod` ou `lunaris-licita-hml` como destino; qualquer conflito ou erro é NO-GO.
6. **Prova D1 restaurado**: consultas read-only ao D1 descartável para 49 tabelas, 255 triggers, 58 índices, 4 views, as mesmas dez linhas em seis tabelas e FK/quick check; export secundário do banco descartável para arquivo privado e comparação de **conteúdo lógico linha-a-linha e schema**, não confiar só em `COUNT(*)` ou hash bruto do segundo export (ordem de SQL pode variar). Nunca imprimir valores pessoais.
7. **Higiene/decisão**: preservar backup inicial; D1 descartável só será excluído mediante aprovação **distinta** (destrutiva), sem execução automática. Só depois de R142 completa preparar migrations M016–M018 na HML preexistente sob autorização independente.

Referência oficial: https://developers.cloudflare.com/d1/best-practices/import-export-data/ (importação D1 por `d1 execute --remote --file` e limitações), https://developers.cloudflare.com/d1/wrangler-commands/ (comandos `d1 create`, `d1 execute`). O D1 novo pode gerar uso/cobrança conforme o plano da conta.

## Limites explícitos

- **NÃO** criar D1, importar SQL para Cloudflare, executar DML/DDL, migrations, deploy, login, OAuth/Drive, ativar flags, promover PR, tocar PROD ou remover bancos nesta rodada.
- **NÃO** marcar `restoreTested=true` com base no replay SQLite local.
- CPU 60 s efetiva no Workers Paid, H1 93 NEXT sintéticos, JWT real, Google Drive, backup PROD e migração dos 486 registros/17 PDFs reais seguem sem homologação/autorização.

## Atualização operacional — 23/11/2026: restauração estrutural comprovada, lógica pendente

**D1 DESCARTÁVEL: ESTRUTURA/CONTAGENS PASS.** O operador Windows atualizou até eef715b, executou R142 uma só vez, validou 34/34 testes, SHA/tamanho R141, isolamento PROD/HML e criou o D1 temporário lunaris-licita-r142-restore-20261123-2566ac5a. Banco comprovadamente vazio antes do import. O comando de import terminou sem confirmação (journal IMPORT_ATTEMPTED). **Não repetir import, não remover journal e não excluir o D1.**

Consultas manuais posteriores **somente no D1 temporário**: 49 tabelas, 255 triggers, 58 índices, 4 views; dez registros nas seis tabelas esperadas; PRAGMA quick_check=ok; PRAGMA foreign_key_check sem linhas; changed_db=false e rows_written=0. PRAGMA integrity_check remoto foi recusado com SQLITE_AUTH 7500, compatível com PRAGMA não permitido na Cloudflare. Portanto não afirmar integrity_check remoto PASS, tampouco inferir corrupção. Documentação: https://developers.cloudflare.com/d1/sql-api/sql-statements/ e https://developers.cloudflare.com/d1/observability/debug-d1/.

**Próximo gate:** exportar *somente* o D1 temporário para o perfil Windows e comparar logicamente schema e todas as células com o backup R141 original. Preparados tools/f11-r142-roundtrip-compare.py, tools/f11-r142-roundtrip-compare.test.py, tools/f11-r142-roundtrip-verify.ps1 na PR #71 draft. Os oito testes sintéticos Python locais do comparador passaram no ambiente do revisor, mas não foram executados pelo operador Windows; export remoto do temporário ainda não ocorreu. O novo script exige switch -ConfirmTemporaryExportAndCompare, revalida SHA R141 e identidade target, exporta exclusivamente do banco isolado e faz replay/compare SQLite em memória, sem imprimir SQL ou dados privados. Export pode bloquear temporariamente o D1 temporário. Só com comparação integral PASS atualizar o journal local; conservar manifesto R141.

M016–M018 HML/PROD, merge, deploy, flags, Drive, BEGIN e migração dos 486 registros/17 PDFs permanecem NÃO autorizados.


## R142 — evidência conclusiva de roundtrip recebida; regressão de teste Windows corrigida (23/11/2026)

**RESTORE LÓGICO REMOTO PASS, TESTES SINTÉTICOS WINDOWS PENDENTES DE RETESTE.** O operador executou o script de roundtrip uma única vez sobre o D1 isolado `lunaris-licita-r142-restore-20261123-2566ac5a`. Saídas reais: `F11_R142_ROUNDTRIP_PREFLIGHT_PASS`, `F11_R142_TEMP_D1_EXPORTED_PRIVATE`, `F11_R142_ROUNDTRIP_LOGICAL_PASS`, `F11_R142_RESTORE_CLOUD_VERIFIED`, `F11_R142_NO_PROD_HML_WRITE`. O export do D1 temporário foi privado no Windows; comparador Python reexecutou os dois SQLs em SQLite em memória, confrontou definições completas do schema e cada linha/célula (ordem independente) em 49 tabelas, 255 triggers, 58 índices, 4 views, 10 linhas em seis tabelas, e obteve quick_check, integrity_check e foreign_key_check locais PASS. O journal privado local foi atualizado pelo script para `RESTORE_LOGIC_VERIFIED` / `restoreCloudVerified=true`; **manifesto R141 original permanece sem alteração**. Não houve novo CREATE nem segunda importação, e HML/PROD não receberam DDL/DML no procedimento apresentado. Não apagar o D1 temporário sem autorização expressa.

**Ressalva de testes:** o comando separado `py -3 tools/f11-r142-roundtrip-compare.test.py` retornou 4/8 PASS no Windows (três FAIL + um ERROR), todos com `R141_SOURCE_HASH_MISMATCH` em testes que dependiam da origem sintética. Diagnóstico de código: `Path.write_text` no Windows converte `\n` para `\r\n`, mas o SHA esperado era calculado de `source.encode()` (LF). Os quatro testes restantes passaram. O operador executou manualmente o passo seguinte apesar da exceção interativa; o procedimento real independente passou e fez a comparação sem a fixture sintética. Correção no Git commit `ae26562`: escrever fixtures sintéticas com `Path.write_bytes(text.encode('utf-8'))`, mais teste regressivo de integridade dos bytes (total agora 9 testes). Endurecimento no commit `3eb62d6`: wrapper PowerShell também exige suite Python PASS **antes de qualquer export remoto**. **Novo suite 9/9 ainda não confirmado no Windows.** Próximo comando é SOMENTE `py -3 .\tools\f11-r142-roundtrip-compare.test.py` depois de `git pull --ff-only`; NÃO executar novamente `roundtrip-verify.ps1` (journal já fechado) nem o import.

**Veredito:** recuperação de backup D1 remoto logicamente comprovada, com ressalva documental do reteste dos nove testes sintéticos. Esta evidência não homologa F11 HML/PROD, nem autoriza migrations M016–M018, deploy, BEGIN, flags, Google Drive/Access ou os 486 registros/17 PDFs. Próximo bloco separado: definir gates CPU Workers Paid 60s, HML de carga 93 NEXT, Access e Drive sintéticos e promoção só sob autorização própria.
