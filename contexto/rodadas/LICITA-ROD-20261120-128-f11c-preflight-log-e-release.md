# LICITA-ROD-20261120-128 — F11C: preflight PROD real, impedimento RELEASE e 17 anexos localizados

- **ID:** `LICITA-ROD-20261120-128`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`
- **Corte:** `2026-11-20`
- **PR:** #70 `ops/f11c-precutover-20261120` (draft, baseado em #69)
- **Natureza:** auditoria de logs reais, metadados Google Drive e correção somente leitura de diagnóstico. **Sem autorizar deploy, merge ou escrita de produção.**

## Evidência Windows do operador (somente leitura)

`git fetch`, checkout `ops/f11c-precutover-20261120`, extração de ZIP privado para %LOCALAPPDATA% e os dois comandos foram executados:

1. `node tools/f11-live-snapshot-check.mjs <caminho privado>/snapshot/rows.json` → **F11_PRIVATE_SNAPSHOT_PREVIEW_LOCAL_PASS**. Fonte atual 21 abas, 350 campos, 486 linhas, 0 quarentena, 0 problemas impeditivos, 17 referências, 39 boletos, 10 pagamentos completos, 1 pagamento legado a revisar, 316 notificações históricas, 1.485 comandos SQL e ~93 NEXT. `migrationExecuted=false`, `networkUsed=false`.
2. `tools/f11-prod-readonly-check.ps1` → consultas SELECT na D1 `lunaris-licita-prod` devolveram para a conta autorizada **uma empresa ativa e sem registros nas 23 tabelas de domínio/staging consultadas**. Identidade e vínculo ADMIN presentes. A primeira consulta `sqlite_master`, que buscava as 4 tabelas de M016/M017, não mostrou linhas de resultado; isto **sugere fortemente ausência dessas tabelas**, mas a versão anterior do script marcava PASS mesmo com zero tabelas e não distinguia sucesso da consulta de prontidão do schema.

## Findings bloqueantes antes de BEGIN PROD

**B1 — RELEASE financeiro é estruturalmente inalcançável com o snapshot atual.** `web/ui/worker/f11-batched-import.mjs` em `release` usa `JSON.parse(job.resumo_json).financial.paymentsReview>0` como veto absoluto; `resumo_json` é capturado no BEGIN e não muda após revisão humana. Uma linha de `Boletos` (linha 3) está marcada como paga mas carece de `ValorPago`, embora possua data de pagamento. Não atribuir valor por dedução nem escrever baixa fictícia. Alternativas corretas: comprovar e corrigir a informação na **fonte original** antes de novo snapshot/homologação, OU projetar conciliação auditada e verificável em D1, com prova de autor e destino e novo gate, sem permitir declaração de quitação arbitrária.

**B2 — anexos 17:** leitura de URLs no ZIP privado identificou **17 URLs de Google Drive distintas**, pertencentes a documentos PDF. Por consulta **somente de metadados** com o conector Google Drive acessível nesta conversa, todas as 17 responderam, totalizando **2.489.965 bytes** de tamanho declarado (cerca de 2,49 MB); elas NÃO são bytes transferidos, não há hashes de conteúdo atestados ou cópias vinculadas ao D1/R2. A conexão do ChatGPT é de outra conta Google, NÃO comprova acesso do Worker nem da conta `lunaris.licitacoes@gmail.com`. O `RELEASE` exige `documento_versoes` com SHA-256/tamanho atestados, localização `R2` ou `DRIVE` VERIFICADO e vínculo por empresa: não falsificar metadados para liberar.

**B3 — CPU Free:** `NEXT` recalcula integralmente `buildLegacyImportPlan(book)` a cada requisição (93 estimadas). Cloudflare Workers Free tem limite atual de **10 ms CPU por HTTP request**, e o teste Miniflare de 151 testes não mediu CPU real. Necessário ensaio Workerd/Cloudflare HML isolada e observabilidade, ou reprojetar o plano para operações persistidas verificáveis que não refaçam hashing/planejamento a cada lote.

**B4 — prontidão de PROD:** M016/M017 não foram confirmadas no banco remoto, o Worker F11 ainda não está em `main`, flags estão OFF e não há backup/restore de corte. A existência da conta, empresa vazia, sessão Access autenticada e pasta Google Drive vinculada **não equivale** a permissão para aplicar migrations ou BEGIN.

## Correção de observabilidade do preflight

O `tools/f11-prod-readonly-check.ps1` foi corrigido para consultar `COUNT(*)` das quatro tabelas obrigatórias e imprimir explicitamente `F11_SCHEMA_READY` ou `F11_SCHEMA_MISSING`. Continua consultando a ocupação da empresa por SELECT; ao final imprime `F11_PREFLIGHT_READ_ONLY_FINISHED`. Se faltar qualquer tabela, imprime `F11_PROD_NOT_READY_M016_M017` e retorna código 3, sem mentir `READ_ONLY_PASS` como aprovação do schema. **Script alterado mas NÃO reexecutado pelo operador após a correção.** Sem SQL de escrita, Wrangler deploy, edição de Worker ou leitura de dados privados novos.

## Próxima etapa sequencial

1. `git pull --ff-only` na branch #70 e `powershell -NoProfile -ExecutionPolicy Bypass -File tools/f11-prod-readonly-check.ps1`. Evidência esperada `F11_SCHEMA_MISSING` (a confirmar); não aplicar M016/M017 sem janela/backup.
2. Resolver o pagamento incompleto da fonte ou criar fluxo atestado de resolução, mantendo proveniência do valor.
3. Planejar cópia verificada dos 17 PDFs (metadados já identificados; transferência de bytes, SHA256, permissão da conta-alvo ainda pendentes).
4. Validar tempo CPU real (Workers Free 10ms) e JWT real HTTP na HML, em isolamento seguro, sem PII no Git.
5. Só então: backup e restauração ensaiada, promoção explicitamente autorizada PRs #67-#70, migrations M016/M017, flags temporárias, prévia PROD com fingerprint final, BEGIN/93 NEXT/FINISH e RELEASE com reconciliação dos anexos e financeiro. Folhas originais ficam ativas até corte.

**NENHUMA linha foi importada, nenhum e-mail foi enviado, nenhuma migration remota aplicada, nenhuma configuração PROD mudada.**
