# Licita — STATUS

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Corte:** `2026-11-06`
- **Fuso do corte:** America/Sao_Paulo
- **Código-base referenciado:** `2e301359e5c3e330b0718af9b2fc7f9edd38143c` (`main`, conferido antes desta rodada; **SHA exato do deploy Cloudflare não comprovado**).
- **Estado editorial:** `PARCIAL` — implantação inicial e controle positivo/negativo de login observados por capturas do responsável em 06/11/2026; CI anterior verde. Responsável confirmou **substituição do Client Secret OAuth**; revogação da chave anterior não comprovada. Versão exata implantada e endpoints de smoke ainda não confirmados.
- **Última rodada reconhecida:** `LICITA-ROD-20261106-004`
- **Marco Zero:** [rodada de bootstrap](contexto/rodadas/LICITA-ROD-20261106-001-bootstrap.md); estado real do Apps Script Google não revalidado.
- **Estado de produção:** `VERIFICADO` quanto à **disponibilidade da página inicial HTTPS**, login autorizado e rejeição de conta não autorizada, pelas capturas fornecidas pelo responsável; testes de segurança completos e versão implantada seguem `NAO_VERIFICADO`.

## Missão e fronteiras
Migrar gradualmente gestão de licitações do Apps Script para Cloudflare, sem interromper operação. A primeira versão é apenas interface informativa.

## Capacidades
| Capacidade | Fonte | Evidência | Limite |
| --- | --- | --- | --- |
| Página estática | `web/public/` | Merge PR #1 | Sem login implementado no código |
| Worker | `web/src/index.js` | Quatro testes passaram no GitHub Actions | Sem D1/R2, rotas financeiras ou documentos |
| Arquivamento do legado | `historico/apps-script-v0.7.0/` | Blobs Git referenciados no corte | Sem migração de dados reais |

## Gates e bloqueios
A [PR #1](https://github.com/caiolunardi/Lunaris_Licita/pull/1) foi integrada no commit `fe4af3e8885547dec63e7fdef1987e7d30cf259e`. A CI da `main` [run 42284586322](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42284586322) concluiu com sucesso; revisão independente e `wrangler deploy --dry-run` não foram executados nesta rodada. Deploy e autorização continuam etapas separadas. A [rodada 003](contexto/rodadas/LICITA-ROD-20261106-003-smoke-access.md) registra deployment pelo GitHub, custom domain e duas capturas de login: acesso permitido e negado. A política de Access está aplicada no escopo `All traffic`, segundo captura do responsável, com Google e Allow de e-mails específicos. Não houve validação independente do vínculo da versão implantada, endpoint `/health`, API 404 nem revogação da credencial antiga (a substituição foi confirmada pelo responsável na rodada 004). A nova aplicação não possui D1/R2 nem regras financeiras.

## Próxima ação possível
Confirmar a revogação da credencial OAuth anterior, cuja substituição foi declarada pelo responsável; executar smoke `/health` e `/api/boletos` autenticados e confirmar bloqueio de URLs alternativas. Com esses gates documentados, planejar a migração do modelo de dados e anexos em rodadas futuras.

## Fontes
[Registro da substituição OAuth](contexto/rodadas/LICITA-ROD-20261106-004-confirmacao-oauth.md) · [Registro do smoke de acesso](contexto/rodadas/LICITA-ROD-20261106-003-smoke-access.md) · [Registro do merge e CI](contexto/rodadas/LICITA-ROD-20261106-002-merge-ci.md) · [Rodadas](contexto/RODADAS.md) · [Pendências](contexto/PENDENCIAS.md) · [Deploy](docs/DEPLOY_CLOUDFLARE.md). O SHA de introdução deste STATUS é recuperável pelo Git; não inventar SHA autorreferente.
