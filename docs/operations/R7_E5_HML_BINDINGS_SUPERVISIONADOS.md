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
