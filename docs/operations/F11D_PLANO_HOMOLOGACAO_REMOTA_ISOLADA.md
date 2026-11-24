## 24/11/2026 — R148 P0 PASS em PROD read-only / R149 local dry-run preparada

**Resultado efetivo de R148:** 17/17 testes Windows PASS, identificação PROD/HML distinta, zero das quatro tabelas F11 da M016/M017 no D1 PROD, 1 empresa operadora ativa e sem dados operacionais nas 23 tabelas consultadas; nenhum write Cloudflare. **Estratégia adotada:** Worker PROD já existente, sem criar Worker LAB, F11 bloqueada em código 503 durante primeira publicação. R149 cria script pré-deploy que roda gates HTTP/D1 F11D locais, `npm --prefix web/ui run check`, Wrangler `deploy --dry-run --outdir` e guarda versão de deployment para rollback em pasta LOCALAPPDATA. **Ainda não foi rodado no Windows nem publicou nada**. Antes de deploy real: **backup D1 PROD verificável** e autorização da janela de publicação, smoke F1–F9/Access. Sem M016–M018/flags/BEGIN, sem apagar D1 H1C/R142. [R149](../../contexto/rodadas/LICITA-ROD-20261124-149-f11-prod-dark-predeploy.md).

## Diretriz vigente 24/11/2026 — produção direta, sem novo Worker LAB

O gestor determinou não criar mais Worker LAB: usar **`lunaris-licita` já em PROD**, com F11 bloqueada por constante de código durante primeiro deploy para preservar F1–F9; fluxo posterior P2 migrations aditivas, PREVIEW, P3 importação real do legado, 17 PDFs e RELEASE sob conferência. O D1 H1C criado vazio na R146 fica preservado, sem uso e sem exclusão. **R147 plano de Worker LAB superado sem execução**. R148 introduziu preflight read-only: 17 testes sintéticos, D1 identidade PROD/HML, schema das quatro tabelas F11 e ocupação agregada da operadora; não imprimir IDs/e-mails. O resultado ainda **não chegou do Windows**. Não fazer deploy, migrations, ativar flags, BEGIN, cron ou exclusão até gates/backup. [R148](../../contexto/rodadas/LICITA-ROD-20261124-148-f11-producao-direta-dark-deploy.md).

## 24/11/2026 — R146 P1A D1 LAB criado vazio, R147 Worker P1B planejado

R146-P1A aprovada e executada uma vez no Windows: 25 testes sintéticos PASS, preflight identidade PROD/HML/R142, novo D1 exclusivo H1C `lunaris-licita-f11-h1c-20261124-84cbed7b`, 0 tabelas, journal privado, sem deploy/migration. Preservar D1 recém-criado e D1 R142 privado, nunca repetir create. R147 planeja preparação **offline** do Worker LAB 503, binding privado ao UUID do novo D1 e sem exposição pública; não autorizado Worker/deploy nem endpoint Access. Os 93 NEXT de carga real e `cpuTimeMs` seguem não homologados. [R146](../../contexto/rodadas/LICITA-ROD-20261123-146-f11-h1c-p1-d1-lab-isolado-plano.md) · [R147](../../contexto/rodadas/LICITA-ROD-20261124-147-f11-h1c-p1b-worker-lab-preparacao.md).

## 23/11/2026 — R145 H1C-P0 PASS / R146 P1A somente plano (aguarda autorização)

R145 P0 aprovado no Windows: 11/11 testes de isolamento PASS, nenhum Worker/D1 criado, nenhum endpoint aberto. R146 propõe como **primeira operação remota futura** apenas criar **1 D1 novo e vazio** para LAB H1C, com nome aleatório prefixado, journal local anti-duplicação, verificação de ausência prévia e isolamento PROD/HML/R142; `--update-config=false` e sem import/DDL nem deploy. Esse passo **ainda não foi autorizado**. A criação de Worker P1B (mantendo 503 e sem rota) e endpoint teste com Access P1C exigem aprovação e proteção separadas. O LAB versionado continua `workers_dev=false`, `preview_urls=false`, D1 UUID placeholder; os 93 NEXT reais e CPU logs permanecem P2. [R146](../../contexto/rodadas/LICITA-ROD-20261123-146-f11-h1c-p1-d1-lab-isolado-plano.md).

## Atualização vigente 23/11/2026 — Workers Paid e preparação H1C (R145)

