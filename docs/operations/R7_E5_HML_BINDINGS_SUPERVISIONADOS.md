# R7 E5 — Bindings D1/R2 da homologação: procedimento supervisionado

**Checkpoint de entrada (captura do operador):** Worker isolado `lunaris-licita-hml` responde corpo `{"error":"hml_not_ready"}` na URL `workers.dev` após substituição manual do Hello World pelo entrypoint fail-closed [`web/src/hml/index.mjs`](../../web/src/hml/index.mjs). O status **HTTP 503 é esperado pelo código, mas ainda precisa de comprovação por Network/HTTP**; o screenshot mostra somente o corpo. Cloudflare Access `All traffic` foi confirmado em tela, Google foi selecionado no Worker, e usuário não permitido foi bloqueado em teste anterior. **Não afirmar E5 encerrada**.

## Condições antes de iniciar

1. Conferir no dashboard `Workers & Pages > lunaris-licita-hml`: o nome deve ser exato; confirmar em `Access` a proteção **All traffic / Administradores HML**, em `Overview` que código publicado é 503, e em `Domains` que não há custom domain.
2. Em uma sessão **já autenticada e autorizada**, conferir via **DevTools > Network > Reload > Request > Status Code**: esperado `503` com JSON `{"error":"hml_not_ready"}`. Não testar sem sessão pela primeira vez para avaliar 503, pois Access redireciona ao Google. Evitar publicar URLs com parâmetros de login ou valores de token em capturas.
3. Nenhum comando `wrangler deploy`, `wrangler d1 execute --remote`, `--apply` nem reinicialização do D1. As **13 migrations já foram aplicadas e autovalidadas no D1 HML**.
4. O arquivo versionado `wrangler.hml.jsonc` possui UUID D1 **fictício** e bucket R2 **fictício** para impedir deploy acidental; **não copiar esse arquivo para produção**, nem substituir placeholders no repositório durante a operação manual.
5. Anotar antes e depois o inventário de bindings, o deployment ID, a política Access e o comportamento 503. Se algum passo alterar ou apagar a política de acesso, **parar**.

## Gate D1 — apenas binding (não consultas)

- Abra `Workers & Pages > lunaris-licita-hml > Bindings / Settings > Bindings > Add binding` conforme a versão do dashboard.
- Tipo: `D1 database`; **Variable name `DB`**; selecionar **somente `lunaris-licita-hml`**. Não selecionar outro banco de nome parecido ou produção.
- Revisar o alvo exibido e eventual prompt de publicação da alteração. Não adicionar código nem executar migrations.
- Após salvar, conferir: `DB -> lunaris-licita-hml`, nenhuma alteração no Worker `lunaris-licita`, Access `All traffic` ainda ativo, JSON `hml_not_ready` e status HTTP 503 permanecem. **O código 503 não lê `env.DB`**.
- Evidência desejada: captura da seção Bindings com tipo, nome e destino (ocultar identificadores sensíveis), e da resposta 503.
- Não avançar a R2 se D1 não estiver correto. Não inserir dados sintéticos ainda.

## Gate R2 — apenas binding (não uploads)

- No mesmo Worker HML, `Add binding > R2 bucket`; **Variable name `R2`**, bucket **`lunaris-licita-hml-anexos`**. Não habilitar Custom Domains ou Public Development URL do bucket.
- Confirmar o binding no Worker HML, preservando `DB` e Access `All traffic`; certificar-se de que o Worker de produção não recebeu bindings.
- Validar novamente `hml_not_ready` (HTTP 503). **O código 503 não lê `env.R2`**; nenhum anexo ou objeto deve ser criado aqui.
- A ligação do R2 concede capacidade potencial de ler e gravar objetos quando um código futuro a utilizar. Por isso, a publicação da API R7 requer fase separada com JWT/IAM/tenant, provas negativas e testes com arquivos sintéticos, **não é consequência automática deste binding**.

## Gating após os dois bindings

