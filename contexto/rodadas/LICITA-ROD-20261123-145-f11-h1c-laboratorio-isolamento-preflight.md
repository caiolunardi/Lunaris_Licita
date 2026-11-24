## Fechamento — evidência Windows recebida em 23/11/2026

**R145 H1C-P0 ENCERRADA no escopo estritamente offline.** Operador executou `git pull --ff-only` até HEAD `6eabafb` e `node tools/f11-h1c-offline-check.mjs` em Windows PowerShell 5.1. Saídas reais:

- `F11_H1C_OFFLINE_PREFLIGHT_PASS: lab config disabled, D1 placeholder`
- `node --test`: **11 testes, 11 PASS, 0 FAIL, 0 SKIP**, em 95,2817 ms
- `F11_H1C_LOCAL_GATE_PASS: 11 safety checks, no Cloudflare action`
- `F11_H1C_REMOTE_STILL_NO_GO: needs isolated real lab, explicit authorization and telemetry`

Os testes negaram bindings D1 PROD/HML, rotas/preview públicas, nome/main produtivos, variáveis/segredos/R2/assets/services extras, CPU diferente de 60000 em PROD/LAB, flags F11 produtivas, Worker habilitado e JSON malformado. Nenhuma criação de D1 ou Worker foi executada, nenhuma migration/deploy/BEGIN/Drive/R2 real, sem leitura de planilhas privadas. **O parâmetro `safeToDeployNow=false` permanece intencional.**

A seguir abrir R146 de autorização/provisionamento **separado**, a começar por um único D1 novo vazio exclusivo de laboratório, com identidade e journal anticriação duplicada. Worker LAB e eventual endpoint não podem ser ativados no mesmo passo sem autorização independente e proteção de acesso testada antes da exposição. Não reutilizar o D1 temporário R142 (backup HML, contém dados privados). Os 93 NEXT reais e `cpuTimeMs` são escopo futuro R147+; **a R145 não homologa carga remota**.

---

