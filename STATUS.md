# Licita — STATUS

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Corte:** `2026-11-06`
- **Fuso do corte:** America/Sao_Paulo
- **Código-base referenciado:** `bb494f88d55224b294c3eeacef1848be5a2f5664` (main, conferido antes da preparação).
- **Estado editorial:** `PARCIAL`, bootstrap preparado em branch; CI e revisão pendentes neste corte.
- **Última rodada reconhecida:** `LICITA-ROD-20261106-001`
- **Marco Zero:** [rodada de bootstrap](contexto/rodadas/LICITA-ROD-20261106-001-bootstrap.md); estado real do Apps Script Google não revalidado.
- **Estado de produção:** `NAO_VERIFICADO`; nenhum deploy, DNS ou política Access foi observado por este agente.

## Missão e fronteiras
Migrar gradualmente gestão de licitações do Apps Script para Cloudflare, sem interromper operação. A primeira versão é apenas interface informativa.

## Capacidades
| Capacidade | Fonte | Evidência | Limite |
| --- | --- | --- | --- |
| Página estática | `web/public/` | Código em branch | Sem login implementado no código |
| Worker | `web/src/index.js` | Testes propostos | Sem D1/R2, rotas financeiras ou documentos |
| Arquivamento do legado | `historico/apps-script-v0.7.0/` | Blobs Git referenciados no corte | Sem migração de dados reais |

## Gates e bloqueios
Revisão, CI, PR, merge e deploy são etapas separadas. A integração Google OAuth foi testada pelo responsável, mas **não há prova de política do aplicativo Access**. Não abrir domínio até configurar Allow-list de contas Google autorizadas e negar caminhos alternativos. A nova aplicação não possui D1/R2 nem regras financeiras.

## Próxima ação possível
Conferir diff/CI, obter aceite de integração; configurar Access para `licita.lunaris.dev.br`; publicar o Worker e testar login autorizado/negado. Migração do financeiro fica para rodadas futuras.

## Fontes
[Rodadas](contexto/RODADAS.md) · [Pendências](contexto/PENDENCIAS.md) · [Deploy](docs/DEPLOY_CLOUDFLARE.md). O SHA de introdução deste STATUS é recuperável pelo Git; não inventar SHA autorreferente.
