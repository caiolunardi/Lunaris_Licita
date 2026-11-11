# Runbook operacional — A1 IAM e cadastros no HML, SEM usar produção

**Status atual:** código A1 pronto apenas no candidato da [PR #34](https://github.com/caiolunardi/Lunaris_Licita/pull/34); **nenhum deploy HML foi realizado nem autorizado por esta execução**. O endereço `licita-hml.lunaris.dev.br` é proposta contratual, não um hostname já existente. A `main` segue visual e o HML ativo continua `hml_not_ready`/503.

## Pré-requisitos obrigatórios antes de qualquer alteração externa

1. Conferir **15/15 workflows** verdes do SHA final da A1 (F0–F10 + root + E5 static + A1), relatório de segurança e [candidato em código](../../web/src/hml/a1-candidate.mjs). Garantir git branch correta; nunca rodar `npx wrangler deploy` na raiz esperando publicar HML: a raiz aponta para o Worker de **produção visual**.
2. No Cloudflare **Workers & Pages → lunaris-licita-hml**, verificar Worker separado, bindings `DB` para banco `lunaris-licita-hml`, HML D1 schema 0013/49 tabelas (já observado anteriormente) e R2 privado. **Não reaplicar migrations**. Verificar DB ainda vazio de dados comerciais; não usar dados da planilha antiga.
3. No Cloudflare **Zero Trust → Access → Applications**, antes de qualquer novo endpoint, proteger **All traffic** para o hostname HML `licita-hml.lunaris.dev.br`, com política explícita allow-list e teste real de acesso NEGADO. Verificar alternativos `workers.dev` e preview desligados ou também protegidos; proteger inclusive /api e arquivos estáticos. Não confiar apenas em botão de login visual ou em um header `x-user-email`.
4. Só após Access e DNS seguros, conferir `ACCESS_TEAM_DOMAIN` e **audience da aplicação Access HML**. `ACCESS_AUD` não é intercambiável com a aplicação da produção. `APP_ORIGIN` e `A1_HML_ORIGIN` precisam ser **exatamente** `https://licita-hml.lunaris.dev.br`.
5. No **Worker HML exclusivamente**, configurar como variáveis de execução os gates `A1_HML_STAGE=a1_hml_synthetic_only`, `A1_HML_ENABLED=f1_f2_only` e o endereço exato de origem. Não definir nenhuma flag F1–F10 `test_local_only`; não definir `GEMINI_API_KEY`, SMTP, cron, Drive OAuth ou variável de R7 financeiro. Não versionar IDs, JWT, secrets, lista de e-mails ou dados em Git.

## Como preparar a publicação supervisionada

- O arquivo `wrangler.hml.jsonc` no repositório é **deliberadamente impossível de publicar** (D1 UUID e bucket fictícios), e **deve permanecer assim**. `tests/wrangler-a1-hml-dryrun.jsonc` usa **outro nome de Worker e D1 fake**, exclusivamente em `--dry-run`; NUNCA usar sem `--dry-run`.
- Construir um manifesto **local não versionado**, com `name=lunaris-licita-hml`, `main=./web/src/hml/a1-candidate.mjs`, ID real **do D1 HML somente**, `workers_dev:false`, `preview_urls:false`, sem `assets` públicos, origem/Access audience do HML; a configuração da rota/domínio existente deve ser revisada antes do deploy. Não reutilizar `wrangler.jsonc` principal. O arquivo privado deve ficar sob `.wrangler/`, que já é ignorada pelo Git.
- Antes de executar qualquer publicação real, pedir confirmação explícita do responsável de que a política Access, domínio, bindings e rollback 503 estão validados. Não copiar JWT/chaves em mensagens nem em screenshot.
- Após uma implantação **autorizada do candidato A1** no Worker HML, verificar: requisição sem token gera Access login/401; token autenticado sem vínculo 403; após cadastro manual de usuários sintéticos e membership HML, GET /me, /companies e /context resultam 200 nos escopos certos. A seção seguinte detalha o roteiro.
- Se qualquer gate falhar: **reverter imediatamente** a versão HML para o entrypoint `web/src/hml/index.mjs` de 503; confirmar GET /api/v1/me e /api/v1/companies/e1/orgaos = 503, sem alterar Worker de produção ou bindings D1/R2.

## Provisionamento sintético com supervisão e sem segredos

A API A1 **não cria o primeiro usuário automaticamente**. Após login Google via Access, o sujeito `sub` e emissor `iss` de JWT precisam ser conhecidos de forma segura pelo operador (não colar JWT nem seu payload em chat/Git). Conferir o token localmente contra JWKS antes de mapear a identidade. No console D1 HML com backup/snapshot inicial e aprovação de mudança, criar exclusivamente dois registros de empresas **fictícias**, usuários com `access_issuer/access_subject` exatos, e vínculos `usuarios_empresas` com papéis `ADMIN`, `OPERADOR`, `CONSULTA`. Usar nomes fictícios e e-mails do domínio `invalid.test`, IDs novos não colidentes; **nunca usar contas reais da planilha antiga**. Essas inclusões de bootstrap precisam ser registradas na trilha operacional supervisionada; não executar script genérico que se auto-conceda ADMIN por e-mail.
- Sem vínculo: 403; usuário revogado ou inativo: 401/403; empresa inacessível: 403. Troca de empresa não concede papel novo.
- `POST /api/v1/companies/:id/orgaos` com `{"intentId":"...","nome":"TESTE - Órgão" }` (sem contatos nem CNPJ) deve gerar 201, gravar journal/auditoria na empresa; replay idêntico 200 e hash divergente 409. `PATCH` requer `expectedVersion`; duas atualizações simultâneas mesma versão devem produzir 200 e 409, sem perda de auditoria.
- Usuário CONSULTA consegue listar (200) e não criar (403); outra empresa deve devolver 403; URL do domínio produtivo não aceita gates A1 e segue 503 para F1/F2; resto das rotas HML retorna 503.
- `POST /api/v1/session/logout` com Origin correta, `companyId` válido e `intentId` revoga **o token atual** na tabela R7. A mesma sessão volta com 401 até expirar. Isso não garante logout global da sessão Google/Cloudflare Access; validar política do IdP separadamente.
- Enviar somente **contagens, códigos HTTP e IDs de execução da Cloudflare** (não conteúdo pessoal ou tokens) ao relatório de prova.

## Critério de encerramento remoto A1

`A1_LOCAL=PASS` é diferente de `A1_REMOTE=PASS`. O gate remoto só pode ser assinado após confirmação de Access All traffic, HTTP 200/401/403/405/409/503 em ambiente HML real, duas empresas e três papéis, revogação, logs sem PII, rollback 503 e restore do snapshot inicial. E5 funcional R7 completo e E6 independente continuam ABERTAS mesmo depois de A1 remota.

[ADR](../architecture/ADR_R7_E5_A1_RUNTIME_HML_V1.md) · [matriz de provas](R7_E5_A1_TEST_MATRIX_V1.md) · [continuidade](../../contexto/HANDOFF_E5_A1_A2_20261108.md).
