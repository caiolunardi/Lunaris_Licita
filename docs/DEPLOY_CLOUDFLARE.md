# Primeiro deploy — Lunaris Licita

**Atualização observacional em 06/11/2026:** o responsável concluiu o deploy pelo Cloudflare, vinculou o domínio `licita.lunaris.dev.br` e demonstrou login Google autorizado e bloqueio de conta não autorizada. As evidências são capturas exibidas na conversa, não logs independentes nem anexos versionados. Ver [rodada 003](../contexto/rodadas/LICITA-ROD-20261106-003-smoke-access.md). O procedimento abaixo permanece referência, não lista de tarefas ainda não executadas.

## Configuração na tela do Cloudflare

- Repositório: `caiolunardi/Lunaris_Licita`.
- Project name: `lunaris-licita`.
- Build command: **vazio**.
- Deploy command: `npx wrangler deploy`.
- Preview command: manter padrão, embora URLs de preview estejam desabilitadas.
- Config `wrangler.jsonc` na **raiz** e fonte em `web/`. A pasta de histórico não entra nos assets publicados.
- Usar main somente depois de revisão/merge. Não clicar em Deploy com a estrutura antiga ou branch ainda não integrada.

## Gate obrigatório de segurança

O Google OAuth foi testado como Identity Provider no Cloudflare Zero Trust. **Isso não protege o site até criar e associar uma aplicação Access.** Antes de vincular `licita.lunaris.dev.br`, criar aplicação **Self-hosted** no Access para o domínio e todas as rotas, selecionar somente login Google e regra Allow por e-mails específicos. Não permitir Everyone, domínios amplos, bypass ou PIN alternativo involuntário.

`workers_dev=false` e `preview_urls=false` são definidos no Wrangler para reduzir URLs alternativas. Confirmar no painel, depois do deploy. Confirmar certificado HTTPS e testar uma conta autorizada e outra não autorizada (negada) em sessão anônima.

## Smoke

1. `/health` devolve `status=ok`, `phase=bootstrap`, `data=not_connected`.
2. `/api/boletos` devolve 404, não informações comerciais.
3. Página inicial informa preparação, não disponibiliza formulário financeiro.
4. Testar `npm run check` e `node tools/verify-context.mjs . context.config.json`.
5. Em máquina com Wrangler instalado, validar `npx wrangler deploy --dry-run` antes de release.
6. Registrar commit implantado, hora, captura/smoke, bloqueios e rollback. O deploy automático e GitHub Actions são mecanismos distintos.

## Segurança e rollout

O Worker não contém client secret, token nem ID do Sheets. Mesmo com Access, futuras APIs deverão validar identidade/autorização no backend. Não criar D1, R2, mover planilhas nem apagar legado nesta entrega. Se falhar, não associar domínio ou reverter a implantação; o Apps Script antigo permanece independente.

## E5 — aviso sobre Workers Builds (07/11/2026)

GitHub Actions e a compilação Wrangler --dry-run local ficaram verdes na [CI E5 42415890124](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42415890124), mas o check separado do Cloudflare Workers Builds observado permanece em FAILURE. **Não atribuir causa sem o log do painel, nem alterar o build/deploy command às cegas.** Ver [runbook E5](operations/R7_E5_HML_GATES.md) antes de quaisquer ajustes. O arquivo wrangler.jsonc de produção segue apontando para web/src/index.js sem D1/R2; o arquivo sintético de teste nunca deve ser publicado. READY_PARA_D1_REMOTO=NO.

## Substituição autorizada — release visual F10
Em 08/11/2026, o responsável autorizou F0–F10 na main **para revisão visual**. A configuração root original de bootstrap mudou para servir a UI React sem D1/R2 real. O procedimento atual e gates completos são [runbook visual F10](operations/RELEASE_VISUAL_F10_V1.md). **Não seguir mais** a instrução anterior de comando Build vazio: agora é obrigatório `npm run build:visual`; o Deploy permanece `npx wrangler deploy` com branch main e root /. Cloudflare Workers Builds não usa build.command de Wrangler. F1–F10 retornam 503 em APIs públicas por ausência de flags/bindings. Gemini e cobranças NÃO estão ativados. Sem prova de Cloudflare Access/deploy, registrar DEPLOY_NAO_VERIFICADO.


## Governança de origem e promoção (09/11/2026)

O Cloudflare deve continuar conectado exclusivamente ao repositório privado caiolunardi/Lunaris_Licita, branch main, diretório raiz. **Nunca conectar o repositório público Lunaris_Licita_Public ao Cloudflare de produção.**

A branch privada integration é a área de integração e contexto do desenvolvimento; não é origem de deploy. O laboratório público executa CI e dry-runs, sem deploy. Promoções do laboratório para integration são seletivas por SHA, allowlist e revisão, conforme [fluxo oficial](FLUXO_LABORATORIO_PUBLICO_PROMOCAO_PRIVADO_V1.md).

A integração de integration em main é release de produção e só pode ocorrer depois da conclusão das implementações funcionais, R7 E5 funcional, R7 E6 independente, gates finais e autorização humana explícita. Conferir a configuração Cloudflare e o SHA publicado; não inferir deploy a partir de merge ou CI.
