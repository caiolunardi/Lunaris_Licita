# A1 HML — recuperação TEMPORÁRIA de JWKS, sem liberar identidade

**Escopo:** somente Worker `lunaris-licita-hml` na PR privada #39, etapa A1.  
**Estado:** código preparado em branch, NÃO testado no Windows nem publicado após a mudança.  
**Gatilho comprovado:** Live Logs às 20:13:35 BRT de 10/11/2026: `A1_HML_AUTH_DIAG jwt access_keys_unavailable`. GET bootstrap sem query permanece HTTP 503 `identity_unavailable`.

## Por que usar

O navegador acessa o JWKS público da equipe Cloudflare Access, mas a busca feita **pelo Worker** falhou (exceção ou resposta HTTP não-ok, sem subtipo ainda comprovado). O Cloudflare recomenda validar cada JWT por **assinatura RS256, issuer, audiência e expiração**, com JWKS do endpoint `/cdn-cgi/access/certs`. A alternativa de `ctx.access` não é garantida em Workers com Static Assets, pois o router intermediário não repassa esse contexto ao Worker do usuário. O código existente também mantém revogação de sessão D1 e vínculo por empresa.

**Esta é apenas uma contingência de homologação**, não solução de produção. A Cloudflare rotaciona as chaves Access aproximadamente a cada seis semanas; as antigas continuam válidas por sete dias. Pin manual é limitada a seis dias pelo gerador e sete dias pelo verificador, falhando fechada ao vencer. <https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/> e <https://developers.cloudflare.com/workers/configuration/cloudflare-access/>.

## Código e segurança

- `web/src/r7/security.mjs` busca JWKS remoto primeiro. Se `fetch` falha ou retorna HTTP não-ok, só aceita `env.ACCESS_JWKS_PIN` quando as flags e origens correspondem **exatamente** à homologação A1. Não ativa fallback em produção.
- Pin JSON aceita exclusivamente `expiresAt` em formato ISO UTC e `keys` (1–4 chaves RSA públicas de campos `kid,kty,alg,use,e,n`, sem material privado). Expiração posterior ao momento atual, no máximo 7 dias. JWT continua exigindo RS256 assinado por uma chave compatível, `iss`, `aud`, `iat`, `nbf`, `exp`, subject e consulta D1 de revogação. Nenhuma permissão ou empresa é criada.
- Log restrito `A1_HML_JWKS_FALLBACK fetch_rejected|http_### short_lived_pin`. Não registrar conteúdo do JWT, JWK, headers, equipe, e-mails ou secrets.
- O pin é variável/secret do dashboard do **Worker HML apenas**; conteúdo nunca vai para GitHub, comentários de PR, CI público, chat ou banco produtivo.

## Execução segura — sem comandos de produção

No PowerShell, a partir do repositório privado:

```powershell
cd C:\Users\olive\Lunaris_Licita
git pull --ff-only
node tools/a1-hml-predeploy-check.mjs
```

Esperar **`A1_HML_PREDEPLOY_PASS`** com testes JWKS positivos/negativos, TypeScript/build Vite HML, preflight e dry-run somente HML. Nenhuma publicação e nenhum SQL são feitos pelo script. Se reprovar, não implantar.

Gerar localmente o JSON apenas com chaves públicas da equipe:

```powershell
node tools/a1-hml-jwks-pin.mjs --team-domain=https://morning-sound-8dad.cloudflareaccess.com
```

O comando deve indicar `JWKS_PIN_HML_PREPARADO` e o prazo de validade. **Não enviar o arquivo ao chat ou ao GitHub.** Se o Node não alcançar o endpoint, é possível baixar o JWKS pelo browser em um JSON local e passar `--file=C:\\caminho\\certs.json`.

No **Cloudflare Dashboard > Workers & Pages > lunaris-licita-hml > Settings > Variables and Secrets > Production** criar **Secret** de texto `ACCESS_JWKS_PIN` e colar o conteúdo local de `.wrangler/a1-hml-jwks-pin.json`. Conferir o nome exato Worker HML e manter os seis nomes anteriores, Cloudflare Access e custom domain. **Não adicionar ao Worker produtivo.** A alteração do Secret pode produzir nova versão do Worker: registrar versão ativa, confirmar que a UI HML continua protegida.

Somente após predeploy PASS, inspecionar diferenças remotas e realizar **deploy supervisionado exclusivo HML** a partir de `web/ui` com configuração compilada redirecionada; não executar `npx wrangler deploy` na raiz. No Dashboard Cloudflare confirmar o mesmo custom domain e Access All traffic, DB/R2 HML, variáveis preservadas e logs enabled.

## Provas após deploy HML

No navegador com sessão Access legítima abrir manualmente, sem parâmetros:

`https://licita-hml.lunaris.dev.br/api/v1/a1/bootstrap-identity`

No Live Logs procurar apenas `A1_HML_JWKS_FALLBACK` e `A1_HML_AUTH_DIAG`, omitindo logs brutos. `verified: true` significa validação criptográfica do JWT e consulta de revogação de sessão concluídas, **não** cadastro D1 automático. `401 invalid_token` exige conferir AUD da aplicação HML sem copiar token; `503 identity_unavailable` ainda exige diagnóstico. Após sucesso, `/api/v1/me` 403 de usuário não cadastrado é esperado. Só passar a bootstrap de empresas/usuários fictícios após confirmar **segunda cópia independente protegida** do dump D1 inicial.

## Desativação e próximo ciclo

Remover `ACCESS_JWKS_PIN` do Worker HML quando a busca remota de JWKS estiver reparada e comprovada por testes; a ausência da pin mantém o sistema **fail-closed** se o fetch continuar falhando. Não estender validade nem desabilitar JWT para evitar 503. Planejar diagnóstico da rede Worker→Access (erro de subrequest vs resposta HTTP) antes de projetar release de produção; não promover pin para prod. A0/A1 podem continuar em PRs draft até fim da homologação E2E.
