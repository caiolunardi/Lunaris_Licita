# Handoff — A1 preparada, aguardando pré-requisitos externos

**09/11/2026 | Branch:** `prep/a1-hml-20261109` ([PR privada #38](https://github.com/caiolunardi/Lunaris_Licita/pull/38), draft; base `a0-consolidacao-20261109`, PR privada #37 ainda draft). **A0:** rodada 038 encerrada com aceite humano limitado à consolidação.

## Leitura obrigatória

- [Plano detalhado e gates A1](../docs/operations/R7_E5_A1_PREPARACAO_HML_20261109.md)
- [Runbook de A1](../docs/operations/R7_E5_A1_HML_RUNBOOK_V1.md)
- [Matriz A1](../docs/operations/R7_E5_A1_TEST_MATRIX_V1.md)
- [ADR A1](../docs/architecture/ADR_R7_E5_A1_RUNTIME_HML_V1.md)
- [Handoff A0](HANDOFF_A0_A1_20261109.md)
- [Política de promoção laboratório público→privado](../docs/operations/PROMOCAO_LAB_PUBLICO_PARA_PRIVADO.md)

## Situação

Candidato A1 F1/F2 existe e passou em testes sintéticos da CI pública (PR #12, 507/507 globais). O código não está implantado em Cloudflare HML por esta rodada. O Worker HML versão repositório continua fail-closed `web/src/hml/index.mjs` (503). Hostname, Access All traffic, aplicação/audience Access HML, binding D1 HML, snapshot e rollback operacional **não foram inspecionados remotamente nesta rodada**.

## Instrução de retomada

Primeiro conferir Git/PR/SHAs e o estado do Context. Preparar evidências G0–G6 sem publicar nada. NÃO transferir contexto privado ao público. O operador precisa aprovar mudança HML remota por autorização específica. Até lá nenhuma alteração em Workers/Access/D1/R2 remotos, ID real de recurso no Git, migration, deploy ou onboarding de usuários reais.

A1 não encerra E5/E6. A2 remota depende de A1 remota aprovada. 
## Correção de retomada — provas anteriores recuperadas

A leitura da rodada 020 recuperou Access HML All traffic / login Google / Allow e Block reais, D1 HML 0013/49 tabelas/FK/quick_check OK e canário read-only com rollback 503, R2 privado put/get/SHA/delete com cleanup e rollback. **Não pedir repetição dessas provas**; registrar como pré-requisitos históricos. Próximo: G3/G4 configurar identidade e variáveis de runtime **somente HML**, validar audiência JWT da app que protege o hostname; as evidências são históricas e não substituem A1 E2E. Antes de primeira mutação no D1, preparar snapshot/restore. 

## Atualização do backup pré-bootstrap (09/11/2026 local)

O arquivo exportado local `.wrangler/a1-prebootstrap.sql` foi verificado no Windows: 206233 bytes, SHA256 `74E8A2A74490EA1541B2D93CCCD8E10CBA8B5355036595407FB19FC0E3182B4C`; restauração em Node SQLite em memória: `SHA256_OK=true`, 49 tabelas, `quick_check=ok`, 0 violações FK, `BACKUP_LOCAL_VALIDADO`. Não instalar Python; o ensaio com Python não chegou a executar. A1 backup local validado, mas **segunda cópia protegida fora do mesmo disco não comprovada** e restore Cloudflare D1 remoto não testado. Antes de mutações/bootstrap sintético, assegurar cópia independente. Depois avançar a manifesto de deploy HML exclusivamente, `keep_vars`, AUD/issuer e rollback 503; jamais implantar na `main` visual.
