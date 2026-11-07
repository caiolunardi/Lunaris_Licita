# Licita — STATUS

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Corte:** `2026-11-06`
- **Fuso do corte:** America/Sao_Paulo
- **Código-base referenciado:** `3f93422aa8fa033041ffe3c69fccef1bd661f66e` (`main`, observado antes desta rodada; **SHA exato do deploy Cloudflare não comprovado**).
- **Estado editorial:** `PARCIAL` — implantação inicial e controle positivo/negativo de login observados por capturas do responsável em 06/11/2026; CI anterior verde. Responsável confirmou **substituição do Client Secret OAuth**; revogação da chave anterior não comprovada. Versão exata implantada não comprovada; retornos JSON de `/health` e `/api/boletos` observados em capturas do responsável, mas códigos HTTP não exibidos.
- **Última rodada reconhecida:** `LICITA-ROD-20261106-012`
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
A [PR #1](https://github.com/caiolunardi/Lunaris_Licita/pull/1) foi integrada no commit `fe4af3e8885547dec63e7fdef1987e7d30cf259e`. A CI da `main` [run 42284586322](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42284586322) concluiu com sucesso; revisão independente e `wrangler deploy --dry-run` não foram executados nesta rodada. Deploy e autorização continuam etapas separadas. A [rodada 003](contexto/rodadas/LICITA-ROD-20261106-003-smoke-access.md) registra deployment pelo GitHub, custom domain e duas capturas de login: acesso permitido e negado. A política de Access está aplicada no escopo `All traffic`, segundo captura do responsável, com Google e Allow de e-mails específicos. Não houve validação independente do vínculo da versão implantada, dos códigos HTTP da API nem da revogação da credencial antiga (substituição confirmada pelo responsável na rodada 004). O responsável demonstrou as respostas JSON de `/health` e `/api/boletos` na [rodada 005](contexto/rodadas/LICITA-ROD-20261106-005-smoke-endpoints.md). A nova aplicação não possui D1/R2 nem regras financeiras.

## Arquitetura e DDL V1 (ainda sem deploy)

Existe [modelo relacional candidato v1](docs/architecture/MODELO_RELACIONAL_CANDIDATO_V1.md), com [matriz integral de 350 campos](docs/architecture/MATRIZ_COBERTURA_LEGADO_V1.md), [43 contratos negativos + 15 positivos especificados](docs/architecture/CONTRATOS_TESTES_RELACIONAIS_V1.md) e a [DDL V1 SQLite STRICT](docs/architecture/DDL_V1_VALIDACAO_LOCAL.md): **39 tabelas, 47 índices explícitos, 17 triggers e 3 views**. A PR #7 entregou **84 testes SQLite locais aprovados** e smoke em Wrangler D1 local com **39 tabelas do Licita**, demonstrado na [execução 42302094733](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42302094733). **É SQL versionado e testado apenas localmente: não foi homologado para produção nem aplicado ao D1 remoto.** A [v0.1](docs/architecture/PROPOSTA_MODELO_D1_R2_V0_1.md) permanece como histórico de proposta inicial; decisões de produto pendentes. **Decisão de produto confirmada:** [migração integral de todos os registros e anexos do Apps Script/Sheets/Drive como última fase operacional](docs/migration/PLANO_MIGRACAO_INTEGRAL_LEGADO_V0_1.md), somente depois de o app novo estar pronto e homologado; nenhum recadastro de usuário, nenhuma omissão silenciosa. A modelagem antecipa a compatibilidade, mas a execução é futura. **Existe apenas um D1 de homologação vazio** (`lunaris-licita-hml`), criado pelo responsável e apresentado em captura (0 tabelas, 0 consultas). Não houve migração de dados, criação de tabelas ou R2 comprovada, nem alteração do Worker de produção nesta rodada. [Registro](contexto/rodadas/LICITA-ROD-20261106-008-d1-hml-vazio.md).

## Auditoria adversarial e remediação (sem deploy)
A [PR #8](https://github.com/caiolunardi/Lunaris_Licita/pull/8) demonstrou 12 falhas de integridade na DDL anterior (3 bloqueantes). A [PR #9](https://github.com/caiolunardi/Lunaris_Licita/pull/9), **não integrada**, preserva boleto FORNECEDOR sem compra e contas DIVERSO recorrentes sem boleto, mas rejeita compra inválida quando informada. O [contrato V1-R](docs/architecture/CONTRATO_NEGOCIO_V1_R.md) e a [remediação](docs/architecture/REMEDIACAO_AUDITORIA_DDL_V1_R.md) registram **39 tabelas, 47 índices, 36 triggers e 3 views**, com **101 testes SQLite locais aprovados** e smoke Wrangler D1 local na [execução 42311006484](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42311006484). **Sem auditoria independente de segunda IA/pessoa, sem D1 remoto, sem Worker financeiro implementado, sem migração e sem deploy.** Pronto para reauditoria, não pronto para D1 remoto.

## Direção de produto: núcleo primeiro, extensível ao Órbita (rodada 012)

O responsável decidiu priorizar a conclusão do núcleo Apps Script→Cloudflare, incorporando **arquitetura e interfaces de extensão** do Órbita, sem portar o Next.js/Supabase inteiro nem adiantar Radar, Vigia ou Gabi na implementação. A [matriz Órbita→núcleo](docs/architecture/CONVERGENCIA_ORBITA_NUCLEO_V1.md) e o [plano de execução N0–N6](docs/roadmap/EXECUCAO_NUCLEO_V1.md) mapeiam PNCP, Agenda, Precificação V2, Gabi e documentos. O plano confirma: compra vinculada é opcional para boleto avulso; só vínculos reais e confirmados; R2 primeiro, Drive depois; **migração de todas as planilhas/anexos apenas como última fase**. Esta PR é **somente documentação**, mantém a migration da PR #9 **intocada**, sem implantação remota nem reauditoria nova. Próximo gate continua sendo reauditoria independente da DDL, seguida de Worker seguro/testado em D1 local.

## Próximos gates da DDL
A DDL remediada foi **validada localmente**. O próximo gate é a **reauditoria independente por outro revisor**, com análise de FK composta, guardas de recebimentos/estornos, compatibilidade com dados históricos e execução dos 58 **contratos funcionais** conforme o backend for desenvolvido. Os 101 testes SQL físicos e de regressão aprovados **não equivalem** à execução integral desses 58 casos. Em seguida, implementar regras de domínio do Worker com transações e autorização, fazer testes de concorrência, R2/Drive e só então deliberar sobre aplicação autorizada no D1 de homologação. **Migração integral real permanece última fase após o aplicativo completo.**

## Próxima ação possível
Confirmar a revogação da credencial OAuth anterior, cuja substituição foi declarada pelo responsável; conferir status HTTP da resposta `/api/boletos`, identificar o SHA exato implantado e confirmar bloqueio de URLs alternativas. Com esses gates documentados, planejar a migração do modelo de dados e anexos em rodadas futuras.

## Fontes
[rodada 012 — convergência Órbita](contexto/rodadas/LICITA-ROD-20261106-012-convergencia-orbita.md) · [rodada de remediação V1-R](contexto/rodadas/LICITA-ROD-20261106-011-remediacao-ddl.md) · [rodada de DDL V1](contexto/rodadas/LICITA-ROD-20261106-010-ddl-v1-local.md) · [rodada do modelo v1](contexto/rodadas/LICITA-ROD-20261106-009-modelo-relacional-v1.md) · [Registro dos endpoints](contexto/rodadas/LICITA-ROD-20261106-005-smoke-endpoints.md) · [Registro da substituição OAuth](contexto/rodadas/LICITA-ROD-20261106-004-confirmacao-oauth.md) · [Registro do smoke de acesso](contexto/rodadas/LICITA-ROD-20261106-003-smoke-access.md) · [Registro do merge e CI](contexto/rodadas/LICITA-ROD-20261106-002-merge-ci.md) · [Rodadas](contexto/RODADAS.md) · [Pendências](contexto/PENDENCIAS.md) · [Deploy](docs/DEPLOY_CLOUDFLARE.md). O SHA de introdução deste STATUS é recuperável pelo Git; não inventar SHA autorreferente.