Gestor confirmou upgrade recente para **Workers Paid US$5/mês base** e salvou **CPU 60000ms** no Dashboard PROD. R145 adicionou `limits.cpu_ms:60000` ao `wrangler.jsonc` versionado na branch **sem deploy**, preservando binding D1 PROD/rotas/vars. Corrigidos testes e guardas H0/H1A/H1B. R143 H1A PASS 93 NEXT em Miniflare; R144 H1B 8/8 parser, 1 versão ativa/100% e Dashboard 60000ms, sem telemetria CPU real. CPU máxima por request **não é** tempo total da migração.

R145 H1C-P0 criou configuração de LAB não implantável (`wrangler.f11-h1c.lab.jsonc` com D1 dummy, workers_dev e preview desabilitados, sem rotas, CPU 60 s), entrada sempre 503, 11 testes sintéticos e script offline. Sem novo Worker/D1 remotos, sem mudança PROD, HML, Access ou Google. **P1/P2 exigem aprovação separada de provisão, deploy e instrumentação de D1/Worker próprios, dados sintéticos e captura de `cpuTimeMs` nos logs**. Nenhum benchmark CPU produzido ainda. [R145](../../contexto/rodadas/LICITA-ROD-20261123-145-f11-h1c-laboratorio-isolamento-preflight.md).

## 23/11/2026 — H1A 93 NEXT LOCAL PASS, H1B CPU read-only candidata

R143 H1A executada no Windows: 486 registros fictícios/21 abas, 1474 SQL, 93 lotes NEXT, cursor final 1474, sete anexos fictícios pendentes, FINISH em CONFERENCIA/empresa inativa, FKs=0. P50/P95/P99 6.84/11.18/18.35 ms **wall local**, não Cloudflare CPU. R144 prepara script read-only para ler versão(ões) ativas do Worker e CPU declarada via `wrangler deployments status --json` e `wrangler versions view --json`; oito testes parser, sem execução no Windows ainda. Sem `cpu_ms` explícito na resposta, limite 60 s segue **não comprovado**; inspecionar Settings no Cloudflare Dashboard, sem alterar. H1C demanda autorização de deploy/teste remoto ISOLADO, H2/H3/PROD/HML NÃO AUTORIZADAS. [R143](../../contexto/rodadas/LICITA-ROD-20261123-143-f11-h1a-93next-miniflare-local.md) · [R144](../../contexto/rodadas/LICITA-ROD-20261123-144-f11-h1b-workers-paid-cpu-deploy-readonly.md).

## Estado atual — R142 RESTORE CLOUD VERIFICADA (23/11/2026)

**R142 encerrada no escopo de backup/restore:** criação/importação em um D1 descartável distinto de HML/PROD, reexport privativo e comparação lógica completa de schema e dez registros PASS, `quick_check`/FK remotos PASS, integridade SQLite local PASS; teste sintético corrigido do comparador **9/9 PASS no Windows**. O `integrity_check` no D1 remoto foi recusado com `SQLITE_AUTH 7500` (não declarar PASS remoto). Preservar D1 temporário e journal. Os relatos de R142 ainda não executada nos checkpoints históricos abaixo não são o estado vigente. [Registro R142](../../contexto/rodadas/LICITA-ROD-20261123-142-f11-hml-restore-d1-descartavel-plano.md).

**Próximo gate, ainda NÃO iniciado:** H1 verificar limite efetivo Workers Paid e capacidade para lote sintético de 93 NEXT, sem alterar PROD. H2 Access/Drive real somente com tenant de teste. H3 governança de PRs #67–#71 e migrações. Sem aprovação explícita para migrations M016–M018, deploy, BEGIN, flags, dados privados ou alterações remotas de bancos originais.

## 23/11/2026 — R142 criação/import de D1 descartável AUTORIZADA, sem execução

O gestor autorizou expressamente criar um **único D1 novo** de nome restrito `lunaris-licita-r142-restore-` e importar exclusivamente nele o dump SQL privado R141. Criados script one-shot `tools/f11-r142-create-import-restore.ps1 -ExecuteAuthorizedRestore`, dois validadores Node e 34 testes pré-ação. Guardas: hash+tamanho R141, conta Wrangler com PROD conhecido e HML UUID distinto, target inicialmente ausente e vazio, UUID novo único, journal privado contra duplicações, `--update-config=false` e checagem do hash de configs. Pós-import verifica somente schema/contagens (49 tabelas, 255 triggers, 58 índices, 4 views, 10 linhas em 6 tabelas), `quick_check`, `integrity_check`, `foreign_key_check`. **Ainda não executado no Windows/Cloudflare** e comparação lógica linha-a-linha seguirá pendente mesmo se passar os agregados. Não apaga D1 temporário automaticamente; exclusão, novas migrações/flags/deploy/PROD exigem aprovações diferentes. [Rodada 142](../../contexto/rodadas/LICITA-ROD-20261123-142-f11-hml-restore-d1-descartavel-plano.md).

