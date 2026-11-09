# Runbook A3.1 — testes Windows sem GitHub Actions

**Objetivo:** comprovar a candidata A3 de documentos em Miniflare/D1/R2 local, sem Cloudflare remoto e sem custo de GitHub Actions.

## Atualizar o PC
No PowerShell, na pasta C:\Users\olive\Lunaris_Licita, guardar qualquer edição local antes de mudar de branch. Executar:

    git fetch origin
    git switch --track origin/feat/r7-e5-a3-documentos-hml-local-20261108

Se a branch local já existir, usar git switch com o nome da branch e git pull --ff-only. A base é A2 PR #35, SHA 4a4f9d3. Não aplicar git pull origin main sobre esta branch.

## Checagem rápida sem dependências
    node --check web/src/hml/a3-candidate.mjs
    node --check web/ui/worker/a3-runtime-gate.mjs
    node --check web/ui/worker/f8-files.mjs
    node --test web/tests/r7-e5-a3-gate.test.mjs
    node --test web/tests/r7-e5-a2-gate.test.mjs
    node tools/verify-context.mjs . context.config.json

**Não declarar PASS antecipadamente:** registrar saída completa, falhas e SHA real.

## Integração Workerd/D1/R2 local
No Windows, garantir Python 3 disponível (python --version); a suíte de integração usa sqlite3 para dividir as treze migrations. Se estiver em um caminho diferente, definir LICITA_PYTHON para o executável Python 3. As chamadas de Miniflare são apenas locais e não usam Cloudflare Account ID.

    npm install --no-save --no-package-lock --no-audit --no-fund miniflare@4.20260730.0
    node --test web/integration/e5-a3-hml-miniflare.test.mjs
    node --test web/integration/e5-a2-hml-miniflare.test.mjs
    node --test web/integration/f8-miniflare.test.mjs

Conferir fixtures totalmente sintéticas, JWT inválido, empresa diferente, arquivos em R2, read-back SHA e idempotência. Se alguma falhar, registrar o defeito e corrigir antes da homologação. Testes locais bem-sucedidos não substituem 58 contratos E5 remotos nem E6.

## Segurança e custos
- NÃO executar wrangler deploy, migration --remote, R2 remoto, importar planilhas/Drive ou publicar segredos.
- wrangler.hml.jsonc tem UUID dummy e não serve para deploy real.
- O Worker de produção e a entrada HML publicada continuam inalterados; 503 para APIs financeiras produtivas.
- Usar commits [skip ci] enquanto os minutos gratuitos do GitHub Actions estiverem esgotados; não reexecutar todos os 16 workflows bloqueados.
- A3.2 (ainda aberta) envolve Drive OAuth segregado, backup independente e restore verificado, além de reconciliação de falhas parciais. Nenhum PDF LEGADO pode ser movido agora.

[Decisão](../architecture/ADR_R7_E5_A3_DOCUMENTOS_HML_V1.md) e [rodada 037](../../contexto/rodadas/LICITA-ROD-20261108-037-e5-a3-documentos-hml.md).

## Checkpoint observado em 09/11/2026

SINTAXE A3: sem erro; TESTES GATE NODE A3: **5 PASS / 0 FAIL** (captura do responsável). O verificador de contexto acusou 11 erros de formatação antes da remediação na branch; repetir `node tools/verify-context.mjs . context.config.json` após `git pull --ff-only` para comprovar zero erros. **Em seguida:** instalar Miniflare local se necessário e executar `node --test web/integration/e5-a3-hml-miniflare.test.mjs`. Essa integração ainda não foi executada. Não realizar deploy Cloudflare nem importar arquivos legados.

## Evidência A3 local: 6/6 PASS

Em 09/11/2026, o responsável obteve 6 PASS na suíte `web/integration/e5-a3-hml-miniflare.test.mjs`, usando Python 3.12/Miniflare. Treze suítes antigas foram adaptadas para respeitar a variável `LICITA_PYTHON` (sem modificar o teste); na mesma sessão PowerShell que mantém essa variável, continuar com:

    node --test web/integration/e5-a2-hml-miniflare.test.mjs
    node --test web/integration/f8-miniflare.test.mjs
    node --test web/integration/r7-miniflare.test.mjs

