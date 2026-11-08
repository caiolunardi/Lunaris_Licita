# Runbook — publicar somente o front-end F0–F10 no domínio Access

**Mandato:** colocar a interface na main para checagem visual humana, após F10, com operações reais e Gemini externos bloqueados. Não confundir GitHub merge com deploy ativo.

## Fluxo e requisitos

1. Verificar **13/13 workflows verdes no SHA final F10** e plano de rollback. `wrangler.jsonc` raiz aponta `./web/ui/worker/index.mjs`, `assets.directory=./web/ui/dist/client`, Worker `lunaris-licita`, sem `d1_databases`, `r2_buckets`, `vars`, `env`, rota alternativa nem secrets versionados.
2. **Cloudflare Workers & Pages → Worker `lunaris-licita` → Settings → Build.** Garantir repositório `caiolunardi/Lunaris_Licita`, branch de produção `main`, diretório raiz `/`, **Build command: `npm run build:visual`**, **Deploy command: `npx wrangler deploy`**. A versão Wrangler está no package.json da raiz. **Cloudflare Workers Builds ignora `build.command` do Wrangler**, por isso as opções acima precisam ser configuradas no painel, não só em Git. Preview builds fora da main desabilitados ou restritos.
3. Após confirmar configurações de build, criar merge consolidado de F10 → main (abrange a stack R7/F0–F9 por ancestralidade). O build da Cloudflare deverá produzir `web/ui/dist/client/index.html` antes de `wrangler deploy`. Se build falhar, **não dizer que produção foi publicada**; manter implantação anterior e examinar log literal.
4. Proteger `licita.lunaris.dev.br` e TODAS as rotas pelo Cloudflare Zero Trust Access: Google IdP, allow-list de pessoas explícitas, conta de teste negada, sem bypass, sem workers.dev e preview URLs. Controlar DNS/rota do Worker existente, que **não é necessariamente configurado no Git**.
5. Smoke autorizado em aba anônima: login e bloqueio para não autorizado; GET /health retorna `{status:"ok",phase:"f0_visual_only",connected:false}`; `/api/v1/me`, `/api/v1/companies/.../gabi/capabilities`, `/api/v1/companies/.../tools/quotes` devem retornar 503 ou tela de Access, **jamais dados reais**. HTML público deve ser React com rotas SPA e avisos fictícios. Revisar Gabi demo no navegador autorizado.
6. Registrar na rodada auditoria o commit da main, build ID da Cloudflare, SHA do deploy ativo, captura, teste autorizado/não autorizado, resultado do teste de API e rollback. Visual humano não equivale a E5 funcional/E6 auditoria independente.
7. **Rollback:** reimplantar versão anteriormente ativa do Worker por Cloudflare Versions/Deployments se houver falha; não ativar dados ou secrets em emergência.

## Gemini depois, não agora

- Obter chave com restrições adequadas no Google AI Studio (API Gemini). Nunca colar chave em chat, commit, HTML, Github Actions ou screenshots.
- Mais tarde, com E5/E6 concluídas, configurar `GEMINI_API_KEY` como **Secret de runtime** no Worker via Cloudflare Settings → Variables & Secrets. Não usar variável pública, `VITE_*` ou `vars` em JSON. Escolha de modelo atual fixa no adaptador: `gemini-2.5-flash`.
- **Não definir F10_GEMINI_ENABLED ou F10_RUNTIME_ENABLED no site visual.** Mesmo adicionar key secret não habilita IA na publicação, por desenho. Alterações de segredo via Cloudflare podem implantar uma nova versão; fazê-las numa janela de aprovação com controle de versão.
- Para IA real, abrir ADR/rodada de promoção específicos: auth e ACL com banco verdadeiro auditado, rate limit, quotas e custo, política de retenção/privacidade do provedor, monitoramento, anti-injection, revogação e consentimento. O adaptador F10 serve à prova local; não é autorização para habilitar diretamente prod.

## Diferença importante

A publicação das telas pode ocorrer sem finalizar a homologação **funcional** financeira ou o modelo de IA; a liberação de dinheiro/anexos/usuários **não pode**. A main contém o código revisável, mas sem binding e sem flags não há API conectada. Se a Cloudflare não permitir verificar build pela integração disponível, o operador deve usar o painel; não inventar verificação de deploy.

[decisão F10](../frontend/ADR_F10_GABI_READONLY_V1.md) · [API F10](../frontend/F10_API_CONTRACT_V1.md) · [evidências F10](../frontend/F10_TEST_MATRIX_V1.md).
