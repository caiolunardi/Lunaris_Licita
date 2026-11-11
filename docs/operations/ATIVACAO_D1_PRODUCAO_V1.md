> **EXECUÇÃO CONFIRMADA POR CONSOLE — 11/11/2026:** o responsável aplicou as 13 migrations no D1 `lunaris-licita-prod` e o Wrangler exibiu ✅ em todas, incluindo 0013. **Não repetir `d1 migrations apply`.** O `git pull` anterior ABORTOU por mudanças locais em `wrangler.jsonc`; a configuração canônica já está no GitHub, faltando sincronizar o checkout. Para preservar o conteúdo local antes da sincronização (PowerShell, na raiz): `New-Item -ItemType Directory -Force .wrangler | Out-Null; Copy-Item .\\wrangler.jsonc .\\.wrangler\\wrangler-before-sync.jsonc; git restore --source=HEAD --staged --worktree -- wrangler.jsonc; git pull --ff-only`. O restante desta página documenta as etapas históricas, não repetir as já concluídas. [Rodada 046](../../contexto/rodadas/LICITA-ROD-20261111-046-migrations-producao.md).

# Ativação funcional — D1 de produção e primeiro administrador

> **Atualização F1/F2 — 11/11/2026, etapa 048:** já existe D1 `lunaris-licita-prod` com **13/13 migrations e 49 tabelas; 0 empresas, 0 usuários, 0 vínculos** comprovados pelo responsável. `git pull` local foi concluído com sucesso. Não criar banco, repetir migrations nem resetar Git. A `main` inclui agora health diagnóstico, isolamento dos dados fictícios e remoção dos verificadores visual-only obsoletos. **Código ainda não foi publicado por esta etapa; bootstrap real ainda não executado.**

## Continuação direta: publicar identidade F1/F2

Na raiz do repositório privado, após obter a `main` atualizada:

```powershell
cd C:\Users\olive\Lunaris_Licita
git pull --ff-only
npm --prefix web/ui run build
if ($LASTEXITCODE -ne 0) { throw "Build falhou; não publicar" }
npx wrangler deploy
```

Confirmar que o deploy cita o Worker **`lunaris-licita`** e binding **`DB` → `lunaris-licita-prod`**; não publicar `lunaris-licita-hml` ou `lunaris-licita-f0-laboratorio` por engano.

Abrir a URL de diagnóstico **`https://licita.lunaris.dev.br/health`**. Com o D1 ligado e tabelas instaladas, o JSON esperado é aproximadamente:

```json
{"status":"ok","phase":"prod_initialization","databaseSchema":"installed","accessConfiguration":"missing","firstAdministrator":"missing","ready":false}
```

`accessConfiguration` pode aparecer `present` se os segredos já estiverem configurados. O health reporta **somente estado**, sem dados pessoais, tokens, AUD, issuer ou segredo. `ready:true` significa que esquema/Access/ADMIN parecem configurados, **não prova operações financeiras nem substitui o primeiro cadastro real**.

Para verificar as **nomes** dos segredos já disponíveis, sem valores:

```powershell
npx wrangler secret list
```

No Worker produtivo `lunaris-licita`, são necessários **`ACCESS_TEAM_DOMAIN`** e **`ACCESS_AUD`**, correspondendo à aplicação Access que protege `licita.lunaris.dev.br`. Cloudflare Zero Trust → Access controls → Applications → editar aplicação → Additional settings → Application Audience (AUD) Tag; Team Domain é o emissor `https://<nome-da-equipe>.cloudflareaccess.com`. Configurar valores como secrets do Worker no painel **Workers & Pages → lunaris-licita → Settings → Variables and Secrets** ou interativamente via `npx wrangler secret put ACCESS_TEAM_DOMAIN` e `npx wrangler secret put ACCESS_AUD`. **O comando `secret put` publica uma nova versão imediatamente**; por isso configurar após o deploy correto. Nunca colar esses valores, JWTs ou informações pessoais no Git/chat.

Quando `accessConfiguration` aparecer `present` e houver login Google pelo Access, abrir **`https://licita.lunaris.dev.br/api/v1/setup/identity`**: só retorna `issuer` e `subject` da própria sessão com JWT RS256 validado. A resposta não concede ADMIN. Usar os dois campos localmente no terminal:

```powershell
node --experimental-sqlite tools/prod-bootstrap.mjs
```

Preencher dados reais da primeira empresa e administrador **somente no terminal local**. O gerador faz ensaio SQLite com as 13 migrations e produz `.wrangler/prod-bootstrap.sql` (não versionado). Com o banco de produção ainda vazio e o destino explicitamente correto, aplicar **uma vez**:

```powershell
npx wrangler d1 execute lunaris-licita-prod --remote --file=".wrangler/prod-bootstrap.sql"
```

Depois abrir `https://licita.lunaris.dev.br/identidade`, selecionar empresa e criar um fornecedor em `/fornecedores`. Recarregar a página e confirmar a persistência. Só então considerar **F1/F2 operacionais** e prosseguir ao F3 financeiro. No ambiente produtivo as telas não exibem mais fixtures de identidade/cadastro antes da consulta real.

> **Atualização 11/11/2026 — banco de produção já criado.** O responsável informou o UUID do D1 `lunaris-licita-prod`: `8f844480-af15-4917-9d48-1a0b40e9f7ec`. O binding `DB`, `migrations_dir` e as flags F1–F7 já foram incorporados ao `wrangler.jsonc` da `main`, commit `9003cdfcba034dbf2071765eeb4ee50962010bcb`. **Não executar novamente `d1 create` nem `prod-d1-bind.mjs`.** Próxima execução: `git pull --ff-only` + `npx wrangler d1 migrations apply lunaris-licita-prod --remote` na raiz. Ainda não foi executada nenhuma migration remota ou bootstrap produtivo pelo assistente; não implantar uma versão assumindo tabelas/usuários prontos.