**Aprovar apenas bindings isolados**, não a API funcional, quando: `DB -> lunaris-licita-hml`, `R2 -> lunaris-licita-hml-anexos`, Worker-level Access All traffic, runtime 503 e ausência de bindings em produção estiverem documentados. E5 real permanece pendente de autorização funcional, Drive OAuth separado, backup externo independente, recuperação/restore e testes E2E/negativos. E6 auditoria independente ainda não começou.

Referências oficiais: https://developers.cloudflare.com/d1/best-practices/remote-development/ ; https://developers.cloudflare.com/r2/api/workers/workers-api-reference/ ; https://developers.cloudflare.com/workers/configuration/cloudflare-access/ .

## R7 E5 — binding D1 real conectado somente ao Worker HML (08/11/2026, São Paulo)

**Evidência visual recebida:** tela Cloudflare do Worker **`lunaris-licita-hml`**, seção **Bindings > Production**, com linha `Type: D1 database`, `Name: DB`, `Value: lunaris-licita-hml`. O painel sugeriu fragmento `d1_databases` com identificador do banco HML, mas **não é necessário nem adequado copiar essa sugestão ao `wrangler.jsonc` principal** (produção). O arquivo `wrangler.hml.jsonc` da PR segue com UUID fictício/guarda de CI, sem deploy automático. Este registro não contém identificador remoto nem segredo.

**Gate D1 binding = PASS por screenshot de configuração**, sem validação independente de consultas. As 13 migrations D1 HML **não foram repetidas**; nenhum SQL, seed, migração de dados ou publicação da API R7 decorre do binding. O Worker HML continua com entrypoint fail-closed que foi observado servindo `{"error":"hml_not_ready"}` antes do binding; **a persistência da resposta HTTP 503 após o binding ainda precisa ser testada**, assim como a proteção Worker Access `All traffic` após a mudança.

**Próximo gate:** confirmar que a URL autorizada do Worker HML continua devolvendo o corpo `hml_not_ready` (e inspecionar o código HTTP 503 em Network), Access `All traffic` ainda associado, e então adicionar no **mesmo Worker HML** um binding de **R2 bucket** com variável **`R2`** apontando exclusivamente a **`lunaris-licita-hml-anexos`**, sem tornar o bucket público. Conferir o destino da seleção antes de concluir, depois validar de novo 503, Access e ambos os bindings. [Runbook](R7_E5_HML_BINDINGS_SUPERVISIONADOS.md). Worker de produção, `main` e legado permanecem fora do escopo; **E5/E6 seguem abertas** e `READY_PARA_D1_REMOTO=NO` para release.

## Estado posterior — D1 e R2 vinculados à HML por evidência visual

A tela **Bindings / Production** do Worker `lunaris-licita-hml` exibe `DB = lunaris-licita-hml` (D1) e `R2 = lunaris-licita-hml-anexos` (R2). Ambas configurações reais foram concluídas pelo operador, **sem leitura ou escrita de dados** nesta evidência. A seção Runtime variables/secrets está vazia. **Próximo teste:** comprovar resposta HTTP 503 e `hml_not_ready` após as duas vinculações, além de verificar Worker Access All traffic. Os placeholders do arquivo Git `wrangler.hml.jsonc` são intencionais; não copiar binding do painel para `wrangler.jsonc` produtivo, não executar deploy com placeholders, não acrescentar dados/SQL/migrations. [Status atualizado](../../STATUS.md).

## Gate concluído: revalidação obrigatória após os dois bindings (08/11/2026)

Screenshot de resposta real `workers.dev` apresenta corpo `{"error":"hml_not_ready"}` e DevTools Console com **GET ... 503 (Service Unavailable)**. Screenshot separado da aba Access comprova política `Administradores HML / Allow`, `Worker Access: All traffic`, após ambos os bindings. Com a captura anterior `DB -> lunaris-licita-hml` e `R2 -> lunaris-licita-hml-anexos`, o **gate pós-vínculo de infraestrutura foi atendido**. Nenhum teste SQL/objeto foi efetuado pelo código 503; o release financeiro continua bloqueado. Próximo trabalho controlado será canário sintético com autenticação e testes negativos antes de qualquer API R7. Não publicar o manifest de placeholders nem migrar dados históricos.
