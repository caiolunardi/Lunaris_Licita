# Índice de rodadas — Licita

| ID | Assunto | Estado na criação | Evidência |
| --- | --- | --- | --- |
| [LICITA-ROD-20261106-001](rodadas/LICITA-ROD-20261106-001-bootstrap.md) | Bootstrap Worker e preservação de legado | EM_EXECUCAO | SHA-base `bb494f88d55224b294c3eeacef1848be5a2f5664` |

| [LICITA-ROD-20261106-002](rodadas/LICITA-ROD-20261106-002-merge-ci.md) | Integração PR #1 e CI da main | ENCERRADA (registro de evento) | Commit `fe4af3e8885547dec63e7fdef1987e7d30cf259e`; CI `42284586322` |

| [LICITA-ROD-20261106-003](rodadas/LICITA-ROD-20261106-003-smoke-access.md) | Cloudflare, domínio e autenticação positiva/negativa | RELATORIO_RECEBIDO | Capturas fornecidas pelo responsável em 06/11/2026, não versionadas |

| [LICITA-ROD-20261106-004](rodadas/LICITA-ROD-20261106-004-confirmacao-oauth.md) | Confirmação humana de substituição do segredo OAuth | RELATORIO_RECEBIDO | Declaração expressa do responsável em conversa, sem prova de revogação |

| [LICITA-ROD-20261106-005](rodadas/LICITA-ROD-20261106-005-smoke-endpoints.md) | Smoke de respostas de endpoints na aplicação publicada | RELATORIO_RECEBIDO | Duas capturas do responsável com JSON; códigos HTTP não exibidos |

| [LICITA-ROD-20261106-006](rodadas/LICITA-ROD-20261106-006-proposta-modelo-d1-r2.md) | Proposta lógica D1/R2 com temporalidade 24 meses | PREPARADA | [Modelo v0.1](../docs/architecture/PROPOSTA_MODELO_D1_R2_V0_1.md) — aguardando revisão |

| [LICITA-ROD-20261106-007](rodadas/LICITA-ROD-20261106-007-requisito-migracao-integral.md) | Decisão: migrar integralmente dados/anexos do legado somente na fase final | RELATORIO_RECEBIDO | [Plano de migração integral](../docs/migration/PLANO_MIGRACAO_INTEGRAL_LEGADO_V0_1.md) — execução futura |

| [LICITA-ROD-20261106-008](rodadas/LICITA-ROD-20261106-008-d1-hml-vazio.md) | Banco D1 de homologação criado vazio pelo responsável | RELATORIO_RECEBIDO | Captura com 0 tabelas/consultas e nenhum registro de produção |

| [LICITA-ROD-20261106-009](rodadas/LICITA-ROD-20261106-009-modelo-relacional-v1.md) | Modelo relacional candidato V1, cobertura de 350 campos e contratos de integridade | PREPARADA | [Modelo](../docs/architecture/MODELO_RELACIONAL_CANDIDATO_V1.md), [Matriz](../docs/architecture/MATRIZ_COBERTURA_LEGADO_V1.md), [Testes](../docs/architecture/CONTRATOS_TESTES_RELACIONAIS_V1.md) |

| [LICITA-ROD-20261106-010](rodadas/LICITA-ROD-20261106-010-ddl-v1-local.md) | DDL física V1 no SQLite/ D1 local, testes 84/84 e matriz 350/350 | PREPARADA | [evidências locais](../docs/architecture/DDL_V1_VALIDACAO_LOCAL.md) · [PR de implementação](https://github.com/caiolunardi/Lunaris_Licita/pull/7) |

| [LICITA-ROD-20261106-011](rodadas/LICITA-ROD-20261106-011-remediacao-ddl.md) | Contrato histórico de boletos e remediação dos 12 achados de DDL | PREPARADA | [Contrato V1-R](../docs/architecture/CONTRATO_NEGOCIO_V1_R.md) · [Regressões](../docs/architecture/REMEDIACAO_AUDITORIA_DDL_V1_R.md) · [PR #9](https://github.com/caiolunardi/Lunaris_Licita/pull/9) |

| [LICITA-ROD-20261107-013](rodadas/LICITA-ROD-20261107-013-reauditoria-externa.md) | Recepção de parecer externo reprovando PR #9 e planejamento de remediação | RELATORIO_RECEBIDO_COM_BLOQUEIO | [parecer integral](../docs/auditorias/PARECER_REAUDITORIA_EXTERNA_DDL_V1R_PR9_1554b5e.md) · [evidências](../docs/auditorias/MANIFESTO_PROVAS_DDL_V1R_1554b5e.md) · [plano de correção](../docs/auditorias/PLANO_CORRECAO_REAUDITORIA_DDL_V1R_20261107.md) |

Transições posteriores são eventos novos, não edições retroativas de estados históricos.
