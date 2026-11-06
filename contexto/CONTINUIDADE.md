# Continuidade — Licita

## Entrada
Abrir AGENTS, START_HERE e STATUS; conferir HEAD/PR e CI. Revisar o [guia de deploy](../docs/DEPLOY_CLOUDFLARE.md) e [pendências](PENDENCIAS.md).

## Estado observado
A PR #1 foi integrada à `main` em `fe4af3e8885547dec63e7fdef1987e7d30cf259e`; CI de `main` aprovada em [run 42284586322](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42284586322). Worker `lunaris-licita`, config na raiz, interface em `web/`, histórico Apps Script sob `historico/apps-script-v0.7.0/`. Nenhum D1/R2. Não importar código legado para o bundle. Em 06/11/2026 o responsável apresentou capturas: build/deploy Cloudflare em verde, domínio `licita.lunaris.dev.br` vinculado, página exibida após login autorizado e `That account does not have access` para conta não autorizada. Detalhes e limites na [rodada 003](rodadas/LICITA-ROD-20261106-003-smoke-access.md). A revisão exata implantada não foi capturada.

## Proposta de banco em elaboração
A [proposta de modelo D1/R2](../docs/architecture/PROPOSTA_MODELO_D1_R2_V0_1.md) está em revisão numa branch de desenho. Não há DDL executável nem tabelas criadas. **Um D1 de homologação vazio chamado `lunaris-licita-hml` foi criado pelo responsável** (captura de 06/11/2026, 0 tabelas, 0 consultas, 0 linhas lidas/escritas); sem evidência de binding com Worker. Ver [rodada de registro](rodadas/LICITA-ROD-20261106-008-d1-hml-vazio.md). A [rodada de desenho](rodadas/LICITA-ROD-20261106-006-proposta-modelo-d1-r2.md) separa dados observados do legado, propostas e decisões humanas em aberto.

## Requisito irrevogável de continuidade dos dados
O responsável determinou [migração integral como fase final](../docs/migration/PLANO_MIGRACAO_INTEGRAL_LEGADO_V0_1.md), registrada na [rodada de decisão](rodadas/LICITA-ROD-20261106-007-requisito-migracao-integral.md): **todos** os registros e anexos reais do Apps Script/Sheets/Drive devem estar disponíveis no novo app, sem recadastro; execução **somente após o novo sistema estar pronto e homologado**. Preservar origem, IDs e anexos, evitar duplicidade e reconciliar antes do corte. Nesta fase, somente modelagem/planejamento.

## Modelo relacional candidato V1
O desenho de referência para próximo agente é [Modelo candidato V1](../docs/architecture/MODELO_RELACIONAL_CANDIDATO_V1.md), com [mapeamento completo dos 350 campos do código](../docs/architecture/MATRIZ_COBERTURA_LEGADO_V1.md) e [contratos de teste](../docs/architecture/CONTRATOS_TESTES_RELACIONAIS_V1.md). Registros e anexos reais ainda não foram inspecionados. O documento v0.1 é histórico e não deve ser tratado como especificação concorrente. Modelo **não aprovado**; sem migrations executáveis ou tabelas D1. Existem [8 ensaios SQLite locais](../tests/test_modelo_sqlite_v1.py), que passaram na [execução 42296433469](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42296433469); não confundir o protótipo parcial com a DDL completa. Ver [rodada de revisão](rodadas/LICITA-ROD-20261106-009-modelo-relacional-v1.md).

## Trabalho
Verificar `npm run check`, `node tools/verify-context.mjs . context.config.json`, diff e preservação de blob SHA para cada arquivo movido. Não confundir a evidência por capturas da página e do Access com auditoria de segurança. A política `All traffic` e o Google como IdP foram exibidos; substituição do Client Secret confirmada pelo responsável, revogação da versão antiga ainda não comprovada; em 06/11/2026, capturas dos endpoints `/health` e `/api/boletos` exibiram o JSON esperado, sem mostrar o status HTTP (ver [rodada 005](rodadas/LICITA-ROD-20261106-005-smoke-endpoints.md)); conferir 404 efetivo e caminhos alternativos.

## Saída
Prova → rodada → pendências/docs pertinentes → índice → STATUS por último. Falhas devem gerar evento com bloqueio real. Merge da PR #1 realizado mediante autorização humana; revisões futuras exigem prova própria. Access, domínio e testes de login positivo/negativo já foram observados pelo responsável. Faltam gates complementares, inclusive revogação da credencial antiga e confirmação dos códigos HTTP; migração financeira é fase separada.