Os comandos são exclusivamente locais e não fazem deploy. Caso qualquer regressão falhe, interromper a progressão de A3.2 e registrar a causa.

## Incidente A2: 7 PASS / 5 FAIL antes da correção

Em 09/11/2026, o teste A2 tentou apagar um título `LEGADO` para limpar a base. O trigger de retenção R4 rejeitou, deixando e1 contaminada e provocando 503 nas consultas seguintes. Não alterar R4 nem permitir DELETE! O teste agora usa tenants descartáveis e3/e4; nenhum dado de produção foi afetado. **Reexecutar** após atualizar a branch e preservar `LICITA_PYTHON` no PowerShell:

    git pull --ff-only
    node --test web/integration/e5-a2-hml-miniflare.test.mjs

Somente após aprovação de A2, executar testes F8/R7. Até que isso seja demonstrado, não considerar regressão concluída nem liberar deploy.

## Próxima ação após A2 12/12 PASS (09/11/2026)

No Windows, após sincronização com o commit `292ffad`, a execução de `node --test web/integration/e5-a2-hml-miniflare.test.mjs` terminou com **12 testes PASS, 0 FAIL**, incluindo proteção R4/LEGADO, segregação de tenant, recorrência, F4 e F5–F7. O verificador `node tools/verify-context.mjs . context.config.json` retornou **35 rodadas, 43 arquivos, 1 erro** em `contexto/CONTINUIDADE.md` (rótulo rótulo numérico reservado reservado pelo checker). O problema é documental, não falha dos testes financeiros. Reexecução do verificador após este commit ainda está pendente. Integração A3 Workerd/D1/R2 6/6 PASS previamente; regressões F8/R7 pós-patch passaram na CI pública (507/507 suíte total). E5/E6 remoto continuam pendentes.

A CI pública da PR #12 executou as regressões F8/R7 pós-patch com sucesso. Depois do próximo `git pull --ff-only` no privado, executar somente o verificador de contexto `node tools/verify-context.mjs . context.config.json`; manter `LICITA_PYTHON` nesta sessão se repetir testes locais. Não há deploy ou escrita remota.

## F8 / R7 — regressão local e gate do stream (09/11/2026)

R7 **130/130 PASS**; F8 **13/15 PASS** com `ECONNRESET` em replay de upload e versão. Um bug Workerd/Miniflare conhecido ocorre ao responder a um POST com bytes pendentes; referência pública https://github.com/cloudflare/workers-sdk/issues/15819. A alteração candidata usa descarte em streaming (máximo 8 MiB) somente nos caminhos já autenticados e decididos, sem gravar objetos ou apagar históricos. **A prova pós-patch foi concluída na CI pública:** F8/R7 passaram no conjunto de 507 testes; isso é regressão local sintética, não homologação remota. No PowerShell Windows, com `LICITA_PYTHON` configurado:

    git pull --ff-only
    node --test web/tests/r7-e5-a3-stream-drain.test.mjs
    node --test web/integration/f8-miniflare.test.mjs
    node tools/verify-context.mjs . context.config.json

Se houver ECONNRESET, colher cenário e stack; não mascarar, ignorar nem marcar PASS. Não rodar deploy nem migrations remotas.


## Estado consolidado após o patch de drenagem — 09/11/2026

O HEAD A3 contém `web/src/r7/stream-drain.mjs` e a integração correspondente em F8. A evidência inicial era **F8 13/15** e **R7 130/130 antes do patch**. A correção foi depois validada na CI pública: 507/507 suíte completa, incluindo F8, R7 e teste unitário de drenagem.

Na branch A0, executar sequencialmente:

    node --test web/tests/r7-e5-a3-stream-drain.test.mjs
    node --test web/integration/e5-a3-hml-miniflare.test.mjs
    node --test web/integration/f8-miniflare.test.mjs
    node --test web/integration/r7-miniflare.test.mjs
    node tools/verify-context.mjs . context.config.json

Manter `LICITA_PYTHON` apontando para Python 3.12 nesta sessão PowerShell quando necessário. Todos os testes são locais e sintéticos. **Não executar deploy, migrations remotas, upload de documentos reais ou importação do Drive.** A3.1 tem regressão local pós-patch aprovada no laboratório público. Continua não homologada remotamente; A3.2 (Drive, backup independente e restore) permanece bloqueadora para resiliência externa.

