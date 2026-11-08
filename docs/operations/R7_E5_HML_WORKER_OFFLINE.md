# R7 E5 — Worker de homologação preparado OFFLINE (não publicado)

**Estado:** candidato HML com isolamento estático e bloqueio de runtime, submetido exclusivamente à PR #19. Não existe evidência de Worker HML implantado, R2 HML provisionado, bindings reais, hostname ou Access homologados. Não executar deploy deste candidato.

## Artefatos e isolamento

- `wrangler.jsonc`: **produção preservada**, Worker `lunaris-licita`, bootstrap e assets; a `main` é a única branch de deploy automático desse Worker, e os Preview Builds estão desativados conforme confirmação do responsável.
- `wrangler.hml.jsonc`: configuração **diferente**, Worker `lunaris-licita-hml`, entrypoint `web/src/hml/index.mjs`, sem assets, routes, custom domain ou previews. `workers_dev=false` e `preview_urls=false` não substituem proteção Cloudflare Access do futuro hostname.
- Binding D1 `DB` aponta somente para o **NOME** `lunaris-licita-hml`; seu `database_id` é UUID zerado deliberadamente fictício. Não versionar o UUID operacional, tokens ou dados. O schema remoto real de HML já teve 13/13 migrations autovalidadas e **não deve ser migrado outra vez**.
- Binding R2 `R2` usa nome impossível/intencionalmente não provisionado `lunaris-licita-hml-r2-not-provisioned`. A existência real de R2, permissões e custos ainda não foi confirmada.
- Entrypoint HML devolve **503 a qualquer rota/método**, sem acessar bindings ou importar o router financeiro R7. Não é um aplicativo funcional nem um candidato de publicação.
- `tools/check-hml-isolation.mjs` e `web/tests/r7-hml-isolation.test.mjs`: travas positivas e negativas para impedir mistura de configuração e chamada à API. A CI também executa `wrangler deploy --dry-run --config wrangler.hml.jsonc` **sem Cloudflare API token** e sem modificar provedores.

## Comprovação permitida, sem efeitos externos

```sh
npm run check
node tools/check-hml-isolation.mjs
npx wrangler deploy --dry-run --config wrangler.hml.jsonc --outdir .wrangler/hml-bundle-offline
```

Os comandos acima não publicam. A CI da PR deve concluir antes de considerar o preparo técnico aceito. `--dry-run` **não é deploy nem validação de Access/R2/Drive/backup reais**.

## Próximos gates humanos obrigatórios

1. Verificar leitura das configurações atuais de produção: branch `main`, Preview Builds desativados, `npx wrangler deploy`; confirmar ausência de publicação automática da PR.
2. Planejar a criação de **Worker e hostname HML próprios**, sem roteamento público antes da política Cloudflare Access. Definir proteção de quaisquer URLs alternativas (Workers.dev/preview/version), plano de rollback e teste de permissão negada.
3. Definir/provisionar bucket **R2 exclusivo de HML**; comprovar nome, isolamento da produção, permissões, políticas, custos, leitura/escrita e gestão de arquivos de **teste sintéticos**.
4. Preparar **configuração real apenas local/privada**, substituindo placeholders depois da autorização, sem versionar identificadores operacionais, secrets ou dados. Binding D1 somente ao banco `lunaris-licita-hml` já validado; nunca ao banco de produção.
5. Implantação isolada, se e quando especificamente autorizada, terá de passar primeiro por validação Access, JWT/IAM/tenant e testes com dados fictícios; depois OAuth Drive dedicado, backup independente, cópia+read-back+restore real e teste de falhas.
6. Somente após E5 homologada, avançar a E6 (auditoria adversarial independente). A migração integral do legado permanece **fase final após o app concluído**.

**Gates atuais:** `E5_HML_WORKER_OFFLINE_PREPARADO`, `E5_EXTERNA_BLOQUEADA`, `E6_NAO_INICIADA`, `READY_PARA_D1_REMOTO=NO` para release/produção. PR #19 continua draft, sem merge, sem deploy e sem novo SQL remoto.

Fontes Cloudflare: https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/ e https://developers.cloudflare.com/workers/wrangler/configuration/ .


## Primeiro provisionamento externo E5 — R2 privado, sem Worker

A operação inicial aprovada foi documentada em [R7_E5_R2_HML_PROVISIONAMENTO.md](R7_E5_R2_HML_PROVISIONAMENTO.md). **Nome proposto** `lunaris-licita-hml-anexos`; nenhum recurso foi criado diretamente por este agente por falta de acesso administrativo Cloudflare. O operador cria no painel e comprova o bucket **privado**, sem `r2.dev`, domínio, token ou dados reais. Se houver exigência de contratação/cobrança, interromper e revisar. Não alterar o R2 placeholder da config HML nem conectar o D1 HML ao Worker produtivo. Só depois da evidência R2 passar aos gates de Access/hostname/Worker HML.

