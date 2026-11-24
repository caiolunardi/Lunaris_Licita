- **ID:** `LICITA-ROD-20261123-143`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ENCERRADA`

## Fechamento R143 H1A — homologada no Windows em 23/11/2026

**Estado final: `H1A_LOCAL_93_NEXT_PASS`**. Operador Windows PowerShell 5.1 / Node v24.18.0 sincronizou branch até `15c09ea` e executou `node tools/f11-h1a-local-check.mjs`. Marcadores reais: `F11_H1A_STATIC_GUARD_PASS`, `F11_H1A_93NEXT_LOCAL_PASS`, 1/1 teste Node PASS, `F11_H1A_LOCAL_GATE_PASS`. O ensaio usou 21 abas, **486 registros totalmente fictícios**, **1474 statements**, **93/93 NEXT**, checkpoint final 1474, **486 linhas persistidas**, **7 anexos sintéticos ainda pendentes**, final `CONFERENCIA` com empresa **INATIVA** e **0 violações FK**. Latências wall-time LOCAL por batch: p50 **6,84 ms**, p95 **11,18 ms**, p99 **18,35 ms**. Teste integral ~106,4 s no Windows, incluindo inicialização, migrations e preparação; não usar esse total como CPU de uma requisição do Worker.

**Limites explícitos:** o resultado declarou `cloudflareCpuMs=null`, `cloudflareCpu60sVerified=false`, `productionTouched=false`, `hmlTouched=false`. **Não** é homologação remota Workers Paid/60 s, Access OAuth, Google Drive/R2 ou importação da planilha real. **A R143 foi encerrada no escopo local**; próxima etapa R144 H1B é inspeção somente leitura da implantação e dos limites efetivos do Worker; H1C exige Worker/tenant/DB exclusivamente fictícios e nova autorização.

---

# LICITA-ROD-20261123-143 — H1A: 93 NEXT fictícios com D1/Miniflare local

- **Data:** 23/11/2026
- **Estado:** `CODIGO_CANDIDATO_NAO_EXECUTADO_NO_WINDOWS`
- **PR:** #71 draft, branch `feat/f11d-reconciliacao-anexos-20261120`
- **Pré-requisito:** R142 encerrada; backup/restore Cloudflare D1 descartável e reteste Python 9/9 PASS.
- **Escopo permitido:** código e teste sintético **exclusivamente local**; sem criação/migration/deploy D1 Cloudflare, sem alterar qualquer Worker, flags, R2, Google Drive, Access, HML/PROD ou executar BEGIN real.

## Objetivo e estratégia

A H1 remota permanece **NÃO executada**, mas o próximo passo útil é verificar a estratégia de carga no runtime local antes de planejar qualquer Worker de laboratório remoto. A fonte real possuía 486 registros, plano 1486 SQL e 93 requisições NEXT previstas; nenhum desses valores é usado como SQL/fixture privado no teste. A nova fixture **fictícia** replica o volume com 21 abas e 486 registros, incluindo avisos históricos com slots distintos, sem dados pessoais nem acesso à rede.

Criado `web/integration/f11-h1-93next-local.test.mjs`:
- Usa a fixture já existente `completeBook()` e acrescenta registros de notificação *fictícios* até 486.
- Monta plano por `buildLegacyImportPlan` real e `batchStep` real; exige `Math.ceil(sqlStatements/16) === 93`, sem arredondar/ignorar batch.
- Inicializa Miniflare Workerd **local** com `cf:false`, data de compatibilidade local que o binário existente suporta, e D1 descartável apenas de teste; aplica as migrations M001–M018 **somente nesse D1 local**.
- Cria empresa sintética e BEGIN local que bloqueia o tenant; realiza **93 NEXT**, cada um em `D1.batch` com passo, SQL do plano e checkpoint CAS; confere readback do cursor a cada passo.
- Verifica contagem de 486 registros em `legado_linhas`, notificações históricas, `verifyImport`, `FINISH` para `CONFERENCIA` ainda inativa e `PRAGMA foreign_key_check` sem violações.
- Emite somente `F11_H1A_93NEXT_LOCAL_PASS` com métricas de latência **wall-time local** p50/p95/p99, explicitando `cloudflareCpuMs=null` e `cloudflareCpu60sVerified=false`. **Não medir CPU Paid a partir de Miniflare local**.

Criado `tools/f11-h1a-local-check.mjs`: preflight que verifica ausência de flags F11 em configuração PROD, config HML fictício/offline, D1 PROD esperado, M018 disponível, natureza sintética do novo teste e ausência de comandos remotos; resolve `LICITA_PYTHON` em Windows e chama **somente** `node --test` da integração local.

## Execução e veredito

**Nenhum teste do novo código foi executado no Windows ou em Cloudflare nesta rodada de preparação.** O log real só poderá aprovar a H1A depois de execução pelo responsável; não confundir com F11D 37/37 testes prévios.

```powershell
cd D:\Projetos\Lunaris_Licita
git pull --ff-only
node tools/f11-h1a-local-check.mjs
```

Critérios: `F11_H1A_STATIC_GUARD_PASS`, `F11_H1A_93NEXT_LOCAL_PASS`, `F11_H1A_LOCAL_GATE_PASS`, saída Node sem falha. Se ocorrer erro, não modificar banco/Cloudflare; enviar log para correção focalizada, **não fazer deploy nem migration remota**.

## Gates restantes

1. **H1B não autorizada:** conferir por evidência publicada a configuração efetiva de CPU do Worker. Workers Paid tem padrão 30 s e pode configurar 60 s (ou até 300 s), mas `wrangler.jsonc` PROD não registra `limits.cpu_ms`. Exigir isolamento Worker/D1/Access/Drive antes de qualquer teste externo.
2. **H1C não autorizada:** Worker real de teste com 93 NEXT e observabilidade `cpuTimeMs`, exceções 1102, D1 round trips, falhas de rede, upload PDF 8 MiB; P50/P95/P99 do Miniflare não servem como CPU Cloudflare.
3. **H2/H3 não autorizadas:** JWT Access e Drive somente com usuário/tenant de teste; depois revisão PR #67–#71, migrations M016–M018 e janela de produção aprovada à parte.
4. O D1 temporário R142, backup original R141 e dez registros HML devem ser preservados; sem exclusão, limpeza ou reaproveitamento.

Referências Cloudflare: https://developers.cloudflare.com/workers/platform/limits/ e https://developers.cloudflare.com/workers/wrangler/configuration/ .

## R143 — primeiro log Windows e correção do volume sintético (23/11/2026)

**Execução Windows recebida: NÃO APROVADA, nenhuma alteração remota.** Operador fez pull até `725c74a` e rodou `node tools/f11-h1a-local-check.mjs` em Node 24.18.0. Preflight `F11_H1A_STATIC_GUARD_PASS`; integração falhou antes do primeiro BEGIN/NEXT local, na asserção de volume `92 !== 93`. São lotes previstos **sintéticos**; isso não comprova defeito da migração dos 486 registros reais nem falha de Cloudflare.

Diagnóstico pela implementação `legacy-import-plan.mjs`: fixture inicial com 486 registros (todos geram ledger + referência, 485 geram projeção, 1 lote, 1 preferência, 1 baixa de pagamento, 1 referência de anexo com 2 SQL) gera **1462 SQL = ceil(1462/16) = 92 NEXT**. O volume de 486 linhas, sozinho, não garante os 93 NEXT da planilha real (1486 SQL). O erro do teste estava na distribuição artificial de origem, que duplicava quase exclusivamente avisos históricos.

**Correção preparada no PR #71, ainda sem log Windows de reteste:** a fixture continua com **486 registros** em 21 abas, mas simula seis referências documentais extras (edital da licitação, arquivo de empenho, pedido da compra, despacho de envio, PDF de nota fiscal, comprovante de recebimento). Cada referência cria exatamente dois SQL tipados (`legado_anexos_pendentes` e `migracao_itens`), sem gerar arquivo ou acessar Drive. Os sete anexos sintéticos totais implicam **1474 SQL = ceil(1474/16) = 93 NEXT**. O teste agora exige explicitamente `sqlStatements=1474`, `attachmentsPending=7`, 486 linhas, 93 NEXT, checkpoints e integridade; mantém `FINISH` bloqueado para `RELEASE` quando existem anexos pendentes. A asserção de carga foi movida **antes** da inicialização Miniflare/migrations locais, para falhar rapidamente se a projeção mudar. Nenhum alvo Cloudflare real é acessado; D1 temporário R142, backups privados, HML e PROD preservados.

**Próximo único comando do operador, após `git pull --ff-only`:** `node tools/f11-h1a-local-check.mjs`. Não executar nenhuma migração remota, deploy, BEGIN real ou tentativa de importar o snapshot privado. Exigir os três marcadores PASS. **R143 H1A segue PENDENTE de homologação Windows; H1B/H1C remotos ainda NÃO autorizados.**