## 23/11/2026 — R141 HML export + replay local PASS; R142 cloud restore pendente

O operador autorizou e executou o backup **somente da HML**, export SQL local privado de **209011 bytes**, hash SHA256 igual ao manifesto e ao arquivo recebido. Os dados **não foram comitados**. O revisor restaurou o SQL **apenas no SQLite local `:memory:`**: 49 tabelas, 255 triggers, 58 índices, 4 views, 10 registros distribuídos como a R140, `quick_check`/`integrity_check` OK e `foreign_key_check=0`. **Não é restore em D1 Cloudflare**; `restoreTested=false` segue no manifesto.

Antes de migrar o D1 HML existente, R142 propõe autorização separada para criar D1 descartável **não vinculado** e distinto de PROD/HML, importar SQL de backup e verificar dados/schema com reexport e comparação lógica. Comandos Cloudflare documentados: <https://developers.cloudflare.com/d1/wrangler-commands/> (`d1 create`, `d1 execute --remote --file`) e <https://developers.cloudflare.com/d1/best-practices/import-export-data/>. **Nada disso executado**. Não migrar sobre a HML já populada, nem tocar PROD/Access/Drive, antes dos gates. [R142](../../contexto/rodadas/LICITA-ROD-20261123-142-f11-hml-restore-d1-descartavel-plano.md).

## R140 confirmada e R141 backup preparado — 21/11/2026

**Contagem integral remota aprovada no Windows:** 10/10 testes, D1 HML separado, `COUNT(*)` das 49 tabelas, **6 não vazias, total 10 registros** (empresas=3, usuarios_empresas=3, usuarios=1, operacoes=1, fornecedores=1, eventos_auditoria=1). `quick_check=ok` e `foreign_key_check` sem violações; nenhum write remoto ou uso da produção. HML F11 mantém 0/4 tabelas. **Não limpar nem aplicar migrations sobre HML sem preservação verificável.**

**R141 preparada sem execução:** script `tools/f11-hml-export-local.ps1`, que exige autorização operacional `-ConfirmHmlExport` para realizar apenas `wrangler d1 export lunaris-licita-hml --remote --output=<arquivo local>` depois de conferir UUID PROD/HML separados. Arquivo SQL pode conter dados pessoais; manter fora do Git/Drive em perfil local e não colar no chat. Gravar SHA256 e manifesto local `restoreTested=false`; backup não se torna restaurável até prova em D1 isolado. A Cloudflare informa que exportações podem bloquear temporariamente requests do banco e que há limitações com tabelas virtuais: <https://developers.cloudflare.com/d1/best-practices/import-export-data/>. Nenhuma restauração, criação de banco ou migration autorizada nesta rodada. [R141](../../contexto/rodadas/LICITA-ROD-20261121-141-f11-hml-backup-local-candidato.md).

## H1 — esquema verificado em HML, amostra de ocupação planejada (21/11/2026)

**Prova real remota da rodada 138:** `F11_H1_HML_SCHEMA_READ_ONLY_PASS`, 8/8 Node, 49 tabelas e 255 gatilhos no D1 `lunaris-licita-hml`, 0 de 4 tabelas F11, `empresas` e `operacoes` presentes. Conta e banco distinto PROD revalidados. Nenhum registro de negócio consultado, nenhum backup realizado e nenhuma migration aplicada. **A HML já existe; não provisionar outra.**

**Próxima verificação sem alteração remota:** `tools/f11-h1-hml-occupancy-readonly.ps1` faz somente 6 `COUNT(*)` em entidades principais da HML após conferir nome+UUID PROD e HML distintos. Mesmo seis contagens zeradas **não provam que as demais tabelas estejam vazias**. H1 CPU Workers Paid (93 NEXT), configuração efetiva 60 s, Access/Drive, backup/restore e qualquer DML continuam separados e pendentes de autorização. [Rodada 139](../../contexto/rodadas/LICITA-ROD-20261121-139-f11-h1-hml-ocupacao-readonly.md).

## Evidência H0 e pré-check H1 (21/11/2026)