## Checkpoint real — Worker HML criado por Hello World no painel (07/11/2026)

Evidência visual: `lunaris-licita-hml` **Ready**, 1 domínio `workers.dev`, **0 bindings**, sem custom domain, deploy manual do exemplo Hello World. A configuração versionada `wrangler.hml.jsonc` com placeholders e entrada 503 **NÃO foi implantada**. O usuário selecionou `Protect with Cloudflare Access: ON`, escopo `All traffic`, política `Administradores HML` antes de clicar em Deploy. **Antes de qualquer teste de URL**, conferir proteção persistida na aba `Access` do Worker; a tela de Overview não demonstra isso. Depois comprovar em navegação anônima que visitante não autorizado não recebe conteúdo sem autenticação, e testar o Google autorizado. Sem trocar código, alterar bindings, conectar D1 ou configurar domínio neste gate. Referência: https://developers.cloudflare.com/workers/configuration/cloudflare-access/ .

## R7 E5 — proteção Worker-level All traffic confirmada visualmente (07/11/2026, São Paulo)

Captura do painel **Workers & Pages > lunaris-licita-hml > Access** confirma **Worker Access: All traffic** e o texto de escopo "Require login on every URL: production and previews", com política **Administradores HML / Allow** associada ao Worker. O painel exibe parâmetros de aplicação **AUD tag** e **JWKS**, mas seus valores não foram copiados ao repositório. A Cloudflare documenta que essa regra é aplicada antes da execução do Worker e protege URLs associadas, inclusive `workers.dev`: https://developers.cloudflare.com/workers/configuration/cloudflare-access/ .

**Gate de configuração Access de Worker = PASS (evidência por captura).** Não confundir com **E2E de autenticação**, que ainda não foi executado; essa captura não testa sessões novas, identidade não autorizada, cookies existentes, rotas alternativas ou integrações. A aplicação Access por hostname `licita-hml.lunaris.dev.br` e a proteção All traffic por Worker são controles separados. **Próxima prova:** abrir `https://lunaris-licita-hml.lunarisgestaodetrafego.workers.dev/` em janela privativa sem sessão; deve exigir login antes de mostrar Hello World. Autenticar uma identidade previamente autorizada e confirmar resposta Hello World; autenticar uma identidade não autorizada em sessão privativa separada e confirmar bloqueio, sem copiar e-mails/tokens. Se Hello World aparecer sem login, **PARAR** e revisar segurança do Worker. URL foi lida da captura de Overview do próprio operador, não verificada via HTTP por este agente.

**Estado preservado:** Worker HML publicado é apenas Hello World, 0 bindings D1/R2, sem código 503 versionado implantado, sem domínio customizado, sem deploy novo; D1 HML 13/13 já aplicado, R2 HML privado, `main` e produção intocados. R7 E5 E2E/Drive/backup/restauração e E6 auditoria seguem pendentes; `READY_PARA_D1_REMOTO=NO` para release/produção.

## R7 E5 — testes reais de autorização HML positivo e negativo; ajuste do login do Worker pendente (07/11/2026, São Paulo)

O operador apresentou **duas capturas distintas** da URL `workers.dev` do Worker `lunaris-licita-hml` após o primeiro deploy manual do template Hello World:
- Captura positiva: página do Worker exibindo literalmente **`Hello World!`**. O operador reportou êxito na conta autorizada, mas a captura final não mostra o redirecionamento anterior nem o estado do cookie/login, portanto **não serve sozinha de prova de bloqueio anônimo**.
- Captura negativa: página do Cloudflare Access com mensagem **`That account does not have access.`** após tentativa da identidade não autorizada. A política bloqueou a conta de teste em um fluxo real.
- O teste anterior no **Policy tester** já havia retornado **1 allowed / 1 blocked**. Com estas novas capturas há evidência de sucesso na conta autorizada (relato do operador e conteúdo servido) e bloqueio efetivo na conta não autorizada, **não ainda auditoria E2E completa de login, sessão anônima e rotas alternativas**. Não versionar e-mails, URLs de sessão, `kid`, AUD ou tokens.

**Achado de configuração:** a tela real de login do **Access do Worker `workers.dev`** oferece **Google, Cloudflare como IdP e OTP por e-mail** (botão de enviar login code), enquanto a aplicação de hostname `licita-hml` fora configurada com **Google como único IdP**. São aplicações Access distintas, com hierarquia baseada em destino: no `workers.dev` aplica-se a política Worker-level, não automaticamente o seletor de IdP do hostname. A allow-list por e-mail bloqueou a conta não autorizada, mas por defesa em profundidade deve-se restringir **o método de login da aplicação Access do Worker** também a Google e, se cabível, ativar instant authentication. Fonte Cloudflare: https://developers.cloudflare.com/workers/configuration/cloudflare-access/ . **Não alterar a allow-list, nem criar Bypass ou alterar o Worker produtivo.**

