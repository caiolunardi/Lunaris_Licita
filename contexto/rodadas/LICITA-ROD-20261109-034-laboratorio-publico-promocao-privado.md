# LICITA-ROD-20261109-034 — Separação laboratório público / integração privada

**Data:** 09/11/2026  
**Estado:** PR PÚBLICA #10 INTEGRADA; CI PÓS-MERGE EM EXECUÇÃO; PROTEÇÃO PRIVADA LIMITADA PELO PLANO GITHUB FREE.

## Decisão

Adotar três superfícies com responsabilidades distintas:
1. Lunaris_Licita_Public/main: laboratório público sanitizado, testes e CI.
2. Lunaris_Licita/integration: integração privada, código canônico de desenvolvimento e contexto/continuidade.
3. Lunaris_Licita/main: origem de produção Cloudflare, reservada ao release final.

R7 E5 funcional e E6 independente serão retomadas após o encerramento das implementações funcionais, como gates de homologação/auditoria final. Não bloqueiam o desenvolvimento no laboratório nem a promoção interna para integration; continuam bloqueando o release final.

## Alterações realizadas

- Criada branch privada integration a partir da main privada 406c679d7fd61512172eb79a5ce6556e79a15508; a main não foi alterada.
- Criada branch pública chore/lab-safety-20261109.
- Aberta PR pública [#10 — isolate public repository from production](https://github.com/caiolunardi/Lunaris_Licita_Public/pull/10), commit 260b2485508720b39dd4d860e59b6e7b0bd3e25d. Ela renomeia o Worker root para lunaris-licita-lab, adiciona guarda automatizada de manifests, integra a guarda à CI e documenta o papel do laboratório. A PR foi integrada por squash no commit 01181164a80514e030fa0bf804ef582019e8ef05. No SHA de cabeça 7569fff0b2b79702e8b55321dbcff72e58e64acb, Secret scan e Automated tests and UI build passaram; a CI pós-merge no SHA 01181164 ainda estava em execução.
- Na branch privada integration, workflows GitHub Actions passam a workflow_dispatch apenas; testes contínuos pertencem ao repositório público.
- Adicionado procedimento de promoção seletiva e script que valida remotes, SHA, ancestralidade, branch e árvore limpa, e prepara somente arquivos permitidos.
- Contexto e continuidade permanecem neste repositório privado.

## Procedimento de promoção

Ver [FLUXO_LABORATORIO_PUBLICO_PROMOCAO_PRIVADO_V1.md](../../docs/operations/FLUXO_LABORATORIO_PUBLICO_PROMOCAO_PRIVADO_V1.md). Promoção não une os históricos Git e não copia diretórios privados, manifests Wrangler, workflows, contexto, segredos ou configurações. O script não faz commit/push/deploy e recusa deleções implícitas.

## Limites e pendências

- A configuração Wrangler da raiz do repositório privado não foi modificada.
- A main privada não foi modificada; nenhum deploy Cloudflare foi solicitado ou iniciado por esta rodada.
- A integração não altera D1/R2 remoto, Google Drive, OAuth, e-mail, Gemini ou dados legados.
- A PR pública #10 foi integrada; aguardar os checks pós-merge do SHA 01181164 antes de tratar a CI da main pública como estabilizada.
- CODEOWNERS foi criado. O repositório público pode receber Ruleset em main, ainda pendente. Para o repositório privado, GitHub retornou 403 informando que Rulesets exigem upgrade para Pro ou mudança de visibilidade; não tornar público. A proteção de integration/main privada é operacional no plano atual.
- A main privada ainda contém os triggers automáticos antigos. Antes da promoção final, desativar Actions no repositório privado ou concluir uma mudança controlada desses triggers; não abrir PR de release presumindo que a CI privada está silenciosa.
- Rulesets privados não estão disponíveis no plano GitHub atual; upgrade Pro é a alternativa para bloqueio server-side. Não alterar a visibilidade do repositório privado.
- Confirmar no painel que o Cloudflare continua ligado somente ao repositório privado e à branch main.

## Estado

```text
PUBLIC_LAB=PR_10_MERGED_POST_MERGE_CI_PENDING
PRIVATE_INTEGRATION=CREATED
PRIVATE_MAIN=UNCHANGED
CLOUDFLARE_SOURCE=PRIVATE_MAIN_ONLY
PRIVATE_CONTEXT=INTEGRATION_BRANCH
PROMOTION=SELECTIVE_SHA_ALLOWLIST
R7_E5_FUNCTIONAL=DEFERRED_UNTIL_IMPLEMENTATIONS_COMPLETE
R7_E6=DEFERRED_UNTIL_IMPLEMENTATIONS_COMPLETE
PRODUCTION_RELEASE=BLOCKED_PENDING_FINAL_GATES_AND_EXPLICIT_APPROVAL
```
