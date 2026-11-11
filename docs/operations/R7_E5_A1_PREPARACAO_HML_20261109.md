# A1 — preparação de homologação remota de identidade F1/F2 (HML isolado)

**Data:** 09/11/2026. **Situação:** PREPARADA DOCUMENTALMENTE, **NÃO IMPLANTADA**. **Dependência:** A0 aceita no escopo, PR privada #37 em draft e ainda sem merge. **Branch desta preparação:** `prep/a1-hml-20261109`, [PR privada #38](https://github.com/caiolunardi/Lunaris_Licita/pull/38), separada e empilhada sobre `a0-consolidacao-20261109`.

## Atualização do gate de recuperação local — PASS (09/11/2026)

- Export remoto do D1 HML efetuado via Wrangler 4.135.0, arquivo local ignorado `.wrangler/a1-prebootstrap.sql`, 206233 bytes, SHA256 `74E8A2A74490EA1541B2D93CCCD8E10CBA8B5355036595407FB19FC0E3182B4C`.
- Ensaio de restauração offline aprovado via Node `--experimental-sqlite` e `DatabaseSync(':memory:')`: `SHA256_OK: true`, 49 tabelas, `quick_check=ok`, zero violações FK, `BACKUP_LOCAL_VALIDADO`. O teste não enviou SQL ao Cloudflare.
- **Não confundir** restauração SQLite em memória com uma operação de restore D1 remoto (não realizada). A segunda cópia protegida fora da máquina permanece pendente. Nenhum bootstrap de identidades deve começar antes da cópia independente.
- O próximo pré-deploy deve proteger as seis variáveis cadastradas no dashboard e os bindings HML; a configuração versionada `wrangler.hml.jsonc` continua apenas dummy/fail-closed. `ACCESS_AUD` precisa corresponder ao JWT aplicado ao hostname efetivo; confirmar com prova funcional fail-closed, sem publicar token.

## Retomada atualizada — não repetir G1/G2 (09/11/2026)

A rodada 020 já registra testes reais de Access HML (Policy tester Allow/Block, navegação permitida e negada em `workers.dev`, redirecionamento Google anônimo e Worker Access All traffic pós-bindings), além de domínio HML exigindo login. Também documenta D1 HML com migrations 0001–0013, 49 tabelas, FK/quick_check OK, canário read-only sem dados comerciais e rollback 503; e R2 privado com put/get/SHA/delete sintético, cleanup e rollback 503. O responsável confirmou que estes acessos já foram testados. **G1/G2 básicos podem ser reaproveitados, sem nova execução**; snapshot/restore específico continua obrigatório antes de qualquer nova escrita de bootstrap.

**Próximo trabalho real: G3/G4** — no Worker exclusivamente HML preparar `ACCESS_TEAM_DOMAIN` (issuer https do Access, sem sufixo JWKS), `ACCESS_AUD` (AUD exato da aplicação Access que emite o JWT para o HML), `APP_ORIGIN` e `A1_HML_ORIGIN` (`https://licita-hml.lunaris.dev.br`), `A1_HML_STAGE=a1_hml_synthetic_only` e `A1_HML_ENABLED=f1_f2_only`. A aplicação Access do hostname e o Worker-level Access podem ter AUDs distintos: determinar em ambiente privado qual AUD assina as requisições reais e não copiar AUD da produção por suposição. **Não preencher IDs/token/segredos no repositório**. Nenhuma alteração Cloudflare foi feita por este registro. A1 remota segue não homologada.

## Objetivo e limite

Preparar uma execução supervisionada e reversível do candidato `web/src/hml/a1-candidate.mjs` no Worker HML, com identidade Cloudflare Access/JWT RS256, empresas/roles e órgãos/fornecedores fictícios, sem habilitar F3–F10, movimentação financeira, Gabi, importação, e-mail ou serviços produtivos. A1 não é a aprovação de E5/E6. O único código remoto atual inferível do repositório é o entrypoint 503 `web/src/hml/index.mjs`; **o estado de infraestrutura Cloudflare depende de inspeção externa**.

## Fonte e evidências de entrada

- Código candidato F1/F2: PRs privadas #34 e #37; `web/src/hml/a1-candidate.mjs` e `web/ui/worker/a1-runtime-gate.mjs`.
- CI sintética executada no laboratório público PR #12, SHA `08c675b7fd1396e7517f472ee03b3b9d1df6a690`, runs `42694285035` (push) e `42694295239` (PR), SUCCESS: suíte 507/507, zero falhas e skips. Não é prova de Cloudflare HML real.
- Contexto A0: operador executou verificador na branch privada A0 atualizada: 1 aplicação, 36 rodadas, 44 arquivos, 0 erros; rodada 038 encerrada no escopo. **Esse número refere-se ao snapshot pré-registro A0**, não a esta branch.
- Runbook já existente: [R7_E5_A1_HML_RUNBOOK_V1](R7_E5_A1_HML_RUNBOOK_V1.md), [matriz A1](R7_E5_A1_TEST_MATRIX_V1.md) e [ADR A1](../architecture/ADR_R7_E5_A1_RUNTIME_HML_V1.md).

## Sequência de preparação e GO/NO-GO