**H0 D1 concluído em leitura remota:** 7 testes de isolamento + 10 de parser PASS no Windows, `HML_EXISTS_SEPARATE` sobre 3 bancos listados; D1 PROD verificado por nome/UUID, D1 `lunaris-licita-hml` confirmado com UUID distinto. **Não criar outro D1 HML**. O config `wrangler.hml.jsonc` permanece intentionally placeholder/503; a existência do banco remoto não comprova schema, ocupação, bind funcional, Access/Google Drive, R2 ou CPU 60s.

Para começar H1 em modo de somente leitura, usar `tools/f11-h1-hml-readonly.ps1` (não executado no Windows ainda). Reconfirma a identidade separada via Wrangler D1 list e faz exclusivamente um SELECT contra `sqlite_master` na HML, retornando contagens estruturais. **Não consulta tabelas com registros de negócio, não exige criar/alterar HML e não aplica migration.** O gate de CPU real (93 NEXT), Access/Drive real e backup/restore continua aguardando avaliação independente e liberação da HML. A documentação oficial permite `wrangler d1 execute --remote --command --json`: <https://developers.cloudflare.com/d1/wrangler-commands/>. [Rodada 138](../../contexto/rodadas/LICITA-ROD-20261121-138-f11-h1-hml-schema-readonly.md).

# F11D — Plano dos gates remotos isolados (sem autorização de execução)

**Data:** 2026-11-21  
**Referência:** `LICITA-ROD-20261121-136`, HEAD comprovado `9fc69dec36c539589e7c4c061fd177a49375a9cd`.  
**Status:** PLANEJADO / SEM EXECUÇÃO CLOUDFLARE REMOTA. **Plano informado pelo gestor em 21/11/2026:** Workers Paid (US$ 5/mês), capacidade pretendida de 60 s CPU por HTTP request. Confirmar limite efetivo na configuração/observabilidade do Worker antes de atribuir 60 s ao deploy.

## Errata de infraestrutura — Workers Paid (21/11/2026)

O gestor informou que a conta opera no plano Workers Paid de US$ 5/mês, e que pretende trabalhar com **60 segundos de CPU por requisição**. Toda referência anterior neste projeto ao teto de **10 ms do Workers Free como restrição ativa do Lunaris Licita está superada**; referências em rodadas históricas devem ser lidas como hipóteses antigas, não fatos do plano atual.

Fonte oficial: <https://developers.cloudflare.com/workers/platform/limits/> (Paid padrão 30 s, configurável até 300 s). A configuração versionada `wrangler.jsonc` **não mostra `limits.cpu_ms`**: sem inspeção do dashboard/deploy não se pode afirmar que 60 s já estejam efetivamente habilitados neste Worker. A cobrança do Paid tem base US$ 5/mês, com possibilidade de excedentes conforme uso; ver <https://developers.cloudflare.com/workers/platform/pricing/>.

## O que já passou

No Windows: 8/8 Workerd HTTP + 23/23 Node F11D + 6/6 D1/M018, TypeScript/build/budget e delta de contexto com 0 novas regressões. Dados e Drive eram inteiramente sintéticos. Batch D1 reportou `changes=[1,1,1,1,1,2,1,1,1]` com 9 `success=true`; finalização só foi confirmada após readback integral.

**Não extrapolar** para integração Access OAuth/Google Drive real, CPU do Workers Paid configurado, backups remotos ou migração de produção.

## Fase H0 — inventário e autorização separada (READ ONLY)

1. Identificar plano Cloudflare, workers, routes, banco `lunaris-licita-hml` (se houver), segregação física de D1/R2/Drive da produção, Google OAuth/Access e controles de deploy. **Não supor** recursos que não tenham sido verificados pelo gestor ou pelo API/CLI em modo leitura.
2. Registrar identidades de recursos sem credenciais/segredos. Diferenciar conta Cloudflare, origem/hostname, D1, bindings, client OAuth e Drive test folder do par produtivo.
3. Elaborar backup imutável verificável e ensaio de restauração D1 num **banco descartável separado**, sem restaurar sobre o PROD; comparar `schema`, contagens, chaves e invariantes R7/F11.
4. Definir explicitamente aprovação do gestor antes de criar worker/HML, aplicar M016–M018 **somente em HML isolada** ou mudar flags.
5. Se o HML atual compartilhar D1, R2, credenciais ou pasta de Drive com PROD, **NO-GO**; criar isolamento antes de testar.

## Fase H1 — runtime Workers Paid, configuração e 93 NEXT sintéticos

