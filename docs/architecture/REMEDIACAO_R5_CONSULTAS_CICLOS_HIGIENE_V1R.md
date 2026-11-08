# R5 — Consultas, ciclos, quitações e higiene (DDL V1-R)

- **Rodada:** `LICITA-ROD-20261107-018`.
- **PR:** [#17](https://github.com/caiolunardi/Lunaris_Licita/pull/17), draft, empilhada sobre [R4/PR #16](https://github.com/caiolunardi/Lunaris_Licita/pull/16).
- **Fonte:** [parecer adversarial da PR #11](https://github.com/caiolunardi/Lunaris_Licita/pull/11), N12/N13/N16–N19, A03/A12 parcialmente.
- **Resultado de escopo:** `R5_LOCAL_TESTADA_COM_RESSALVAS`; **não liberar D1 remoto**, inclusive homologação.
- **SHA de origem:** `9b99cf267ef9e9092b2d0500e18686644cddc39f` (R4, PR #16).
- **Provas:** [execução técnica 42376047723](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42376047723) — conferir conclusão e novo SHA do fechamento editorial.
- **Ambientes externos e dados:** `main`, D1 remoto, Worker publicado, R2, Drive, Sheets e Apps Script: nenhuma operação de escrita nesta rodada.

## Mudanças verificáveis

| Achado | Remediação implementada | Compatibilidade e limite |
| --- | --- | --- |
| N12 — situação de títulos | `v_titulos_situacao` passa a expor `origem_dado`, `conferencia`, `pago_legado_status`; `PENDENTE_CONFERENCIA` e `INCONSISTENTE` não são tratados como `ABERTO` ou `PAGO` confiáveis; `PAGO_LEGADO_SEM_BAIXA` mantém alegação histórica, inclusive após desfazimento, sem inventar dinheiro | `LEGADO` pago não equivale automaticamente a crédito bancário. `NATIVO` válido mantém `ABERTO`/`PAGO`; cancelamento permanece lógico |
| N13 — saldo de parcela | `v_contas_receber_saldos` expõe `cancelada`; estado `CANCELADA` e `saldo_cent=NULL` impedem soma fictícia de cobrança já substituída | Créditos existentes continuam visíveis como **evidência**, não como saldo do cancelado; eventos históricos incompletos continuam pendentes |
| N16 / A12 — novo ciclo | Guardas de inserção/reabertura exigem instante ISO UTC real, fechamento posterior à última reabertura e motivo de reabertura; reabertura NATIVO requer autoria textual | Origem LEGADO com instante impossível deve ir à quarentena do importador, nunca provocar projeção temporal válida; relógio e autorização real dependem do Worker |
| N17 — baixas | Uma única `QUITACAO` administrativa ativa por título em **toda origem**; `DESFAZIMENTO` NATIVO/validado exige justificativa | Segunda quitação LEGADO ativa é recusada na tabela operacional; importador deverá preservar a linha bruta em quarentena, sem descartar ou fabricar desfazimento |
| N18 — higiene | FORNECEDOR novo/conferido não aceita atributos de DIVERSO; cancelamento NATIVO/validado de título/parcela exige motivo; reativação silenciosa é recusada; reabertura histórica exige motivo | LEGADO pendente pode preservar campos sujos sem passar a VALIDADO. Reativação legítima futura requer operação e trilha auditadas pelo Worker |
| N19 / A03 — documento | `VERIFICADO` exige operação com ator rastreável no registro; evento `VERIFICAR_ESTADO` guarda `ator_id`/`ator_original`; perda da última cópia cria evento explicitamente automático, sem atribuir ao antigo revisor | Hash/tamanho reais e autenticidade do ator não são prováveis só pela DDL. `VERIFICADO` pode degradar a `INCONSISTENTE` quando a última cópia é perdida |

## Migrations e descoberta durante os testes

- `0001_ddl_v1.sql`: **ajuste mínimo de CHECK temporal** em `licitacao_encerramentos`, substituindo comparação lexicográfica de `reaberta_em >= encerrada_em` por `julianday(reaberta_em)>julianday(encerrada_em)`. O valor `2026-01-01T10:00:00.500Z` é posterior a `2026-01-01T10:00:00Z`, mas a comparação textual anterior rejeitava esse caso válido. Alteração do bootstrap permitida somente porque nenhuma `0001` foi aplicada ao D1 remoto; não fazer alterações históricas em ambiente já aplicado.
- `0002_ddl_v1r_r4.sql`: guardas R4 preservadas sem modificação.
- `0003_ddl_v1r_r5.sql`: 2 views recriadas, 2 triggers substituídos, guardas adicionais de ciclos, cancelamentos, quitações e autoria. Execução **em sequência 0001→0002→0003** no mesmo SQLite/D1 local descartável. Nova migration contém somente DDL sem importação ou dados reais.
- Datas de ciclo suportam `YYYY-MM-DDTHH:MM:SSZ` e `YYYY-MM-DDTHH:MM:SS.sssZ`, calendário civil válido; comparações de instantes utilizam `julianday`. O Worker deve escolher representação canônica e não aceitar datas injetadas como comprovação de retenção.

## Provas de escopo e efeitos preservados

- `tests/test_ddl_v1_r5_consultas_ciclos.py`: **30 cenários positivos e negativos** para seis achados (incluindo milissegundos e autoria de evento automático).
- `DdlBase` executa as três migrations; suites anteriores foram mantidas e fixtures **legítimas** de cancelamento, desfazimento, reabertura e verificação documental receberam motivo/autor/operação explícitos. Não houve exclusão de testes para obter CI verde.
- Totais esperados do esquema local: **40 tabelas, 49 índices, 186 triggers, 3 views**; **239 testes SQLite** (209 prévios + 30 R5), além de Node/contexto e smoke Wrangler local.
- Casos positivos preservados: boleto FORNECEDOR avulso sem compra; DIVERSO recorrente sem PDF; histórico com valor/data desconhecidos; NF anterior à entrega; parcela substituída; crédito histórico pendente; revisões de atestado; pagamento de valor efetivo diferente do nominal; versão documental e janela R2/Drive.
- A [CI 42375534038](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42375534038) e execuções seguintes identificaram fixtures antigas sem motivo/versão e a antiga comparação textual; esses achados foram **corrigidos com rastreabilidade**, não suprimidos.

## Limites / gate seguinte

Esta R5 **não resolve os 58 contratos funcionais de Worker**, nem W1–W7, somatórios/concorrência, CAS, idempotência externa, recebimentos em condições adversas, autenticação real de importador LEGADO, verificação de bytes R2/Drive, restauração do backup, temporalidade completa de 24 meses + 30 dias e estado do Cloudflare Workers Builds. Invariantes de origem precisam ser revalidadas por um agente independente após a R7.

**Próximo escopo:** R6 para portas de extensão Órbita/PNCP sem contaminar o domínio; R7 para integração Worker e concorrência. Após R7, reauditoria independente do conjunto consolidado e autorização humana explícita para qualquer D1 remoto. Dados/anexos reais do Apps Script/Sheets/Drive serão migrados integralmente somente após app completo e homologado.