| Gate | Evidência que deve ser obtida | Se ausente |
| --- | --- | --- |
| G0 — integridade Git | SHA preciso do candidato privado e CI pública no mesmo conteúdo funcional sanitizado; PR A0 e PR A1 não integradas à `main`; teste de contexto na branch atual | NO-GO; não promover |
| G1 — Access antes do DNS/endpoint | Zero Trust Access `All traffic` para hostname HML efetivo, allow-list explícita, conta autorizada e outra negada; identificar qualquer rota `workers.dev`/preview/custom domain alternativa e provar bloqueio | NO-GO; nenhuma publicação |
| G2 — Worker e D1 isolados | Worker `lunaris-licita-hml` separado; binding `DB` apontando **somente** para `lunaris-licita-hml`, schema HML compatível (0013/49 tabelas a reconfirmar), sem dados legados ou comerciais reais; snapshot inicial/restauração definidos | NO-GO; nenhuma gravação |
| G3 — identidade | Team domain e Audience **da aplicação Access HML**, origem HTTPS HML exata; JWT RS256/JWKS real; nenhuma chave de teste, cabeçalho de e-mail confiado ou admissão por e-mail | NO-GO |
| G4 — variáveis/egress | `A1_HML_STAGE=a1_hml_synthetic_only`, `A1_HML_ENABLED=f1_f2_only`, `APP_ORIGIN`/`A1_HML_ORIGIN` exatas; sem flags `test_local_only` em HML, Gemini, SMTP, Drive OAuth, cron ou demais fases | NO-GO |
| G5 — artefato e rollback | Manifesto HML privado, **não versionado**, sob `.wrangler/`, validado por revisão; entrypoint A1 real (nunca `a1-test-entry.mjs`); reversão pré-validada para `web/src/hml/index.mjs` que devolve 503 | NO-GO |
| G6 — autorização de mudança | Aprovação **separada e específica** do responsável para publicar o candidato **apenas no HML** e, se necessário, registrar identidades fictícias no D1 HML | NO-GO; permanecer somente em preparação |

**O hostname `https://licita-hml.lunaris.dev.br` é uma proposta do contrato A1**, não um fato verificado. Caso DNS/Access real não corresponda, parar e revisar contrato/código em nova rodada — não contornar a proteção relaxando validações de origem.

## Preparação offline já possível

1. Revisar diffs A0/A1, imports e separação entre `a1-candidate.mjs` e `a1-test-entry.mjs`. O segundo injeta JWKS fictício e jamais deve ir ao HML real.
2. Revalidar no laboratório público o SHA do pacote funcional, especialmente regressões F1/F2, A1 Workerd/D1, bypass de host, CSRF, JWT forjado, tenant/CAS/replay e 503 para F3–F10.
3. Preparar inventário dos recursos Cloudflare **sem registrar IDs, valores de secrets, JWT, e-mails reais ou screenshots de configurações sensíveis**: apenas “verificado/pendente”, timestamp e identificador da evidência.
4. Preparar plano de mudança específico: responsável, janela, checklist, snapshot inicial do D1, ponto de retorno, testes autorizados e critério de abortar. **Nenhum comando de deploy remoto faz parte desta preparação.**
5. Não executar GitHub Actions no privado enquanto persistir o bloqueio de cota; usar laboratório público sanitizado. Não copiar contexto privado para o público.

## Execução futura, somente após G0–G6 aprovados

1. Confirmação da cobertura Access real para **todas** as rotas HML, inclusive alternativas; registrar prova permitida/negada sem dados pessoais.
2. Publicação controlada **somente** do Worker HML por manifesto local seguro; jamais usar `npx wrangler deploy` na raiz, `wrangler.hml.jsonc` placeholder ou manifests de `tests/` sem `--dry-run`.
3. Provisionamento manual auditado de **duas empresas inteiramente sintéticas** (nomes `TESTE - ...`), usuários/vínculos HML com papéis ADMIN/OPERADOR/CONSULTA e nenhum dado da planilha antiga; sem autoconcessão de ADMIN por e-mail.
4. Testes HTTP reais: identidade válida, expirada/inválida, sem vínculo, sessão revogada, empresa/papel cruzados, GET e POST/PATCH de F2 fictício, Origin errada, intent replay/collision (201/200/409), CAS concorrente (200/409); F3–F10 e rotas indevidas devem manter 503. Na borda, Access pode negar com redirecionamento/login em vez de 401: provar **negação efetiva**, sem exigir 401 da aplicação quando a requisição nem chega ao Worker.
5. Verificar journals/ACL sem vazamento de PII; confirmar que produção visual permaneceu sem bindings de dados e sem APIs financeiras.
6. Testar rollback para o entrypoint 503 com checagens de `/api/v1/me` e cadastros, sem alterar D1/R2 produtivo; registrar resultado e restauração do snapshot HML caso necessária.

## Matriz de saída / não confundir evidências

- `A1_PREP_OFFLINE=PREPARADA`: **sim**, este documento e rodadas.
- `A1_LOCAL_SYNTHETIC=PASS`: evidência da CI pública da PR #12, sujeita à rastreabilidade de SHA/conteúdo quando promovida.
- `A1_HML_ACCESS=NAO_VERIFICADO`; `A1_HML_D1_BINDING=NAO_VERIFICADO`; `A1_HML_DEPLOY=NAO_EXECUTADO`; `A1_REMOTE=BLOCKED`; `E5_REMOTE=PENDENTE`; `E6_INDEPENDENTE=PENDENTE`.
- `A1_REMOTE=PASS` só com G0–G6, matriz real de casos positivos/negativos, rollback 503 e logs/provas rastreáveis. Sem “PASS” antecipado por CI local ou por confirmação verbal de configuração.
- `MAIN_MERGE=NAO_AUTORIZADO`; `PRODUCAO=VISUAL_ONLY`; `MIGRACAO_LEGADO=PROIBIDA_NESTA_ETAPA`.

## Entrega ao próximo executor

Registrar no privado a prova de cada gate (status, URL interna da execução quando aplicável, SHA, autor e data), atualizar matriz/runbook e abrir rodada de homologação remota **somente após autorização**. Auditoria E6 continua independente ao final da implementação funcional. 