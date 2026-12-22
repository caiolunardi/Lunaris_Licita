# Deploy produtivo protegido (R157) — `tools/deploy/prod-deploy.mjs`

Proteção **fail-closed** obrigatória para qualquer publicação do Worker produtivo `lunaris-licita`
a partir da R157. Nenhum deploy produtivo deve ser feito com `wrangler deploy` direto.

## Modos

```powershell
# 1) somente conferências (nenhum build, nenhuma publicação)
node tools/deploy/prod-deploy.mjs --modo preflight --repo D:\Projetos\Lunaris_Licita `
  --config D:\Projetos\Lunaris_Licita\wrangler.jsonc --worker lunaris-licita --commit <sha> --saida <dir-privado>
# 2) preflight + build local (`wrangler deploy --dry-run --outdir`), sem publicar
node tools/deploy/prod-deploy.mjs --modo dry-run  ...mesmos parâmetros...
# 3) preflight + dry-run + publicação única + conferência pós-deploy
node tools/deploy/prod-deploy.mjs --modo deploy   ...mesmos parâmetros... `
  --confirmar "PUBLICAR lunaris-licita <sha7>" --mensagem "<motivo>"
```

## O que é validado antes de qualquer publicação (G1–G11)

| Gate | Verificação | Recusa |
|---|---|---|
| G1 | `--repo` absoluto e igual ao `git rev-parse --show-toplevel` (nunca `web/ui`) | `REPO_NAO_E_RAIZ` |
| G2 | remoto `origin` = `github.com/caiolunardi/Lunaris_Licita` | `REPOSITORIO_DIVERGENTE` |
| G3 | branch autorizada (`main`, `feat/f11e-docker-migracao-20261124`), HEAD = `--commit`, árvore limpa | `BRANCH_NAO_AUTORIZADA`, `COMMIT_INESPERADO`, `ARVORE_COM_ALTERACOES` |
| G4 | `--config` absoluto = `<repo>/wrangler.jsonc`; configs de laboratório/HML recusadas; nome, `main`, `workers_dev=false`, `preview_urls=false`, `keep_vars`, CPU, assets, D1, `APP_ORIGIN`; sem `env`, triggers, rotas, R2, services, filas, DO, e-mail, KV ou vars proibidas | `CONFIG_DE_LABORATORIO`, `CONFIG_INCORRETA`, `CONFIG_INVALIDA` |
| G5 | código com exatamente um `F11_GATE_MODE="ENCERRADO"` | `F11_NAO_ENCERRADA` |
| G5b | `web/ui/dist/client/index.html` existe e foi gerado depois do último commit que tocou `web/ui` (o deploy não reconstrói a interface; rode `npm --prefix web/ui run build` antes) | `ASSETS_AUSENTES`, `ASSETS_DESATUALIZADOS` |
| G6 | `wrangler whoami` na conta Cloudflare da política | `CONTA_CLOUDFLARE_INCORRETA` |
| G7 | `d1 info lunaris-licita-prod` com o UUID da política | `D1_DIVERGENTE` |
| G8 | Worker já existe (nome exato; `--worker` diferente → `WORKER_DIVERGENTE`), com uma única versão a 100% (registrada como **versão anterior**) | `WORKER_INEXISTENTE`, `DEPLOY_ATIVO_AMBIGUO` |
| G9 | bindings da versão ativa = política (17 obrigatórios com tipo; prefixos/nomes/tipos proibidos: F11 temporárias, R2, Gemini, e-mail, HML, JWKS pin…) e CPU | `BINDINGS_DIVERGENTES` |
| G10 | domínio `licita.lunaris.dev.br` redireciona para o Cloudflare Access | `DOMINIO_SEM_ACCESS` |
| G11 | dry-run com `--config` absoluto e `--name`: binding `env.DB (lunaris-licita-prod)` e todo `F11_GATE_MODE` do bundle `ENCERRADO` | `BUNDLE_F11_NAO_ENCERRADA` |

No modo `deploy` exige a frase exata `PUBLICAR lunaris-licita <sha7>` e publica uma única vez com
`--config <absoluto> --name lunaris-licita --var LICITA_PROD_F8_DRIVE_ENABLED:f8_drive_live`
(a flag F8 Drive é parte da política `flagsDeDeploy`; com `keep_vars` as demais vars do painel são mantidas).
G12 confere a nova versão única a 100%, os bindings (agora exigindo a flag F8) e a CPU. O relatório
sanitizado (`<saida>/prod-deploy-<ts>.json`, só valores públicos de flags) registra a versão anterior e o
comando de rollback de código `wrangler rollback <versao-anterior> --name lunaris-licita` — **o rollback não
reverte o banco** e só pode ser executado com autorização específica do gestor.

## Piloto da extensão ativo: perfil `atualizar-piloto` (20/12/2026, revisto em 22/12/2026)

Com o piloto da extensão ligado (bindings `LICITA_PILOT_*` na versão ativa), o perfil geral recusa a
publicação com `PILOTO_EXIGE_PERFIL_PROTEGIDO`. O perfil `corrigir-c1a` só vale para a versão
`61c98a91` e para o SHA da C1A. O `atualizar-piloto` publica a `main` sem migration, mantendo o piloto
como está. **Vale também para mudanças da extensão e do servidor dela**, porque exige as duas CIs
aprovadas no SHA exato que vai ao ar.

