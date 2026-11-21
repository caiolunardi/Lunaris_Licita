# LICITA-ROD-20261121-135 — F11D: contrato HTTP em Workerd local

- **ID:** `LICITA-ROD-20261121-135`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `EM_EXECUCAO`
- **Corte:** `2026-11-21`
- **PR:** #71 draft, branch `feat/f11d-reconciliacao-anexos-20261120`
- **Base homologada:** SHA `fe97fdf1e160fc1d69e0fd262cb2717ac243d64f`.

## Resultado anterior comprovado

Log Windows do gestor no SHA `fe97fdf`: `F11D_LOCAL_SCOPED_GATES_PASS`; 21/21 Node F11D, 6/6 D1/M018, TypeScript/build/F0 budget PASS, `F11_CONTEXT_DELTA_PASS` com 0 novas regressões (244 falhas históricas). Nenhum upload remoto, deploy ou migration PROD.

## Escopo novo (não homologado até receber log Windows)

1. `web/ui/worker/f11d-http-local-entry.mjs` — entrypoint **somente Workerd Miniflare**, que importa handler F11D real, usa JWKS RS256 gerado e passado por binding local e adaptador Google Drive 100% fictício. Nenhum fetch para endpoints externos, ausência de dados privados, flags de produção não persistidas.
2. `web/integration/f11d-http-workerd.test.mjs` — instala migrations 001–018 **num D1 efêmero**, importa `completeBook()` (fixture inteiramente sintética), cria job `CONFERENCIA`, inativa empresa e envia **requisições HTTP** via `Miniflare.dispatchFetch` dentro do processo local. Testa listagem, identidade correta e negação de JWT ausente/adulterado/expirado, isolamento tenant e Origin, hash inválido sem operações D1, PDF válido x-doc-size até 8 MiB, atomismo de vínculos/versão/localização, replay de intenção e progress, sem reativação da empresa.
3. `tools/f11d-http-local-check.mjs` — gate **focalizado**: configura Python local no Windows quando necessário, executa apenas teste HTTP Workerd e o delta de contexto. Não repete 27 testes D1/Node nem build já aprovados no código anterior.
4. Documentação de CPU: Cloudflare lista **10 ms CPU por requisição na modalidade Free** (<https://developers.cloudflare.com/workers/platform/limits/>). Tempo de execução total local (`duration_ms`) não é prova de CPU Free. O ensaio local Workerd **não autoriza** nem substitui medição de `cpuTimeMs` em ambiente Cloudflare isolado e autorizado.

## Resultado da primeira execução Windows — bloqueio de runtime, sem prova funcional

O operador executou `node tools/f11d-http-local-check.mjs` no HEAD `00bc28d246bfed224f6e3262a9a90e38ce5db164`. `F11D_HTTP_LOCAL_PREFLIGHT_PASS` foi emitido. Em seguida, o Miniflare recusou a inicialização: `This Worker requires compatibility date "2026-11-06", but the newest date supported by this server binary is "2026-08-06"`. O relatório listou **8 falhas com a mesma causa de bootstrap**, incluindo o arquivo como subteste, sem chegar às verificações de JWT, HTTP ou D1.

**Correção aplicada à branch:** no arquivo exclusivamente local `web/integration/f11d-http-workerd.test.mjs`, `compatibilityDate` passou de `2026-11-06` para `2026-08-06`. **O `wrangler.jsonc` produtivo permanece com `compatibility_date: 2026-11-06`**, sem deploy. Esta diferença significa que o teste comprova HTTP com o runtime disponível localmente, mas não equivalência integral com a compatibilidade futura do deploy.

O script focalizado deve ser reexecutado após `git pull --ff-only`; NÃO marcar HTTP Workerd como PASS até receber o novo log. Não reinstalar pacotes nem mudar a data de produção para contornar o erro.

## Reteste após ajuste de data: 2/7 PASS; investigação Access/Origin

Log do operador no HEAD `db71c663715cd2251aa0f6d19e71db3502690067`, comando `node tools/f11d-http-local-check.mjs`:

- Miniflare/Workerd **iniciou**; incompatibilidade de data superada.
- **2/7 testes HTTP PASS**: rejeição de JWT ausente/inválido/expirado e casos negativos de tenant/origem.
- **5/7 falharam antes da lógica documental**: `list` e `progress` receberam **401 `access_denied`**; `upload` inválido/válido e replay receberam **403 `access_denied`**. Não atribuir tudo a JWT: o 403 pode surgir de `Origin` ou ADMIN e o 401 de JWT/sessão.
- Os 27 testes funcionais da rodada 134 (21 Node + 6 D1) **continuam aprovados** no SHA `fe97fdf`; não há homologação HTTP.
- Para identificar a causa sem enfraquecer a autenticação produtiva, foi criado **probe somente no entrypoint Miniflare `f11d-http-local-entry.mjs`**, em rota não existente no Worker público. Ele retorna exclusivamente booleanos: header JWT presente, URL e Origin corretos, chave JWKS com `kid`, verificação direta RS256, autenticação via `authenticateAccess`, sessão `assertSessionActive`, membership ADMIN; indica etapa e código de erro sem expor token, JWK, endereço de e-mail ou segredo.
- O teste HTTP imprime `F11D_HTTP_AUTH_PROBE` com dados redigidos antes dos testes positivos. Nenhum código do handler produtivo F11D, da segurança, do D1 ou do importador foi alterado. **Ainda NÃO há resultado após adicionar o probe.**

**Próximo comando focalizado:** atualizar a branch e executar `node tools/f11d-http-local-check.mjs`. Corrigir somente a causa apontada pelo probe; não mudar flags/segurança/identidade produtivas nem iniciar deploy.

## Causa confirmada no terceiro log Windows (HEAD `0d4d66d`)

O probe local `F11D_HTTP_AUTH_PROBE` executado no Workerd devolveu, para **GET e POST**, `urlOriginMatch=true`, `jwtHeaderPresent=true`, `directJwtVerified=true`, `jwksContainsKid=true`, `jwtVerified=true`, `sessionValid=true`, `adminMatched=true`; também `originHeaderMatch=true` no POST. O falso em `originHeaderMatch` do GET é **esperado**: esse método não envia cabeçalho `Origin`.

A bateria anterior concluiu **3/8 PASS**, **5/8 FAIL** por 401/403 `access_denied`. Inspeção de `web/integration/f11d-http-workerd.test.mjs` identificou a causa exata: `call()` monta JWT e Origin em `const h={...}`, mas chamava `mf.dispatchFetch(...,{method,headers,...})` com a variável **`headers` de entrada**, não `h`. Logo o tráfego para rotas normais perdia os cabeçalhos obrigatórios; o probe separado passava porque repassava `headers` corretamente.

**Correção exclusivamente no teste (SHA `959f894f4c03b4fe74a9e87727a98bceb4339d28`):** usar `{method,headers:h,...}` em `call()`. Nenhuma alteração no JWT, sessão, ACL, Worker de produção, migrations, flags ou dados.

**Situação:** causa diagnosticada e patch revisado por inspeção; **não houve nova execução do teste HTTP após a correção**. O próximo log deverá mostrar `F11D_HTTP_WORKERD_LOCAL_PASS` para homologar o teste completo. Se surgir erro de D1, tratar pontualmente sem reabrir a autenticação já confirmada.

## Limites operacionais

- **A primeira execução foi bloqueada no bootstrap por data de compatibilidade local.** O programa F11D não foi exercitado; correção de configuração de teste publicada, reteste pendente.
- O teste URL `https://licita.lunaris.dev.br` é passada a **dispatchFetch LOCAL** exclusivamente para exercitar os gates exatos de origem. Isso **não** faz rede, deploy ou contato com a produção. Fake Drive é adaptador em memória; não prova OAuth ou Google API.
- Guardas de autenticação continuam com assinatura RS256 real usando chave **gerada somente em memória**, expiração, issuer/audience e subject checados pelo código real da aplicação; nunca usar credenciais ou PDFs reais.
- **Próxima execução:** `node tools/f11d-http-local-check.mjs`. Não executar migrations M016–M018 remotas, flags, BEGIN PROD, merge/deploy, migração ou e-mails históricos.
- Após aprovação local: desenhar/pedir autorização separada para HML **isolada**, com Access e Drive sintéticos e observabilidade CPU, backup e teste de restauração antes do corte; ao encontrar limite Free não relaxar segurança, replanejar CPU ou avaliar Paid.

## Prova focalizada planejada

```powershell
cd D:\Projetos\Lunaris_Licita
git pull --ff-only
node tools/f11d-http-local-check.mjs
```

Sem necessidade de repetir `tools/f11d-local-check.mjs` nesta rodada: os arquivos funcionais da F11D foram preservados do SHA aprovado; os novos arquivos são apenas de teste/captura de contexto.