**Próxima verificação de leitura/ajuste supervisionado:** `Workers & Pages > lunaris-licita-hml > Access > Manage Access app` (a aplicação correspondente ao **Worker inteiro**, não a de hostname). Abrir `Login methods`/Authentication, desativar `Accept all available identity providers`, selecionar apenas `Google`, permitir `Apply instant authentication` se aparecer, e manter a mesma política `Administradores HML / Allow`. Conferir a tela antes de salvar. Depois, em **janela privativa nova sem sessão**, verificar primeiro redirecionamento obrigatório ao Google (nunca `Hello World!` anônimo), autenticação permitida e negação de identidade distinta, além de `/api` e outras URLs. O Worker HML continua com template Hello World, 0 bindings, sem entrypoint 503 da PR e sem conexão D1/R2. **E5 parcialmente validada, E6 não iniciada e `READY_PARA_D1_REMOTO=NO` para release/produção.**

## R7 E5 — redirecionamento anônimo direto ao Google comprovado (07/11/2026, São Paulo)

O operador atualizou a aplicação Access do **próprio Worker HML** para aceitar exclusivamente Google, ativando autenticação instantânea e desativando Cloudflare One Client. Em **nova janela anônima**, após acessar a URL `workers.dev` de `lunaris-licita-hml`, a captura mostrou `accounts.google.com` com texto de continuação para `cloudflareaccess.com`, **sem exibir Hello World previamente**. Este é o gate **REDIRECT_ANONIMO_GOOGLE=PASS** por evidência visual, corroborando o Access `All traffic` previamente configurado.

**Limite:** o screenshot não demonstra o resultado final desse novo fluxo de login, nem todas as rotas/URLs alternativas; os testes anteriores mostram acesso autorizado ao Hello World e mensagem de negação a uma conta distinta. A publicação atual do Worker permanece **template Hello World**, sem D1/R2 bindings. Não considerar a API R7 ou E5 como concluídas.

**Próxima operação controlada:** substituir **somente no Worker `lunaris-licita-hml`** o template Hello World por cópia literal do entrypoint seguro e versionado [`web/src/hml/index.mjs`](../../web/src/hml/index.mjs) (em caminhos de contexto, ajustar link relativo). Código deliberadamente sem importação de R7 e com HTTP **503** `{"error":"hml_not_ready"}` em todos os métodos; `HEAD` sem body. Fazer backup/captura do código atual e conferir nome do Worker e Access `All traffic` antes de qualquer edição/deploy; após publicação validar status 503 no login autorizado, negar acesso não autorizado e confirmar 0 bindings. Não usar `wrangler.hml.jsonc` para deploy: ele contém D1/R2 fictícios. **Não tocar `main`, Worker público, DNS, D1 13/13, R2 ou dados reais.** E5/E6 seguem abertas e `READY_PARA_D1_REMOTO=NO` para release/PROD.

## R7 E5 — Worker HML remoto responde hml_not_ready (08/11/2026, São Paulo)

**Captura enviada pelo operador:** página real de `lunaris-licita-hml.lunarisgestaodetrafego.workers.dev` mostra exclusivamente JSON **`{"error":"hml_not_ready"}`** após a troca manual do código Hello World. O [entrypoint versionado](../../web/src/hml/index.mjs) foi o código enviado para o editor na captura anterior: ele prevê `status:503`, `cache-control:no-store`, não importa a API R7 nem acessa DB/R2. **A captura atual confirma o corpo, mas não demonstra o status HTTP 503; verificar pela aba Network/HTTP do navegador**. Não afirmar que API R7 esteja liberada.

**Gate de resposta de bloqueio HML: corpo comprovado; status HTTP ainda pendente.** O Worker tem proteção Access All traffic/Google verificada nas capturas anteriores; autorização positiva/negativa já foi testada, mas auditoria de rotas alternativas ainda está pendente. **Próxima etapa:** conferir novamente `Access` e `Bindings` do próprio `lunaris-licita-hml`, e então conectar **somente** `DB -> lunaris-licita-hml` e `R2 -> lunaris-licita-hml-anexos` sob execução supervisionada, separando os dois gates e revalidando 503 a cada operação. [Procedimento](R7_E5_HML_BINDINGS_SUPERVISIONADOS.md). Não alterar `wrangler.hml.jsonc` com placeholders no Git nem reaplicar SQL/migrations. D1 HML já com 13/13 migrations; R2 privado existente; produção e legado intocados. E5/E6 ainda **não encerradas**, `READY_PARA_D1_REMOTO=NO` para release.