1. Depois do merge, disparar as duas CIs na `main` e esperar as duas aprovarem:

```powershell
gh workflow run aud03-c1a.yml --ref main   # extensão: regressões, integração e Chromium com a extensão
gh workflow run f0-ui.yml --ref main       # portal: testes, build, limites de tamanho e navegação real
```

2. Com o `gh` autenticado neste computador (`gh auth status`), publicar:

```powershell
$env:LICITA_TESTERS = '["<e-mail 1>","<e-mail 2>"]'   # mesma lista e ordem das publicações anteriores do piloto
$sha = git rev-parse HEAD
node tools/deploy/prod-deploy.mjs --modo deploy --perfil atualizar-piloto --versao-anterior <UUID completo da versão ativa> `
  --repo D:\Projetos\Lunaris_Licita --config D:\Projetos\Lunaris_Licita\wrangler.jsonc --worker lunaris-licita `
  --commit $sha --saida <dir-privado> --confirmar "PUBLICAR lunaris-licita $sha" --mensagem "<motivo>"
```

Além de G1–G12, o perfil exige: branch `main`, SHA completo igual à `main` remota, somente o modo
`deploy`, `--versao-anterior` igual à versão ativa (copiar de `versaoAnterior` do preflight geral),
lista de testadores com a impressão registrada, M001–M023 no banco e nenhuma migration nova no código,
os quatro parâmetros do piloto com as impressões dos dois destinos, backup D1 exportado e restaurado
antes e de novo imediatamente antes da publicação (conteúdo, tabelas, destinos e versão ativa iguais),
Access nas rotas do piloto e política de privacidade publicada. Publica com `--keep-vars` e confere o
piloto na versão nova. Marca `.git/licita-piloto-publicacao-<sha>`: não repetir para o mesmo SHA.
Durante a publicação, evitar escrever no sistema: qualquer alteração entre os dois backups recusa a
publicação (`CONTEUDO_DIVERGENTE`).

### CI obrigatória (`PILOTO_ci_main`)

Conferida no GitHub antes de qualquer chamada à Cloudflare, para `aud03-c1a.yml` e `f0-ui.yml`. Vale a
execução **mais recente** de cada uma na `main` com o SHA exato, disparada à mão ou por push, no
repositório oficial, com o job e todas as etapas aprovados. CI de branch ou de PR não serve. Os números
das execuções ficam no relatório. Recusas:

| Código | Significado | O que fazer |
|---|---|---|
| `PILOTO_CI_AUSENTE` | Falta uma das CIs neste SHA da `main` | Disparar a que falta |
| `PILOTO_CI_EM_ANDAMENTO` | A última execução não terminou | Esperar |
| `PILOTO_CI_REPROVADA` | A última execução falhou ou foi cancelada | Corrigir a causa |
| `PILOTO_CI_JOBS` | Etapa obrigatória ausente, pulada ou reprovada | Conferir a execução e a lista em `c1a-gate.mjs` |
| `PILOTO_CI_GH_INDISPONIVEL`, `PILOTO_CI_ILEGIVEL` | `gh` sem login, sem rede ou resposta inesperada | `gh auth status` |
| `PILOTO_MIGRACAO_NOVA` | O código traz migration além da M023 | Usar perfil próprio, com a migration aplicada antes |

O perfil **não** serve para mudar parâmetros do piloto, destinos ou migrations. Ele não exige a sonda do
PNCP nem o parecer independente da C1A: são provas daquela correção, presas ao SHA e à versão dela.
Mudança que amplie permissões da extensão, contas do piloto ou limites de arquivo pede avaliação própria
antes da publicação.

**Por que mudou:** até 22/12/2026 este documento dizia que o perfil não servia para a extensão, mas a
ferramenta não verificava isso. O PR 77 (`ba7d4c6`, Worker `9647f949`) foi publicado com uma exceção
autorizada pelo gestor, e a CI da extensão naquele SHA só rodou, e passou, depois da publicação. Foi a
única exceção; agora a própria ferramenta recusa publicar sem a CI aprovada.

## Testes

`web/tests/prod-deploy-guard.test.mjs` (suíte `guard` do migrador): 10 cenários negativos obrigatórios
(diretório de laboratório, config errada, Worker divergente, conta incorreta, D1 divergente, branch não
autorizada, commit inesperado, Worker inexistente, F11 não encerrada, parâmetro/binding ausente) e extras;
**toda recusa prova que nenhuma chamada de publicação foi feita**. Os positivos provam que preflight e dry-run
não publicam e que o deploy publica exatamente uma vez.

## Limites (importante)

- A proteção vale **somente** para quem usa este script. Ela **não impede** comandos Wrangler arbitrários
  (`wrangler deploy`, `wrangler delete`, `versions upload`, `secret put`…) executados diretamente na máquina
  do gestor nem pelo painel Cloudflare. A barreira contra esses comandos é processual (AGENTS.md: deploy
  produtivo somente por este script) e de credenciais (token/sessão do gestor).
- Não substitui as travas em código (F11 `ENCERRADO`) nem o Cloudflare Access.
- Não altera dados: rollback de código não desfaz escritas no D1.
