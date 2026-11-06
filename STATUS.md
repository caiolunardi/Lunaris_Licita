# Licita — STATUS

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Corte:** `2026-11-06`
- **Fuso do corte:** America/Sao_Paulo
- **Código-base referenciado:** `fe4af3e8885547dec63e7fdef1987e7d30cf259e` (`main`, merge PR #1 com código Worker; verificado no GitHub).
- **Estado editorial:** `PARCIAL`, bootstrap integrado na `main` e testes/estrutura aprovados em CI; build Wrangler no Cloudflare, Access e deploy ainda não verificados.
- **Última rodada reconhecida:** `LICITA-ROD-20261106-002`
- **Marco Zero:** [rodada de bootstrap](contexto/rodadas/LICITA-ROD-20261106-001-bootstrap.md); estado real do Apps Script Google não revalidado.
- **Estado de produção:** `NAO_VERIFICADO`; nenhum deploy, DNS ou política Access foi observado por este agente.

## Missão e fronteiras
Migrar gradualmente gestão de licitações do Apps Script para Cloudflare, sem interromper operação. A primeira versão é apenas interface informativa.

## Capacidades
| Capacidade | Fonte | Evidência | Limite |
| --- | --- | --- | --- |
| Página estática | `web/public/` | Merge PR #1 | Sem login implementado no código |
| Worker | `web/src/index.js` | Quatro testes passaram no GitHub Actions | Sem D1/R2, rotas financeiras ou documentos |
| Arquivamento do legado | `historico/apps-script-v0.7.0/` | Blobs Git referenciados no corte | Sem migração de dados reais |

## Gates e bloqueios
A [PR #1](https://github.com/caiolunardi/Lunaris_Licita/pull/1) foi integrada no commit `fe4af3e8885547dec63e7fdef1987e7d30cf259e`. A CI da `main` [run 42284586322](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42284586322) concluiu com sucesso; revisão independente e `wrangler deploy --dry-run` não foram executados nesta rodada. Deploy e autorização continuam etapas separadas. A integração Google OAuth foi testada pelo responsável, mas **não há prova de política do aplicativo Access**. Não abrir domínio até configurar Allow-list de contas Google autorizadas e negar caminhos alternativos. A nova aplicação não possui D1/R2 nem regras financeiras.

## Próxima ação possível
Configurar Access para `licita.lunaris.dev.br`; publicar o Worker e testar login autorizado/negado. Migração do financeiro fica para rodadas futuras.

## Fontes
[Registro do merge e CI](contexto/rodadas/LICITA-ROD-20261106-002-merge-ci.md) · [Rodadas](contexto/RODADAS.md) · [Pendências](contexto/PENDENCIAS.md) · [Deploy](docs/DEPLOY_CLOUDFLARE.md). O SHA de introdução deste STATUS é recuperável pelo Git; não inventar SHA autorreferente.