- **ID:** `LICITA-ROD-20261123-145`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ENCERRADA`

# LICITA-ROD-20261123-145 — Workers Paid versionado e preparação H1C de laboratório isolado

- **Data:** 23/11/2026
- **Branch:** `feat/f11d-reconciliacao-anexos-20261120`, PR #71 **draft**
- **Estado:** `CPU_60000_VERSIONED_H1C_OFFLINE_CANDIDATE_NO_REMOTE_ACTION`
- **Objeto autorizado nesta rodada:** versionar a configuração CPU de 60 s, informada e salva pelo gestor no Dashboard do Worker `lunaris-licita`, corrigir testes estáticos antigos e preparar o LAB **sem tocar a Cloudflare**.

## 1. Alteração versionada: Workers Paid

O gestor confirmou migração recente da conta para **Cloudflare Workers Paid (US$ 5/mês de base)** e informou ter salvo **60.000 ms** em `Workers & Pages → lunaris-licita → Produção → Configurações → Limite de CPU`. A captura mostrava `60000`. A R144 marcou evidência de **configuração**, não de medição real de CPU.

Alteração mínima em `wrangler.jsonc` (Worker produtivo; **somente Git**, sem deploy):

```json
"limits": {"cpu_ms": 60000}
```

Todos os bindings, vars, rotas, assets, triggers e D1 PROD foram preservados. O CPU foi declarado em *configuração local versionada* e ainda **não foi reaplicado por deploy**; não inferir que esta rodada alterou a versão remota. A informação de plano pago é relato do gestor e o valor configurado é respaldado por sua captura. Corrigidos:
- `tools/f11-h1a-local-check.mjs`: não esperar mais `cpu_ms===undefined`; exigir `60000` sem inferir CPU real.
- `tools/f11-h0-paid-inventory.test.mjs`: inventário local passa a esperar 60000, mantendo `paidAccountConfirmedRemotely=false` e `configuredCpu60SecondsConfirmedRemotely=false` (são fatos distintos do repositório).
- `tools/f11-h1b-cpu-deploy-readonly.ps1`: preflight de CPU versionado de 60000 em vez do aviso antigo; não precisa reexecutar H1B somente por esta mudança.

**Importante:** um limite de 60 s é orçamento máximo de CPU por requisição HTTP, não 60 s de tempo total de migração nem garantia de throughput. Os 93 NEXT locais H1A PASS não comprovam CPU remota. Em Cloudflare Workers Paid, 300.000 ms é teto configurável e 1102 indica estouro de limite. Documentação: https://developers.cloudflare.com/workers/platform/limits/ , https://developers.cloudflare.com/workers/wrangler/configuration/ .

## 2. H1C-P0: laboratório versionado, propositalmente não implantável

Arquivos criados:
- `wrangler.f11-h1c.lab.jsonc`: Worker **novo** `lunaris-licita-f11-h1c-lab`, CPU 60 s, D1 `lunaris-licita-f11-h1c-unprovisioned` com UUID **placeholder** `00000000-0000-4000-8000-000000000000`, `workers_dev=false`, `preview_urls=false`, **sem routes**, secrets, vars, R2, assets, service bindings ou associações à PROD/HML.
- `web/src/h1c/index.mjs`: retorna apenas HTTP **503** com `f11_h1c_not_ready`, sem consulta D1, Access, Google, R2 ou rede.
- `tools/f11-h1c-isolation-guard.mjs`: gate puramente local, fail-closed, que não aceita PROD/HML D1, Worker público, configuração extra não aprovada, flags F11 de PROD, CPU diferente de 60000 ou entry que não esteja explicitamente desabilitado.
- `tools/f11-h1c-isolation-guard.test.mjs`: 11 testes sintéticos de regressão.
- `tools/f11-h1c-offline-check.mjs`: um comando local que executa os testes e mostra marcadores sem operar Wrangler ou recursos remotos.

**Verificações do revisor:** sintaxe JavaScript e função pura da guarda avaliadas contra configuração versionada; baseline `H1C_LAB_OFFLINE_SAFE`, seis mutações perigosas rejeitadas. **A suite real Node 11/11 ainda não foi executada no Windows**. Não relatar `H1C_LOCAL_GATE_PASS` até log recebido. Nenhum D1/Worker novo criado ou implantado pelo revisor.

**Comando local proposto, após pull:**

```powershell
cd D:\Projetos\Lunaris_Licita
git pull --ff-only
node tools/f11-h1c-offline-check.mjs
```

Esperados `F11_H1C_OFFLINE_PREFLIGHT_PASS`, testes 11/11 PASS, `F11_H1C_LOCAL_GATE_PASS` e `F11_H1C_REMOTE_STILL_NO_GO`. O comando não reexecuta H1A de 106s, não cria banco, não faz deploy nem utiliza o backup R141.

## 3. H1C-P1/P2/P3 — etapas futuras, dependem de autorização operacional específica

**P1 — provisionamento separado**: requer autorização de criação de um D1 **novo e vazio para dados exclusivamente fictícios**, Worker lab separado, configuração de rota/Access de teste, e deploy do código de ensaio. Inventariar UUIDs antes de escrita e impedir qualquer associação a `lunaris-licita-prod`, `lunaris-licita-hml` e `lunaris-licita-r142-restore-20261123-2566ac5a`; jamais reutilizar D1 R142 que contém dados privados HML. Para criar esse ambiente, substituir os placeholders SOMENTE com nova aprovação, scripts controlados e guardas de destino. Não usar a rota do domínio de produção.

**P2 — instrumentação e carga verdadeiras**: executar o **mesmo algoritmo F11** de BEGIN, NEXT (93 lotes de até 16 INSERT), FINISH e verificações com 486 registros sintéticos e sete referências documentais fictícias. Evitar substituir por benchmark artificial de CPU que não percorra as rotas reais. Capturar **`cpuTimeMs` por invocação** dos logs da Cloudflare, `wallTimeMs`, `outcome`, 1102/`exceededCpu`, tempo de D1 e p50/p95/p99 **por etapa**, sem logar JWT, e-mail, SQL bruto, planilha ou PDFs. Tratar erro/retry, idempotência, isolamento multiempresa e readback antes de liberar job. Logs: https://developers.cloudflare.com/workers/observability/logs/workers-logs/ , https://developers.cloudflare.com/workers/observability/metrics-and-analytics/ .

**P3 — conclusão e revisão**: exigir CPU por NEXT abaixo do limite configurado, sem 1102, estado do job e checagem de FK, preservação da empresa bloqueada até reconciliação documental; realizar teste PDF sintético isolado e somente depois planejar H2 (Access + Drive de teste) e H3 (governança/migrations e produção). Definir custos/limites e limpeza de laboratório com aprovação independente; nenhuma exclusão de banco antecipada.

**Interdições vigentes:** nenhum `wrangler deploy`, `d1 create`, `d1 execute --remote`, migration M016–M018, BEGIN/flags, alteração HML/PROD, Access, R2, Google Drive real ou publicação de arquivos privados nesta rodada. `PR #71` segue draft.

### Evidência conclusiva disponível até agora

- R142: backup HML restaurado e comparado em D1 temporário separado, teste Python 9/9 PASS; original preservado.
- R143 H1A: Miniflare local 486 registros fictícios, 1474 SQL/93 NEXT, `CONFERENCIA` e FKs=0.
- R144 H1B: 8/8 parser PASS, uma versão ativa 100%, valor CPU não exposto pela API mas **60000 ms salvo e mostrado no Dashboard pelo gestor**.
- R145: CPU versionado e H1C-P0 preparado; validação Node Windows ainda pendente; H1C remoto não iniciado.
