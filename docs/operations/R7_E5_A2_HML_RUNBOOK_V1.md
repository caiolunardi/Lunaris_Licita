# Runbook — ensaio financeiro A2 integrado em HML (SEM DEPLOY NESTA RODADA)

**Objetivo:** assim que A1 e CI estiverem prontas, provar F3–F7 financeiras no Worker HML isolado, com empresas `TESTE - ` e dados nativos fictícios, sem tocar no endereço visual `licita.lunaris.dev.br`.

## Estado externo já conhecido
O operador mostrou prints de `lunaris-licita-hml` com domínio `licita-hml.lunaris.dev.br`, política **Worker Access All traffic** e redirecionamento anônimo ao login Google. Isso confirma a exigência de login naquele acesso; **não comprova backend JWT/issuer/AUD, usuários/roles vinculados ou binding D1 HML**. A1 remota continua aberta. O Worker HML publicado não foi alterado por esta PR; rota antiga responde `hml_not_ready` (503), salvo implantação externa não observada depois.

## Antes de qualquer deploy
1. Resolver execução dos runners GitHub (16/16 jobs falharam antes de executar no primeiro SHA A2) e exigir **todos os workflows verdes no mesmo SHA**, com log do pacote Wrangler dry-run; não contornar CI, não presumir aprovação.
2. Executar prova mínima **A1 remota JWT** com Access, issuer/aud da aplicação HML, associação de duas empresas fictícias e papéis, 401/403/200, sessão revogada e rollback. Não usar `test_local_only` nem enviar JWT a chats.
3. Confirmar pelo Cloudflare que `DB` do Worker **HML** aponta ao D1 `lunaris-licita-hml`, esquema 0013 com 49 tabelas, dados reais ausentes, snapshot/rollback pronto. O manifest versionado `wrangler.hml.jsonc` é de propósito fake, não executar `wrangler deploy` com ele. A configuração de prod `wrangler.jsonc` serve **somente** SPA.
4. Configurar apenas no **candidato HML**, fora do Git: `A1_HML_ORIGIN=APP_ORIGIN=https://licita-hml.lunaris.dev.br`, `A1_HML_STAGE=a1_hml_synthetic_only`, `A1_HML_ENABLED=f1_f2_only`, `A2_HML_STAGE=a2_synthetic_financial`, `A2_HML_ENABLED=f3_f7_synthetic_only`, `A2_HML_SCOPE=isolated_hml_d1_only`, JWT Access `ACCESS_TEAM_DOMAIN` e `ACCESS_AUD` da aplicação HML. Sem flags F1–F10 `test_local_only`, GEMINI_API_KEY, credencial Drive, SMTP, R2, cron ou empresa legada.
5. Manifest de **deploy real** deve ser feito localmente em arquivo privado ignorado pelo Git, `name=lunaris-licita-hml`, `main=./web/src/hml/a2-candidate.mjs`, `DB` com UUID REAL exclusivo HML, `workers_dev:false`, `preview_urls:false`; preservar **All traffic** e rota HML. `tests/wrangler-a2-hml-dryrun.jsonc` **nunca** deve ser usado num deploy real. Exigir autorização explícita para a mudança externa e backup/rollback antes da publicação.

## Teste integrado organizado, uma única sessão humana
- Confirmar acesso permitido e NEGADO em janela anônima (Google Access), JWT inválido/sem token, empresa A vs B e CONSULTA, OPERADOR, ADMIN. Não colocar cookies nem token em prints.
- F3: cadastro avulso e recorrente (`TESTE -`), previsão mensal, valores em centavos, tentativa de replay e duplicação, baixas/estornos parciais somente fictícios.
- F4/F5: licitação fictícia, item, ganho parcial, empenhos/compras, concorrência, autorização e ausência de títulos indevidos.
- F6/F7: remessas, notas, parcelas, previsão de recebimento, crédito/estorno fictícios, retenção (documento bloqueado até A3), caixa somado **apenas uma vez**, empresa B não vê nada da A.
- `POST/PATCH` exigem `X-Lunaris-Synthetic-Only: confirmed` e `intentId: a2-test-...`, `Origin` exata. Nomes/descrições livres marcados `TESTE -`. CPF, CNPJ, e-mail, URL, arquivo, Drive, comprovante e conta real proibidos; valores de teste por campo até 10.000.000 centavos.
- Após a bateria, gerar relatório de operações, auditoria por tenant e counts D1; verificar saldos e reversões, processo de restore HML. Fazer rollback para `web/src/hml/index.mjs` e GET 503. Nunca repetir um envio real.

## O que fica fora da A2
R7 E5 completo requer 58 contratos E2E remotos incluindo A3; A2 não expõe API R7 HTTP genérica nem documentos, APIs F8/F9/F10, backups, SMTP, Gemini ou migração. A3 cuidará documentos/backup, A4 migração, E6 auditoria adversarial posterior, A6 corte com aceite humano. Manter a origem Sheets/Drive antiga sem modificações.

[decisão](../architecture/ADR_R7_E5_A2_FINANCEIRO_HML_V1.md) · [matriz](R7_E5_A2_TEST_MATRIX_V1.md) · [handoff](../../contexto/HANDOFF_E5_A2_A3_20261108.md).