1. Em worker/DB isolado, com conta e recursos fictícios, executar `BEGIN` sintético, `NEXT` em 16 statements por lote para representar a carga (~93 passos), `FINISH`, reconciliação 1 PDF sintético e `RELEASE` sintético. Nunca usar snapshot privado no HML.
2. Capturar **`cpuTimeMs` de invocações Cloudflare**, erros/outcomes, taxa de 1102/`exceededCpu`, D1 round trips e distribuição p50/p95/p99, identificando cada etapa sem armazenar conteúdo privado.
3. Cobrir leituras SHA/PDF: pequeno, limite 8 MiB, digest errado, stream excedido, falhas de timeout e contagem D1. O tempo `duration_ms` ou wall time do Miniflare local **não** é medição de CPU de produção.
4. **Gate Paid (corrigido pelo gestor):** a conta usa **Workers Paid, US$ 5/mês**, não Workers Free. A documentação Cloudflare informa **30 s CPU padrão** por requisição HTTP no Paid e configuração de até **300 s** via `limits.cpu_ms`; **60 s (`60000` ms) são permitidos**. Antes do teste, confirmar no dashboard/deploy **qual limite de CPU foi aplicado ao Worker**. O `wrangler.jsonc` versionado atualmente **não contém `limits.cpu_ms`**, portanto o repositório não comprova 60 s configurados (o padrão documentado é 30 s, salvo ajuste efetivo em dashboard/deploy). Propor `limits.cpu_ms: 60000` e obter autorização de mudança antes de alterar o Worker remoto; **não modificar config PROD agora**. Testar CPU e falhas 1102/`exceededCpu` com carga sintética, sem precisar fragmentar cada operação por causa dos 10 ms do Free. O teto Paid não torna ilimitado tempo de espera, subrequests, D1, memória ou custos mensais.
5. Guardar resultados tabulados por etapa/operação, dataset sintético, versão do Worker e identificação da conta/plano sem dados privados.

Fontes oficiais: <https://developers.cloudflare.com/workers/platform/limits/>; <https://developers.cloudflare.com/workers/observability/logs/workers-logs/>; <https://developers.cloudflare.com/changelog/post/2025-04-09-workers-timing/>.

## Fase H2 — Access, Drive e browser reais SOMENTE com conta fictícia

1. Validar Access real (JWT por issuer/audience/assinatura/expiração), administrador autorizado e negativa por tenant/papel; sem pinning em produção.
2. OAuth Google Drive `drive.file` da conta de **teste**, pasta de teste e arquivo PDF sintético, confirmar upload+leitura de bytes/SHA, vínculo tipado D1, localização `DRIVE`, replay e recuperação sem reenvio depois de condição artificial de falha. Não reutilizar `lunaris.licitacoes@gmail.com` ou arquivos históricos no laboratório.
3. Teste manual de navegador com `x-doc-size`, comportamento de `Content-Length`, `Origin`, erros 400/401/403/409/413, limite 8 MiB e interface de progresso/recuperação.
4. Exigir inspeção separada dos logs: tokens, PII, PDFs e credenciais jamais aparecem na saída.

## Fase H3 — backup/restore + promoção governada

1. Realizar backup de produção **antes** de qualquer migration produtiva e ensaio de restauração em D1 isolado. Evidenciar sucesso com hashes e contagens, e plano operacional de rollback/rollforward. Nenhum overwrite do banco PROD.
2. Rever pré-requisitos de PRs anteriores `#67`–`#70`, ordem de promoção, migrations M016–M018 e travas de release. PR `#71` permanece draft enquanto os gates remotos estiverem abertos.
3. Somente com gates H0–H3 documentados, snapshot F11C revalidado, 17 PDFs identificados e conta de destino confirmada, solicitar **autorização separada** para janela de corte e os passos PROD. NÃO ativar `BEGIN`, aplicar SQL remoto, flags, deploy ou importar dados neste plano.

## Critérios de saída

- `H0`: isolamento, inventário read-only e aprovação formal.
- `H1`: confirmar Workers Paid, limite HTTP efetivo (alvo 60 s se configurado), 93 NEXT sintéticos, CPU observada abaixo do limite aplicado, 0 falhas não tratadas e log observável.
- `H2`: JWT Access real, OAuth Drive real com **conta de teste**, PDF testado no navegador e recuperação sem duplicidade.
- `H3`: backup e restore comprovados, plano rollback/rollforward, checklist de PR/migrations e autorização separada para PROD.

**Nenhuma fase remota foi executada no ato de criar este documento.**
