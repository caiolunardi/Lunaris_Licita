# ADR R7 E5 A1 — promoção F1/F2 com execução exclusiva em homologação

**08/11/2026 | estado: IMPLEMENTADA E TESTADA LOCALMENTE; A1 REMOTA NÃO HOMOLOGADA.**

## Decisão

Não remover as proteções `test_local_only` indiscriminadamente, nem adicionar `DB` à `main`. Introduzir uma **segunda porta**, exclusiva do Worker `lunaris-licita-hml`, com:

- Host canônico **proposto** `https://licita-hml.lunaris.dev.br`. O domínio não foi criado nem verificado por esta execução; primeiro é preciso proteger todas as rotas com Cloudflare Zero Trust Access. `licita.lunaris.dev.br` nunca é uma origem admissível.
- Guard `web/ui/worker/a1-runtime-gate.mjs`, exigindo simultaneamente D1 `DB` com batch, URL exata HML/HTTPS sem porta alterna, `APP_ORIGIN` exata, `A1_HML_ORIGIN` exata e flags `A1_HML_STAGE=a1_hml_synthetic_only`, `A1_HML_ENABLED=f1_f2_only`. Proíbe qualquer flag F1/F2 `test_local_only` ou F3–F10/R7/Gemini; seus erros retornam 503.
- `web/src/hml/a1-candidate.mjs` como entrypoint **alternativo** somente F1 e F2. `web/src/hml/index.mjs` permanece **imutável 503**, assim como o `wrangler.hml.jsonc` versionado (DB UUID fictício, R2 dummy). `wrangler.jsonc` da `main` continua somente `ASSETS`.
- Acesso F1: token Cloudflare Access obrigatório no header `cf-access-jwt-assertion`, validação RS256 via chaves JWKS de issuer exato, `iss/aud/sub/iat/nbf/exp`, revogação por hash do próprio JWT no D1, usuário ativo, empresas ativas, membership por empresa e papel `ADMIN/OPERADOR/CONSULTA`. O usuário da autenticação sem vínculo retorna 403; **não há autoinscrição/admin por e-mail**.
- Acesso F2: GET/HEAD por CONSULTA/OPERADOR/ADMIN, POST/PATCH somente ADMIN ou OPERADOR; Origin obrigatória em alterações, CAS/versão, idempotência por `intentId`, journal e auditoria atômicos em D1.batch.
- Proteção **extra de HML:** F2 só permite criar/alterar registros cujo nome começa `TESTE - `, com contato, CPF/CNPJ, e-mail, telefone, endereço e observações vazios. Consulta/detalhe ocultam cadastros sem marcador; alteração de registro LEGADO sem marcador rejeitada. Revogação de sessão e membership R7 aplicam-se a todos os tenants. Não habilitar carga de dados reais nesta etapa.
- Rotas desconhecidas, /health, F3–F10, arquivos, pagamentos, Gabi e URLs alternativas continuam 503 no Worker HML candidato.

## Por que não habilitar diretamente produção

O browser visual em `licita.lunaris.dev.br` não comprova Access para terceiros, e as APIs F3–F10 permanecem bloqueadas. Ao aplicar bindings D1/R2 sem uma homologação IAM e E6, seria possível expor documentos/dinheiro sem prova de segregação. A1 é um gate técnico: **não libera dinheiro, email, migração, OAuth Drive, Gabi ou dados reais**.

## Modelo de ameaças

| Ameaça | Mitigação de código | Evidência externa pendente |
| --- | --- | --- |
| JWT inventado, expirado, issuer/aud errado | Assinatura RS256/JWKS e claims obrigatórias; 401 | Revogação e escolha da aplicação Access real |
| Usuário sem empresa/papel | R7 membership com D1; 403; sem autocadastro | Provisionamento manual de usuários sintéticos |
| Host de produção ou alternativo | Origem HML literal + flags + 503, worker separado | DNS/rota Access sem bypass, URL workers.dev e preview fechadas |
| POST cross-site | Host e Origin exatas; sem CORS público | Teste navegador autorizado/negado |
| Corrida/replay e invasão por ID | SQL parametrizado, CAS/idempotência, empresa e journal | Prova HTTP remota, concurrency/load |
| Contaminação de HML com dados reais | Marcador TESTE, campos privados obrigatoriamente vazios em F2 | Binding D1 efetivamente HML e operador sem importação real |
| Egress e outras operações | Candidate só F1/F2; outras rotas 503 | Verificar deploy ativo e rollback para HML `index.mjs` |
| Escalada via variáveis | Sem `test_local_only` em HML, validação host separada | Audit de vars/secrets do painel antes do deploy |

## Limites de aceite

**Local:** Workerd/Miniflare + D1 13 migrations e regressão de F1/F2 e root, Wrangler dry-run, contexto 0 erros. **Remoto:** não atestado até habilitar domínio HML sob Access, vincular DB **HML** comprovadamente, criar contas sintéticas via procedimento supervisionado, executar 401/403/200 e rollback 503. **Produção:** bloqueada até E5 geral, E6 independente, restore/backup e aceite humano.

[Runbook de homologação](../operations/R7_E5_A1_HML_RUNBOOK_V1.md) · [matriz de testes](../operations/R7_E5_A1_TEST_MATRIX_V1.md) · [rodada 035](../../contexto/rodadas/LICITA-ROD-20261108-035-e5-a1-identidade-hml.md).