**Decisão:** concluir funcionalidades F1–F7 primeiro, auditoria abrangente ao final. Sem repetir A1 HML e sem migrar dados do Apps Script agora. Esta preparação não toca na base `lunaris-licita-hml`.

## Estado atual — não confundir com publicação funcional

- Código de F1–F7 e gates `prod` na `main`.
- Banco de produção **já criado pelo responsável e vinculado à configuração versionada** em 11/11/2026; migrations e dados iniciais ainda pendentes.
- Nenhuma migration remota, criação de banco, bootstrap real ou configuração Access realizada por estes scripts. O frontend sozinho não comprova persistência.
- Domínio produtivo `https://licita.lunaris.dev.br`; Worker produtivo `lunaris-licita` e binding D1 esperado `DB`.

## Etapa 1 — identificar D1 (uma única consulta, operador no PowerShell)

```powershell
cd C:\Users\olive\Lunaris_Licita
git switch main
git pull --ff-only
npx wrangler d1 list
```

Se a lista já tiver `lunaris-licita-prod`, copiar **apenas nome e UUID** para o responsável pelo código. Se não houver, criar uma vez com `npx wrangler d1 create lunaris-licita-prod`. **Nunca reutilizar** `lunaris-licita-hml`. Não é necessário divulgar token, AUD, JWT, e-mail ou outros segredos.

## Etapa 2 — vincular o D1 à configuração versionada

Depois de confirmar nome e UUID reais do banco de produção, o código já contém:

```powershell
node tools/prod-d1-bind.mjs --database-id=<UUID>
node tools/prod-d1-bind.mjs --database-id=<UUID> --write
```

O comando com `--write` altera somente `wrangler.jsonc` na máquina, **sem aplicar SQL ou implantar o Worker**. No fluxo normal, o assistente pode integrar essa pequena alteração diretamente na `main`, evitando commit manual do usuário. São incluídos somente binding `DB`, origem `APP_ORIGIN`, habilitações `LICITA_PROD_F1F2_ENABLED=f1_f2_live` e `LICITA_PROD_F3F7_ENABLED=f3_f7_live`, e `keep_vars=true`. Reutiliza `web/ui/worker/index.mjs`. Não adiciona R2 nem configuração de HML.

Não incluir `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, chaves ou JWT no Git: configurar como secrets do Worker produtivo no painel Cloudflare (devem corresponder à aplicação Cloudflare Access que protege toda a URL). Não usar o pin JWKS temporário da HML.

## Etapa 3 — schema do banco vazio

No D1 produtivo novo, executar **uma única vez** o conjunto versionado 0001–0013, usando a função de migrations do Wrangler:

```powershell
npx wrangler d1 migrations apply lunaris-licita-prod --remote
```

O comando exige que o binding prod já esteja no Wrangler, com `migrations_dir:"migrations"`. Ele mantém o journal `d1_migrations`; as 49 tabelas de domínio são distintas desse journal. Nunca executar este comando sobre a base HML. Se já houver dados ou migrações parciais, inspecionar antes de repetir.

Conferência básica sem escrita:

```powershell
npx wrangler d1 execute lunaris-licita-prod --remote --command="PRAGMA quick_check;"
npx wrangler d1 execute lunaris-licita-prod --remote --command="PRAGMA foreign_key_check;"
```

## Etapa 4 — publicar Worker produtivo e identificar usuário

Com schema e variáveis produtivas configurados:

```powershell
npm --prefix web/ui run build
if ($LASTEXITCODE -ne 0) { throw "Build falhou" }
npx wrangler deploy
```

Na sessão de navegador protegida pelo Cloudflare Access, abrir
`https://licita.lunaris.dev.br/api/v1/setup/identity`. Esse endpoint **somente GET**, assinado por JWT Access, retorna `verified`, `issuer`, `subject` e vencimento da sessão do **próprio usuário**. Não cria ADMIN e não lê dados de outros usuários. Não publicar conteúdo da resposta em logs públicos ou mensagens de chat; copiar somente os dois identificadores localmente para o próximo passo.

## Etapa 5 — criar primeiro ADMIN real (uma vez)

```powershell
node --experimental-sqlite tools/prod-bootstrap.mjs
```

Informar no terminal o `issuer` e `subject` verificados, nome e e-mail do usuário, e nome real da primeira empresa. O gerador testa as 13 migrations e os 3 INSERTs em SQLite local e gera **apenas** `.wrangler/prod-bootstrap.sql` (ignorado pelo Git). Não grava no Cloudflare.

Com **D1 produtivo vazio** confirmado, aplicar uma única vez:

```powershell
npx wrangler d1 execute lunaris-licita-prod --remote --file=".wrangler/prod-bootstrap.sql"
```

Verificar `/identidade`, selecionar a empresa e cadastrar primeiro fornecedor/órgão real, confirmando que persistem após recarga. Depois testar uma operação comercial e financeira. Sem importação de legado por enquanto.

## Limites

- O fluxo de lançamento não cria banco nem executa SQL automaticamente ao fazer `git pull` ou ao mesclar PR.
- Ausência de `DB`, flags ou credenciais do Cloudflare Access impede funcionalidades F1–F7; não alterar autenticação nem ACL para esconder erro 401/403/503.
- A tela já pode estar no ar antes do D1, mas só chamar de **operacional** depois de criar primeiro ADMIN e comprovar gravação/leitura real.
- F8/R2, F9 e F10 seguem como próxima entrega funcional. Auditoria abrangente e importação dos dados históricos ficam para o encerramento.
