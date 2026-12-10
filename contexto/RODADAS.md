# Índice de rodadas — Licita

| ID | Assunto | Estado registrado | Evidência |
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

| [LICITA-ROD-20261106-012](https://github.com/caiolunardi/Lunaris_Licita/pull/10) | Decisão de convergência Órbita (branch documental paralela) | PREPARADA | [PR #10](https://github.com/caiolunardi/Lunaris_Licita/pull/10), não presente neste ramo |
| [LICITA-ROD-20261107-013](https://github.com/caiolunardi/Lunaris_Licita/pull/11) | Parecer externo da PR #9 reprovada (branch de auditoria paralela) | BLOQUEADA | [PR #11](https://github.com/caiolunardi/Lunaris_Licita/pull/11) |
| [LICITA-ROD-20261107-014](rodadas/LICITA-ROD-20261107-014-remediacao-r1-documentos.md) | R1: documentos e retenção; 122 testes SQLite + D1 local | PREPARADA | [relatório R1](../docs/architecture/REMEDIACAO_R1_DOCUMENTOS_V1R.md) · [PR #12](https://github.com/caiolunardi/Lunaris_Licita/pull/12) |

| [LICITA-ROD-20261107-015](rodadas/LICITA-ROD-20261107-015-remediacao-r2-fidelidade-legado.md) | R2: N01/N02/N14, parcelas substituídas, títulos cancelados e conciliação aditiva | PREPARADA | [relatório R2](../docs/architecture/REMEDIACAO_R2_FIDELIDADE_LEGADO_V1R.md) · [PR #13](https://github.com/caiolunardi/Lunaris_Licita/pull/13) |

| [LICITA-ROD-20261107-016](rodadas/LICITA-ROD-20261107-016-remediacao-r3-integridade-nativa.md) | R3: N03, N15 e A08 parcial, guardas de NATIVO e regressão parental | PREPARADA | [relatório R3](../docs/architecture/REMEDIACAO_R3_INTEGRIDADE_NATIVA_V1R.md) · [PR #15](https://github.com/caiolunardi/Lunaris_Licita/pull/15) |

Transições posteriores são eventos novos, não edições retroativas de estados históricos.

| [LICITA-ROD-20261107-017](rodadas/LICITA-ROD-20261107-017-remediacao-r4-propriedade-proveniencia.md) | R4: N07–N11, isolamento, origem e histórico financeiro | PREPARADA | [relatório R4](../docs/architecture/REMEDIACAO_R4_PROPRIEDADE_PROVENIENCIA_V1R.md) · [PR #16](https://github.com/caiolunardi/Lunaris_Licita/pull/16) · [execução 42373660712](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42373660712) |

| [LICITA-ROD-20261107-018](rodadas/LICITA-ROD-20261107-018-remediacao-r5-consultas-ciclos.md) | R5: N12/N13/N16–N19, consultas financeiras, ciclos e autoria documental | PREPARADA | [relatório R5](../docs/architecture/REMEDIACAO_R5_CONSULTAS_CICLOS_HIGIENE_V1R.md) · [PR #17](https://github.com/caiolunardi/Lunaris_Licita/pull/17) · [execução técnica](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42376047723) |

| [LICITA-ROD-20261107-019](rodadas/LICITA-ROD-20261107-019-remediacao-r6-portas-extensao.md) | R6: portas aditivas Órbita/PNCP, identidade externa, snapshots, anexos tipados | PREPARADA | [relatório R6](../docs/architecture/REMEDIACAO_R6_PORTAS_EXTENSAO_V1R.md) · [PR #18](https://github.com/caiolunardi/Lunaris_Licita/pull/18) · [execução técnica 42377469553](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42377469553) |

| [LICITA-ROD-20261107-020](rodadas/LICITA-ROD-20261107-020-r7-fundacao-worker-parcial.md) | R7 E2/E3/E4 locais concluídas no escopo delimitado: IAM e arquivamento com backup/teste, 0 E2E real; E5 local aprovada + D1 HML planejado offline, HML remota ainda não inspecionada; E6 final não iniciada, R7 aberta | PREPARADA | [fechamento E2](../docs/architecture/ENCERRAMENTO_R7_ETAPA2_LOCAL_58_CONTRATOS.md) · [relatório E3](../docs/architecture/REMEDIACAO_R7_ETAPA3_IAM_LOCAL.md) · [CI da E3: execução 42412122405](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42412122405) · [relatório E4](../docs/architecture/REMEDIACAO_R7_ETAPA4_ARQUIVAMENTO_LOCAL.md) · [relatório E5](../docs/architecture/REMEDIACAO_R7_ETAPA5_INFRA_LOCAL.md) · [PR #19](https://github.com/caiolunardi/Lunaris_Licita/pull/19) |

| [LICITA-ROD-20261108-021](rodadas/LICITA-ROD-20261108-021-plano-frontend-f0-f10.md) | Plano de front-end F0–F10, inventário 36 vistas/~68 componentes, backends por fatia, fontes Órbita e Gabi | PREPARADA (somente documentação) | [Plano](../docs/frontend/PLANO_FRONTEND_F0_F10_V1.md), [matriz](../docs/frontend/MATRIZ_TELAS_COMPONENTES_API_V1.md), [Gabi](../docs/frontend/REUSO_ORBITA_GABI_V1.md) |

| [LICITA-ROD-20261108-022](rodadas/LICITA-ROD-20261108-022-f0-visual.md) | F0 React/Vite isolado, UI responsiva, performance e testes | EM_VALIDACAO (branch apenas) | PR F0 draft, CI e orçamento a conferir |

| [LICITA-ROD-20261108-023](rodadas/LICITA-ROD-20261108-023-f1-identity.md) | F1 identidade JWT, empresas, sessão/ACL local e UI visual | EM_EXECUCAO | [PR #22](https://github.com/caiolunardi/Lunaris_Licita/pull/22), [Workerd local](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42487287565) |

| [LICITA-ROD-20261108-024](rodadas/LICITA-ROD-20261108-024-f2-cadastros.md) | F2 CRUD de órgãos e fornecedores com isolamento D1 e UI React | EM_EXECUCAO | [PR #23](https://github.com/caiolunardi/Lunaris_Licita/pull/23), Workerd/D1 17 cenários |

| [LICITA-ROD-20261108-025](rodadas/LICITA-ROD-20261108-025-f3-finance.md) | F3 contas a pagar, recorrência e prévia mensal sem duplo lançamento | ENCERRADA (implementação local; revisão independente pendente) | [PR #24](https://github.com/caiolunardi/Lunaris_Licita/pull/24), [25/25 Workerd](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42495723271) |
| [LICITA-ROD-20261108-026](rodadas/LICITA-ROD-20261108-026-verificacao-f3.md) | Recuperação do chat, fechamento de CI e handoff F3→F4 | ENCERRADA (checagem de estado e handoff, sem auditoria independente) | [5 CIs verdes em 29759334](https://github.com/caiolunardi/Lunaris_Licita/commit/2975933442da7e8d74592c77c522b2780acb6d34), [handoff](HANDOFF_F3_F4_20261108.md) |
| [LICITA-ROD-20261108-027](rodadas/LICITA-ROD-20261108-027-f4-licitacoes.md) | F4 licitações, itens, ganho parcial, ciclo comercial e documentos tipados em laboratório | ENCERRADA (implementação local; auditoria independente pendente) | [PR #25](https://github.com/caiolunardi/Lunaris_Licita/pull/25), [Workerd 18/18](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42500470189), [testes visuais 20 E2E](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42500470260) |
| [LICITA-ROD-20261108-028](rodadas/LICITA-ROD-20261108-028-f5-empenhos-compras.md) | F5 empenhos/compras, saldo quantitativo e correção do replay fornecedor R7 | ENCERRADA (implementação e regressão locais, auditoria independente pendente) | [PR #26](https://github.com/caiolunardi/Lunaris_Licita/pull/26), [integração F5 21/21](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42504656679), [Chromium 24/24](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42504656779) |

| [LICITA-ROD-20261108-029](rodadas/LICITA-ROD-20261108-029-f6-envios-notas.md) | F6 remessas, entregas, NF/parcelas e reconciliação local | ENCERRADA (validação local, CI documental final a conferir) | [PR #27](https://github.com/caiolunardi/Lunaris_Licita/pull/27) · [decisão F6](../docs/frontend/ADR_F6_ENVIOS_NOTAS_V1.md) |

| [LICITA-ROD-20261108-030](rodadas/LICITA-ROD-20261108-030-f7-caixa-recebimentos.md) | F7 caixa para leigos, recebíveis, crédito/estorno e limite conservador | ENCERRADA (código e testes locais; auditoria independente pendente) | [PR #28](https://github.com/caiolunardi/Lunaris_Licita/pull/28) · [decisão](../docs/frontend/ADR_F7_CAIXA_RECEBIVEIS_USABILIDADE_V1.md) · [handoff](HANDOFF_F7_F8_20261108.md) |

| [LICITA-ROD-20261108-031](rodadas/LICITA-ROD-20261108-031-f8-documentos.md) | F8 biblioteca documental, R2+D1 local, versões, ACL e guarda conservadora | ENCERRADA (implementação local/CI; sem auditoria externa ou usuários reais) | [PR #29](https://github.com/caiolunardi/Lunaris_Licita/pull/29) · [decisão](../docs/frontend/ADR_F8_DOCUMENTOS_ARQUIVO_V1.md) · [handoff](HANDOFF_F8_F9_20261108.md) |

| [LICITA-ROD-20261108-032](rodadas/LICITA-ROD-20261108-032-f9-ferramentas-admin.md) | F9 calculadora/cotações, aviso desativado, IAM/admin, configurações, auditoria e ajuda | ENCERRADA (implementação local; E5/E6/auditoria externa/UX real pendentes) | [PR #30](https://github.com/caiolunardi/Lunaris_Licita/pull/30) · [decisão](../docs/frontend/ADR_F9_FERRAMENTAS_ADMIN_V1.md) · [handoff](HANDOFF_F9_F10_20261108.md) |

| [LICITA-ROD-20261108-033](rodadas/LICITA-ROD-20261108-033-f10-gabi-visual.md) | F10 Gabi read-only, Gemini seguro por secret, preparação de release visual Cloudflare | ENCERRADA (implementação local e gate visual; deploy externo e auditorias pendentes) | [PR #31](https://github.com/caiolunardi/Lunaris_Licita/pull/31) · [decisão](../docs/frontend/ADR_F10_GABI_READONLY_V1.md) · [runbook](../docs/operations/RELEASE_VISUAL_F10_V1.md) |

| [LICITA-ROD-20261108-034](rodadas/LICITA-ROD-20261108-034-e5-preauditoria-migracao.md) | Pré-auditoria E5/E6, inventário Sheets/Drive por leitura e preflight visual-safe | ENCERRADA (levantamento, E5/E6 ainda abertos) | [PR #33](https://github.com/caiolunardi/Lunaris_Licita/pull/33) · [relatório](../docs/auditorias/R7_E5_E6_PREAUDITORIA_OPERACIONAL_V1.md) · [handoff](HANDOFF_E5_A1_20261108.md) |

| [LICITA-ROD-20261108-035](rodadas/LICITA-ROD-20261108-035-e5-a1-identidade-hml.md) | A1 F1/F2 em HML sintético com JWT, tenant, RBAC, CAS e 503 para os demais | ENCERRADA (código/local; remota PENDENTE) | [PR #34](https://github.com/caiolunardi/Lunaris_Licita/pull/34) · [matriz](../docs/operations/R7_E5_A1_TEST_MATRIX_V1.md) · [handoff A1→A2](HANDOFF_E5_A1_A2_20261108.md) |

| [LICITA-ROD-20261108-036](rodadas/LICITA-ROD-20261108-036-e5-a2-financeiro-hml.md) | F3–F7 candidato financeiro A2, isolamento sintético, prova CI não executada | BLOQUEADA (GitHub Actions sem runner; remoto e E5/E6 abertos) | [PR #35](https://github.com/caiolunardi/Lunaris_Licita/pull/35) · [matriz](../docs/operations/R7_E5_A2_TEST_MATRIX_V1.md) · [handoff A3](HANDOFF_E5_A2_A3_20261108.md) |

| [LICITA-ROD-20261108-037](rodadas/LICITA-ROD-20261108-037-e5-a3-documentos-hml.md) | A3.1 F8 HML sintética, código e testes preparados, sem deploy | EM_EXECUCAO (CI pública pós-patch 507/507 PASS; E5/E6 remoto e A3.2 abertos) | [Decisão técnica](../docs/architecture/ADR_R7_E5_A3_DOCUMENTOS_HML_V1.md) · [runbook](../docs/operations/R7_E5_A3_HML_RUNBOOK_V1.md) |

| [LICITA-ROD-20261109-038](rodadas/LICITA-ROD-20261109-038-a0-consolidacao.md) | A0: reconciliar PRs #33–#36 sobre a main atual e consolidar continuidade A1–A6 | ENCERRADA (A0 aceita no escopo; CI 507/507 PASS, contexto privado 0 erros, diff revisado; sem merge/deploy) | main `5d13569d43ec1d9cbdfd3375f71fdf8431d8c7cb` + PR #36 `4dccdd1d554baa001ae32fe9eb53b2893ffa8997` · [handoff A0](HANDOFF_A0_A1_20261109.md) |

| [LICITA-ROD-20261109-039](rodadas/LICITA-ROD-20261109-039-a1-preparacao-hml.md) | A1: preparação de homologação remota IAM/cadastros, gates G0–G6 e rollback 503, sem deploy | PREPARADA (documentação/planejamento; HML remoto pendente) | [plano A1](../docs/operations/R7_E5_A1_PREPARACAO_HML_20261109.md) · [handoff](HANDOFF_A1_HML_PREPARACAO_20261109.md) |

| [LICITA-ROD-20261110-040](rodadas/LICITA-ROD-20261110-040-a1-ui-funcional-hml.md) | A1: integrar UI React F1/F2, JWT/API/ASSETS e D1 HML sintética, preflight/rollback/gerador de bootstrap offline | EM_EXECUCAO (8/8 Node + 50/50 Vitest, typecheck/build LAB PASS; build HML, dry-run e homologação remota PENDENTES) | [runbook A1 UI](../docs/operations/A1_F1_F2_HML_DEPLOY_CONTROLE_V1.md) · [handoff](HANDOFF_A1_UI_HML_20261110.md) · [PR #39](https://github.com/caiolunardi/Lunaris_Licita/pull/39) |

| [LICITA-ROD-20261110-041](rodadas/LICITA-ROD-20261110-041-a2-ui-financeiro-hml.md) | A2: integrar React financeiro F3–F7 ao Worker HML sintético, sem publicar | EM_EXECUCAO (CI pública no SHA candidato aprovada; promoção privada em branch, remoto não publicado) | [PR público #13](https://github.com/caiolunardi/Lunaris_Licita_Public/pull/13) · [handoff](HANDOFF_A2_UI_HML_20261110.md) |

| [LICITA-ROD-20261110-042](rodadas/LICITA-ROD-20261110-042-entrega-continua-main-producao.md) | Mandato de entrega contínua: interface visual para main/produção; auditoria geral somente ao final | ENCERRADA (diretriz formalizada; sem alterar app/deploy) | [política](../docs/operations/POLITICA_ENTREGA_CONTINUA_MAIN_PRODUCAO.md) · [PR #41 integrado](https://github.com/caiolunardi/Lunaris_Licita/pull/41) |

| [LICITA-ROD-20261110-043](rodadas/LICITA-ROD-20261110-043-integracao-funcional-producao.md) | Runtime produtivo F1–F7 em main, backend existente com D1/Access ainda não conectados | EM_EXECUCAO (código integrado; deploy/D1 real pendentes) | [integração F1–F7](../docs/operations/INTEGRACAO_FUNCIONAL_F1_F7_PRODUCAO.md) |

| [LICITA-ROD-20261110-044](rodadas/LICITA-ROD-20261110-044-setup-d1-prod.md) | Preparação do D1 de produção, endpoint Access para primeiro ADMIN, bootstrap SQL offline | EM_EXECUCAO (código na main; UUID D1 prod, migrations e configuração remota pendentes) | [procedimento](../docs/operations/ATIVACAO_D1_PRODUCAO_V1.md) |

| [LICITA-ROD-20261111-045](rodadas/LICITA-ROD-20261111-045-d1-prod-binding.md) | D1 produtivo exclusivo criado e vinculado ao Worker na main; schema ainda pendente | EM_EXECUCAO (binding pronto, migrations e ADMIN pendentes) | [Runbook](../docs/operations/ATIVACAO_D1_PRODUCAO_V1.md) · commit `9003cdfc` |

| [LICITA-ROD-20261111-046](rodadas/LICITA-ROD-20261111-046-migrations-producao.md) | Banco D1 prod recebeu as 13 migrations; git pull local bloqueado por wrangler alterado | EM_EXECUCAO (schema concluído conforme console; ADMIN e deploy funcional pendentes) | [procedimento de ativação](../docs/operations/ATIVACAO_D1_PRODUCAO_V1.md) |

| [LICITA-ROD-20261111-047](rodadas/LICITA-ROD-20261111-047-schema-verificado-plano-funcional.md) | D1 PROD 49 tabelas, empresas/usuários/vínculos zerados, git sincronizado e 8 entregas funcionais até conclusão | ENCERRADA (evidência registrada; ativação funcional em andamento) | [Plano e evidência](rodadas/LICITA-ROD-20261111-047-schema-verificado-plano-funcional.md) |

| [LICITA-ROD-20261111-048](rodadas/LICITA-ROD-20261111-048-f1f2-preparacao-operacional.md) | F1/F2: health produtivo, identidade sem fixtures, cadastros D1 e gates históricos corrigidos | EM_EXECUCAO (código em main; deploy/Access/primeiro ADMIN e cadastro real pendentes) | [runbook](../docs/operations/ATIVACAO_D1_PRODUCAO_V1.md) |

| [LICITA-ROD-20261111-049](rodadas/LICITA-ROD-20261111-049-build-deploy-sem-alvo.md) | Build/UI OK e upload do Worker com DB produtivo; Wrangler indica "No targets deployed" | EM_EXECUCAO (URL /health não confirmada; ADMIN pendente) | [Evidência e próximo diagnóstico](rodadas/LICITA-ROD-20261111-049-build-deploy-sem-alvo.md) |

| [LICITA-ROD-20261111-050](rodadas/LICITA-ROD-20261111-050-health-prod-confirmado.md) | Screenshot /health confirma Worker atualizado e 49 tabelas D1 no domínio; Access/ADMIN ausentes | EM_EXECUCAO (F1/F2 não operacionais sem JWT e bootstrap) | [JSON confirmado e próxima ação](rodadas/LICITA-ROD-20261111-050-health-prod-confirmado.md) |

| [LICITA-ROD-20261111-051](rodadas/LICITA-ROD-20261111-051-secrets-access-ausentes.md) | Wrangler secret list retornou []; faltam ACCESS_TEAM_DOMAIN e ACCESS_AUD em PROD | EM_EXECUCAO (Access JWT e ADMIN ainda pendentes) | [Procedimento sem divulgar valores](rodadas/LICITA-ROD-20261111-051-secrets-access-ausentes.md) |

| [LICITA-ROD-20261111-052](rodadas/LICITA-ROD-20261111-052-secrets-access-configurados.md) | ACCESS_TEAM_DOMAIN e ACCESS_AUD cadastrados no Worker PROD; JWT ainda não comprovado | EM_EXECUCAO (health/identity/primeiro ADMIN pendentes) | [Registro de secrets e próximo teste](rodadas/LICITA-ROD-20261111-052-secrets-access-configurados.md) |

| [LICITA-ROD-20261111-053](rodadas/LICITA-ROD-20261111-053-health-missing-e-query-de-identidade.md) | /health Access missing após secret put; identity retornou 404 pela query utm_source acrescentada | EM_EXECUCAO (diagnóstico de versão ativa e JWT sem query) | [registro da evidência](rodadas/LICITA-ROD-20261111-053-health-missing-e-query-de-identidade.md) |

| [LICITA-ROD-20261111-054](rodadas/LICITA-ROD-20261111-054-access-not-configured-diagnostico.md) | URL identity sem tracking confirma access_not_configured; possíveis formato/team domain ou versão sem secrets | EM_EXECUCAO (deployments status pendente) | [diagnóstico literal do código](rodadas/LICITA-ROD-20261111-054-access-not-configured-diagnostico.md) |

| [LICITA-ROD-20261111-055](rodadas/LICITA-ROD-20261111-055-deployment-status-access.md) | Deploy ativo 100% confirmado após secrets; health continua Access missing | EM_EXECUCAO (checar formato de ACCESS_TEAM_DOMAIN) | [evidência e próximo passo](rodadas/LICITA-ROD-20261111-055-deployment-status-access.md) |

| [LICITA-ROD-20261111-056](rodadas/LICITA-ROD-20261111-056-health-access-presente.md) | Health confirma Access presente e esquema D1 instalado; ADMIN/JWT pendentes | EM_EXECUCAO (próximo: identidade verificada sem query) | [evidência e sequência](rodadas/LICITA-ROD-20261111-056-health-access-presente.md) |

| [LICITA-ROD-20261111-057](rodadas/LICITA-ROD-20261111-057-jwks-unavailable-prod.md) | JWT presente e Access configurado, mas Worker não obtém JWKS público | EM_EXECUCAO (testar endpoint público certs no navegador) | [diagnóstico sem bypass](rodadas/LICITA-ROD-20261111-057-jwks-unavailable-prod.md) |

| [LICITA-ROD-20261111-058](rodadas/LICITA-ROD-20261111-058-jwks-egress-diagnostico.md) | Certificados JWKS acessíveis no navegador; diagnóstico de egress/HTTP sem dados sensíveis adicionado ao F1 PROD | EM_EXECUCAO (teste e deploy pendentes) | [rodada e comandos](rodadas/LICITA-ROD-20261111-058-jwks-egress-diagnostico.md) |

| [LICITA-ROD-20261111-059](rodadas/LICITA-ROD-20261111-059-fix-workerd-redirect-jwks.md) | Causa raiz JWKS: Workerd não suporta redirect:error; corrigido para manual, mantém RS256 e nega 3xx | EM_EXECUCAO (testes novos/deploy pendentes) | [código, evidência e continuidade](rodadas/LICITA-ROD-20261111-059-fix-workerd-redirect-jwks.md) |

| [LICITA-ROD-20261111-060](rodadas/LICITA-ROD-20261111-060-jwt-prod-verificado-bootstrap-pendente.md) | Endpoint setup/identity confirmou verified:true com JWT Access RS256 no PROD | EM_EXECUCAO (primeira empresa/ADMIN e fornecedor real pendentes) | [evidência e preparação local](rodadas/LICITA-ROD-20261111-060-jwt-prod-verificado-bootstrap-pendente.md) |

| [LICITA-ROD-20261111-061](rodadas/LICITA-ROD-20261111-061-bootstrap-primeiro-admin-prod.md) | Bootstrap inicial aplicado no D1 produtivo, 3 queries/7 escritas confirmadas | EM_EXECUCAO (contagens 1/1/1 e F1/F2 UI pendentes) | [comprovação e sequência](rodadas/LICITA-ROD-20261111-061-bootstrap-primeiro-admin-prod.md) |

| [LICITA-ROD-20261111-062](rodadas/LICITA-ROD-20261111-062-bootstrap-contagens-confirmadas.md) | Consulta D1 PROD confirma primeira empresa, usuário e vínculo ADMIN | EM_EXECUCAO (health e UI F1/F2 pendentes) | [evidência e continuidade](rodadas/LICITA-ROD-20261111-062-bootstrap-contagens-confirmadas.md) |

| [LICITA-ROD-20261111-063](rodadas/LICITA-ROD-20261111-063-health-prod-ready.md) | /health PROD confirma schema, Access, primeiro ADMIN e ready:true | EM_EXECUCAO (verificar UI /identidade e fornecedor real) | [evidência e próximo passo](rodadas/LICITA-ROD-20261111-063-health-prod-ready.md) |

| [LICITA-ROD-20261111-064](rodadas/LICITA-ROD-20261111-064-f1-f2-ui-prod-persistencia.md) | F1 usuário/empresa ADMIN na UI; F2 inclusão e fornecedor persistente após F5 | PROVA OPERACIONAL INICIAL APROVADA (homologação integral pendente; próximo F3) | [prints e testemunho do responsável](rodadas/LICITA-ROD-20261111-064-f1-f2-ui-prod-persistencia.md) |

| [LICITA-ROD-20261111-065](rodadas/LICITA-ROD-20261111-065-f3-financeiro-consulta-prod.md) | F3 fluxo mensal em PROD consulta competência novembro/2026 vazia sem erro | LEITURA INICIAL CONFIRMADA (escrita/baixa pendentes) | [evidência visual e próximo passo](rodadas/LICITA-ROD-20261111-065-f3-financeiro-consulta-prod.md) |

| [LICITA-ROD-20261111-066](rodadas/LICITA-ROD-20261111-066-f3-contas-pagar-lista-prod.md) | F3 Contas a pagar: listagem vazia em novembro/2026 sem erro visível | LEITURA INICIAL CONFIRMADA (inspeção formulário e escrita pendentes) | [evidência e próximo passo](rodadas/LICITA-ROD-20261111-066-f3-contas-pagar-lista-prod.md) |

| [LICITA-ROD-20261111-067](rodadas/LICITA-ROD-20261111-067-f3-formulario-nova-conta-prod.md) | F3: formulário Nova conta mostrado sem erro, nenhuma escrita | RENDERIZAÇÃO CONFIRMADA (persistência e baixa pendentes) | [print e próximo passo seguro](rodadas/LICITA-ROD-20261111-067-f3-formulario-nova-conta-prod.md) |

| [LICITA-ROD-20261111-068](rodadas/LICITA-ROD-20261111-068-f3-primeira-escrita-e-escopo-empresa.md) | F3 primeira conta R$ 100 visível com mensagem de gravação; separação de usuários por empresa analisada | ESCRITA INDICADA NA UI (F5/resumo pendentes; onboarding nova empresa pendente) | [evidência e delimitação técnica](rodadas/LICITA-ROD-20261111-068-f3-primeira-escrita-e-escopo-empresa.md) |

| [LICITA-ROD-20261111-069](rodadas/LICITA-ROD-20261111-069-f3-resumo-atualizado-pos-recarga.md) | F3 título criado em PROD refletido no fluxo novembro/2026 R$ 100,00, 1 ABERTO | PROVA BÁSICA APROVADA (baixa/cancelamento e E5/E6 pendentes) | [evidência pós-recarga e próximos passos](rodadas/LICITA-ROD-20261111-069-f3-resumo-atualizado-pos-recarga.md) |

| [LICITA-ROD-20261111-070](rodadas/LICITA-ROD-20261111-070-f3-ficha-titulo-prod.md) | F3 ficha recuperada em PROD com versão, vencimento, origem e ausência de baixas | DETALHE CONFIRMADO (cancelamento pendente) | [evidência visual e próximo teste](rodadas/LICITA-ROD-20261111-070-f3-ficha-titulo-prod.md) |

| [LICITA-ROD-20261111-071](rodadas/LICITA-ROD-20261111-071-f3-formulario-cancelamento-prod.md) | F3 comando Cancelar título apresentado com justificativa e versão 1 | FORMULÁRIO VALIDADO VISUALMENTE (execução pendente) | [captura e próximo passo](rodadas/LICITA-ROD-20261111-071-f3-formulario-cancelamento-prod.md) |

| [LICITA-ROD-20261111-072](rodadas/LICITA-ROD-20261111-072-f3-cancelamento-listado-prod.md) | F3 título de R$ 100 cancelado, consultável no filtro Canceladas | CANCELAMENTO VISÍVEL (reconciliação do resumo pendente) | [evidência e continuidade](rodadas/LICITA-ROD-20261111-072-f3-cancelamento-listado-prod.md) |

| [LICITA-ROD-20261111-073](rodadas/LICITA-ROD-20261111-073-f3-cancelamento-reflexo-mensal-prod.md) | F3 pós-cancelamento: resumo novembro/2026 R$ 0,00, 0 compromissos, conferência completa | CICLO BÁSICO APROVADO (baixas, recorrências, ACL e E5/E6 pendentes) | [captura e próximo passo](rodadas/LICITA-ROD-20261111-073-f3-cancelamento-reflexo-mensal-prod.md) |

| [LICITA-ROD-20261111-074](rodadas/LICITA-ROD-20261111-074-f3-recorrencias-lista-prod.md) | F3 recorrências: lista de ativas vazia em PROD, empresa ADMIN reconhecida | LEITURA INICIAL OBSERVADA (formulário, escrita/materialização pendentes) | [print e próximo passo](rodadas/LICITA-ROD-20261111-074-f3-recorrencias-lista-prod.md) |

| [LICITA-ROD-20261111-075](rodadas/LICITA-ROD-20261111-075-f3-formulario-recorrencia-prod.md) | F3 Nova recorrência abre com campos esperados; sem gravação | INSPEÇÃO VISUAL F3 CONCLUÍDA (recorrências e baixas pendentes) | [evidência e próximo F4](rodadas/LICITA-ROD-20261111-075-f3-formulario-recorrencia-prod.md) |

| [LICITA-ROD-20261111-076](rodadas/LICITA-ROD-20261111-076-f4-layout-selo-d1.md) | F4 bug visual sobreposição badge D1/Trocar empresa — seletor CSS corrigido e teste E2E acrescido | PATCH NA MAIN (build/deploy e verificação produção pendentes) | [causa raiz, alterações e instruções](rodadas/LICITA-ROD-20261111-076-f4-layout-selo-d1.md) |

| [LICITA-ROD-20261111-077](rodadas/LICITA-ROD-20261111-077-f4-correcao-visual-validada-prod.md) | F4 selo D1 e Trocar empresa sem sobreposição em screenshot de produção | BUG VISUAL RESOLVIDO (funcionalidades F4 a verificar) | [evidência visual e próximo passo](rodadas/LICITA-ROD-20261111-077-f4-correcao-visual-validada-prod.md) |

| [LICITA-ROD-20261111-078](rodadas/LICITA-ROD-20261111-078-f4-formulario-licitacao-prod.md) | F4: formulário Nova licitação aberto, pré-requisito Órgão identificado | INSPEÇÃO VISUAL OK (cadastro e persistência pendentes) | [evidência e próximo passo](rodadas/LICITA-ROD-20261111-078-f4-formulario-licitacao-prod.md) |

| [LICITA-ROD-20261111-079](rodadas/LICITA-ROD-20261111-079-f2-orgaos-integrados-f4.md) | F2: dois órgãos cadastrados aparecem no seletor da Nova licitação F4 | INTEGRAÇÃO DE LEITURA COMPROVADA (F5 e escrita F4 pendentes) | [captura e próximo passo](rodadas/LICITA-ROD-20261111-079-f2-orgaos-integrados-f4.md) |

| [LICITA-ROD-20261111-080](rodadas/LICITA-ROD-20261111-080-f2-orgaos-f5-f4-proxima-licitacao.md) | Dois órgãos F2 disponíveis no seletor F4 mesmo após F5 | PERSISTÊNCIA F2 CONFIRMADA (licitação F4 a cadastrar) | [declaração do responsável e próximo passo](rodadas/LICITA-ROD-20261111-080-f2-orgaos-f5-f4-proxima-licitacao.md) |

| [LICITA-ROD-20261111-081](rodadas/LICITA-ROD-20261111-081-f4-dropdown-precificacao.md) | F4: dropdown modalidades na main; ficha de licitação e item ganho visíveis; necessidade de precificação por item | PATCH FRONTEND (build/deploy pendentes); F9 calculadora existente, integração futura | [evidência, patch e plano de custos](rodadas/LICITA-ROD-20261111-081-f4-dropdown-precificacao.md) |

| [LICITA-ROD-20261116-082](rodadas/LICITA-ROD-20261116-082-f4-precificacao-item.md) | F4: precificação e rentabilidade por item, tributos/taxas separados, histórico imutável vinculado à licitação/item | IMPLEMENTADO NA MAIN; build, Vitest, Workerd/D1 e Playwright pós-patch pendentes | [decisão, endpoint, fórmula v2 e plano de validação](rodadas/LICITA-ROD-20261116-082-f4-precificacao-item.md) |

| [LICITA-ROD-20261116-083](rodadas/LICITA-ROD-20261116-083-f4-tributo-compra-percentual.md) | F4: tributo percentual 4 casas, prévia e fórmula v3 | Versão PROD 7fe99e7b ativa 100%; 96/96 testes locais; E2E e lockfile pendentes; PR #42 em integração | [decisão, compatibilidade v2 e plano de testes](rodadas/LICITA-ROD-20261116-083-f4-tributo-compra-percentual.md) |

| [LICITA-ROD-20261116-084](rodadas/LICITA-ROD-20261116-084-f5-seletor-origem.md) | F5: seletor de licitação real para registrar empenho | PATCH NA BRANCH; TESTES E DEPLOY PENDENTES | [análise de contrato e validação](rodadas/LICITA-ROD-20261116-084-f5-seletor-origem.md) |

| [LICITA-ROD-20261116-085](rodadas/LICITA-ROD-20261116-085-f5-custo-unitario-compra.md) | F5: compra deve exigir custo real do fornecedor, nunca herdar preço de venda do empenho | PATCH EM BRANCH; TESTES/DEPLOY PENDENTES | [evidências, correção, gate](rodadas/LICITA-ROD-20261116-085-f5-custo-unitario-compra.md) |

| [LICITA-ROD-20261116-086](rodadas/LICITA-ROD-20261116-086-f6-transicao-operacional.md) | F6: preparar UX e transição operacional, sem confundir registro interno com emissão de NF-e | PATCH EM BRANCH; TESTES, MERGE, DEPLOY E HOMOLOGAÇÃO REMOTA PENDENTES | [diagnóstico e gates](rodadas/LICITA-ROD-20261116-086-f6-transicao-operacional.md) |

| [LICITA-ROD-20261116-087](rodadas/LICITA-ROD-20261116-087-integracao-f5-inicio-f6.md) | F5 PR #44 integrada à main; início F6 PR #45 e segregação de ensaios PROD | F5 INTEGRADA, TESTES/DEPLOY PENDENTES; F6 PREPARADA | [estado, provas e gates](rodadas/LICITA-ROD-20261116-087-integracao-f5-inicio-f6.md) |

| [LICITA-ROD-20261116-088](rodadas/LICITA-ROD-20261116-088-f5-f6-main-checkpoint.md) | Checkpoint após integração PR #44 F5 e PR #45 F6; seguir para testes e deploy | F5/F6 INTEGRADAS; TESTES, DEPLOY E HOMOLOGAÇÃO PENDENTES | [integração, provas e próximos gates](rodadas/LICITA-ROD-20261116-088-f5-f6-main-checkpoint.md) |

| [LICITA-ROD-20261116-089](rodadas/LICITA-ROD-20261116-089-testes-f5-f6-upload-cloudflare.md) | F5/F6: 65 Vitest + 39 Miniflare, build e upload Worker | TESTES LOCAIS PASS; VERSÃO ATIVA/SMOKE PROD PENDENTES | [log do operador e confirmação restante](rodadas/LICITA-ROD-20261116-089-testes-f5-f6-upload-cloudflare.md) |

| [LICITA-ROD-20261116-090](rodadas/LICITA-ROD-20261116-090-aceite-f5-entrada-f6.md) | Aceite funcional incremental da F5 e entrada F6 após confirmação do operador no site | F5 ENCERRADA NO ESCOPO; F6 EM HOMOLOGAÇÃO FUNCIONAL | [aceite do operador, limites e próxima implementação](rodadas/LICITA-ROD-20261116-090-aceite-f5-entrada-f6.md) |

| [LICITA-ROD-20261116-091](rodadas/LICITA-ROD-20261116-091-f6-origem-compra-paginacao.md) | F6: origem rastreável da remessa por compra/fornecedor, paginação e race guard | PATCH E TESTES EM BRANCH; EXECUÇÃO, MERGE E DEPLOY PENDENTES | [código, testes planejados e continuidade](rodadas/LICITA-ROD-20261116-091-f6-origem-compra-paginacao.md) |

| [LICITA-ROD-20261116-092](rodadas/LICITA-ROD-20261116-092-f6-pr46-merged.md) | F6 PR #46 integrada à main, 69 Vitest e 19 Miniflare PASS | MERGE OK; DEPLOY E HOMOLOGAÇÃO F6 PENDENTES | [provas e entrega](rodadas/LICITA-ROD-20261116-092-f6-pr46-merged.md) |

| [LICITA-ROD-20261116-093](rodadas/LICITA-ROD-20261116-093-f6-smoke-interface-producao.md) | F6 Envios: coluna Compra / fornecedor e saldo confirmados em produção por capturas | UI PROD CONFIRMADA; ACEITE/RECUSA E PAGINAÇÃO >50 AINDA NÃO HOMOLOGADOS PROD | [evidência e limites](rodadas/LICITA-ROD-20261116-093-f6-smoke-interface-producao.md) |

| [LICITA-ROD-20261116-094](rodadas/LICITA-ROD-20261116-094-f6-fechamento-aceites-handoff-f7.md) | F6 FECHAMENTO: RECUSA CUMULATIVA E PASSAGEM F7 | 72/72 VITEST, 37/37 MINIFLARE, BUILD E 4/4 PLAYWRIGHT; PR #47 MERGED; DEPLOY PENDENTE | [escopo, evidências e gate](rodadas/LICITA-ROD-20261116-094-f6-fechamento-aceites-handoff-f7.md) |
| [LICITA-ROD-20261116-095](rodadas/LICITA-ROD-20261116-095-f7-preparacao-ativacao.md) | F7 PREPARADA: ENCAMINHAMENTO F3 E MODOS DE EXECUÇÃO | 75/75 VITEST, 37/37 MINIFLARE, BUILD E 4/4 PLAYWRIGHT PASS; PR #48 MERGED; DEPLOY PROD PENDENTE | [escopo, evidências e gate](rodadas/LICITA-ROD-20261116-095-f7-preparacao-ativacao.md) |
| [LICITA-ROD-20261116-096](rodadas/LICITA-ROD-20261116-096-f7-integra-testes-aceite-local.md) | F7 PR #48 integrada à main, testes 75/37/4 e aceite local | GIT OK / TESTES PASS; DEPLOY E HOMOLOGAÇÃO PROD PENDENTES | [provas e próxima publicação](rodadas/LICITA-ROD-20261116-096-f7-integra-testes-aceite-local.md) |
| [LICITA-ROD-20261116-097](rodadas/LICITA-ROD-20261116-097-f7-deploy-e-lux-pos-funcional.md) | F7 deploy Cloudflare 100% + decisão de concluir funcionalidades antes da auditoria LUX transversal | DEPLOY CONFIRMADO; F7 REMOTO E F8–F10 PENDENTES; LUX PROGRAMADO PÓS-FUNCIONAL | [evidência e diretriz do gestor](rodadas/LICITA-ROD-20261116-097-f7-deploy-e-lux-pos-funcional.md) |
| [LICITA-ROD-20261116-098](rodadas/LICITA-ROD-20261116-098-f8-r2-ativacao-controlada.md) | F8 gate PROD read-only/write, D1/R2 + capabilities, regressões sintéticas | PR/CÓDIGO PREPARADO, TESTES/INFRA/MERGE/DEPLOY PENDENTES | [gates e plano de ativação](rodadas/LICITA-ROD-20261116-098-f8-r2-ativacao-controlada.md) |

| [LICITA-ROD-20261117-099](rodadas/LICITA-ROD-20261117-099-f8-google-drive-empresa.md) | F8 Drive como armazenamento principal por empresa e backup adiado | PREPARADA | 152/152 testes locais + build PASS; 205 achados editoriais context/v1 e Google real/deploy pendentes; [runbook](../docs/operations/F8_DRIVE_EMPRESA_IMPLANTACAO_V1.md) |
| [LICITA-ROD-20261117-100](rodadas/LICITA-ROD-20261117-100-f8-drive-hardening-hml.md) | F8 Drive: reautorização segura, stream limitado e HML real sintética preparada | PREPARADA | Syntax JS e SQLite isolado PASS; testes NOVO HEAD, Google OAuth/HML/PROD pendentes; [runbook](../docs/operations/F8_DRIVE_EMPRESA_IMPLANTACAO_V1.md) |

| [LICITA-ROD-20261118-107](rodadas/LICITA-ROD-20261118-107-f8-callback-issuer.md) | F8: D1 PROD migration 0014 aplicada; OAuth real rejeitou parâmetro Google `iss`; hotfix de callback com validação estrita | PR #59 preparado; testes/deploy/correção real pendentes | [evidência, correção e próximos gates](rodadas/LICITA-ROD-20261118-107-f8-callback-issuer.md) |

| [LICITA-ROD-20261118-109](rodadas/LICITA-ROD-20261118-109-primeiro-acesso-multiempresa.md) | F1 Cadastro de identidade própria e empresa real separada, sem PowerShell de provisionamento | CANDIDATA; testes, merge, deploy e cadastro real pendentes | [Runbook](../docs/operations/F1_PRIMEIRO_ACESSO_MULTIEMPRESA_V1.md) |

| [LICITA-ROD-20261118-110](rodadas/LICITA-ROD-20261118-110-renomear-empresa.md) | Renomear empresa existente apenas por ADMIN, preservando dados e ID | PR #62 candidato; testes/merge/deploy pendentes | [escopo e gates](rodadas/LICITA-ROD-20261118-110-renomear-empresa.md) |

| [LICITA-ROD-20261118-111](rodadas/LICITA-ROD-20261118-111-sidebar-recolhivel-gradip.md) | Sidebar recolhível baseada no GRADIP, 4 categorias + ajuda/visão geral fixas; F11 próximo | Em PR candidato, gates e deploy pendentes | [especificação](../docs/frontend/SIDEBAR_GRUPOS_GRADIP_V1.md) |

| [LICITA-ROD-20261118-112](rodadas/LICITA-ROD-20261118-112-criar-pasta-google-drive.md) | F8: criar pasta via Licita porque Picker Google não permite botão customizado; resgate PR #60 | Candidata: testes/merge/deploy pendentes | [runbook](../docs/operations/F8_CRIAR_PASTA_DRIVE_V1.md) |

| [LICITA-ROD-20261118-113](rodadas/LICITA-ROD-20261118-113-receitas-recorrentes-comprovantes.md) | F7R: salário/aluguel e receitas mensais + evidências por operação; M015 aditiva e isolamento | Candidato; gates, merge, migração PROD e deploy pendentes | [runbook](../docs/operations/F7_RECEITAS_RECORRENTES_COMPROVANTES_V1.md) |

| [LICITA-ROD-20261118-114](rodadas/LICITA-ROD-20261118-114-fluxo-mensal-unificado-f3-f7.md) | F3 + F7R: entradas/saídas/sobra, gráfico, projeção x realizado; sem backend/DDL novo | PR candidato; gates/merge/deploy pendentes | [runbook](../docs/operations/F3_FLUXO_MENSAL_UNIFICADO_F7R_V1.md) |

| [LICITA-ROD-20261118-115](rodadas/LICITA-ROD-20261118-115-f11-rebase-m016.md) | F11: rebase sobre a main atual, importador 21 abas/350 campos e staging M016 | CANDIDATA, sem testes e sem deploy | [Runbook](../docs/operations/F11_REBASE_MAIN_M016_20261118.md) |

| [LICITA-ROD-20261118-116](rodadas/LICITA-ROD-20261118-116-f11-gates.md) | F11: hardening de NOT NULL, UNIQUES, tenant limpo M015 e bateria local D1 470 linhas | TESTES PREPARADOS, NODE/MINIFLARE PENDENTES | [Gate](../tools/f11-homologacao-check.mjs) |

| [LICITA-ROD-20261118-117](rodadas/LICITA-ROD-20261118-117-f11-pk-global.md) | F11: evidência Windows 18/18 e 3/4; correção de PK global e FKs para empresas independentes | CORRIGIDA EM CÓDIGO, Miniflare da nova versão PENDENTE | [Rodada 117](rodadas/LICITA-ROD-20261118-117-f11-pk-global.md) |

| [LICITA-ROD-20261118-118](rodadas/LICITA-ROD-20261118-118-f11-resultados-e-contexto-diferencial.md) | F11: prova funcional Windows e tratamento documental incremental sem mascarar legado | RELATORIO_RECEBIDO; novo gate diferencial pendente de execução | [Rodada 118](rodadas/LICITA-ROD-20261118-118-f11-resultados-e-contexto-diferencial.md) |

| [LICITA-ROD-20261118-119](rodadas/LICITA-ROD-20261118-119-f11b-lotes-m017.md) | F11B: 16 SQL por transação, checkpoints, empresa bloqueada e staging M017 | PREPARADA; gates locais, HML, deploy e dados reais pendentes | [Roteiro](../docs/operations/F11B_LOTES_RETOMAVEIS_M017.md) |

| [LICITA-ROD-20261118-120](rodadas/LICITA-ROD-20261118-120-f11b-regressao-primeiro-login.md) | F11B: 3/3 D1 PASS, 24/25 Node; primeiro login reparado sem violar lock | RELATORIO_RECEBIDO; reexecução Windows pendente | [Rodada 120](rodadas/LICITA-ROD-20261118-120-f11b-regressao-primeiro-login.md) |

| [LICITA-ROD-20261118-121](rodadas/LICITA-ROD-20261118-121-f11b-typescript-retomada.md) | F11B: 4/4 D1 M017 e 25/25 Node passam; correção TSX dos 9 erros e typecheck antecipado | RELATORIO_RECEBIDO; teste Windows do novo HEAD pendente | [Rodada 121](rodadas/LICITA-ROD-20261118-121-f11b-typescript-retomada.md) |

| [LICITA-ROD-20261118-122](rodadas/LICITA-ROD-20261118-122-f11b-release-attachments.md) | F11B: 4/4 M017, 25/25 Node, 110/110 UI e todos os gates locais; reparo de liberação após anexos verificados | PREPARADA; nova prova local e CPU Free pendentes | [Rodada 122](rodadas/LICITA-ROD-20261118-122-f11b-release-attachments.md) |

| [LICITA-ROD-20261118-123](rodadas/LICITA-ROD-20261118-123-f11b-release-documental-sql.md) | F11B RELEASE: 4/5 Miniflare; teste corrigido para transições A03 PENDENTE→VERIFICADO | RELATORIO_RECEBIDO; 5/5 e gate completo pendentes | [Rodada 123](rodadas/LICITA-ROD-20261118-123-f11b-release-documental-sql.md) |

| [LICITA-ROD-20261118-124](rodadas/LICITA-ROD-20261118-124-f11b-release-ator-r5.md) | RELEASE: 4/5 Miniflare; corrigido teste de operação com ator exigida no R5 | RELATORIO_RECEBIDO; novo gate Windows pendente | [Rodada 124](rodadas/LICITA-ROD-20261118-124-f11b-release-ator-r5.md) |

| [LICITA-ROD-20261119-125](rodadas/LICITA-ROD-20261119-125-f11b-release-r4-namespace.md) | F11B RELEASE 4/5 local: R4 namespace obrigatório para chave R2 no teste | RELATORIO_RECEBIDO; novo gate 5/5 pendente | [Rodada 125](rodadas/LICITA-ROD-20261119-125-f11b-release-r4-namespace.md) |

| [LICITA-ROD-20261119-126](rodadas/LICITA-ROD-20261119-126-f11b-release-d1-5de5.md) | F11B: 5/5 Miniflare D1 RELEASE, R4/R5/A03 respeitados | RELATORIO_RECEBIDO; 5/5 PASS; gate completo pendente | [Rodada 126](rodadas/LICITA-ROD-20261119-126-f11b-release-d1-5de5.md) |

| [LICITA-ROD-20261120-127](rodadas/LICITA-ROD-20261120-127-f11c-precutover.md) | F11C: 21 abas, 350 campos, 486 linhas atuais; scripts de auditoria local e D1 read-only; 17 anexos + 1 pagamento pendentes | PREPARADA; sem BEGIN/deploy/merge, preflight aguardando Windows | [Rodada 127](rodadas/LICITA-ROD-20261120-127-f11c-precutover.md) |

| [LICITA-ROD-20261120-128](rodadas/LICITA-ROD-20261120-128-f11c-preflight-log-e-release.md) | F11C real: 486 linhas PASS, PROD destino vazio; RELEASE inviável com 1 pagamento incompleto; 17 PDFs metadados OK; schema read-only endurecido | RELATORIO_RECEBIDO; NÃO iniciar BEGIN PROD | [Rodada 128](rodadas/LICITA-ROD-20261120-128-f11c-preflight-log-e-release.md) |

| [LICITA-ROD-20261120-129](rodadas/LICITA-ROD-20261120-129-f11c-schema-prod-zero.md) | F11C: 0/4 tabelas de M016/M017 PROD comprovadas, empresa de destino vazia, prévia 486 PASS | RELATORIO_RECEBIDO; NO-GO BEGIN; sem writes | [Rodada 129](rodadas/LICITA-ROD-20261120-129-f11c-schema-prod-zero.md) |

| [LICITA-ROD-20261120-130](rodadas/LICITA-ROD-20261120-130-f11c-friopecas-snapshot.md) | Friopeças boleto pago confirmado: somente K3 da fonte atualizada; novo snapshot privado com SHA | RELATORIO_RECEBIDO; planejador do novo JSON pendente; NO-GO BEGIN PROD | [Rodada 130](rodadas/LICITA-ROD-20261120-130-f11c-friopecas-snapshot.md) |

| [LICITA-ROD-20261120-131](rodadas/LICITA-ROD-20261120-131-f11c-snapshot-validado-f11d.md) | F11C novo snapshot 486/21/350 PASS, 11 pagamentos e 0 revisão; identificado F8 inativo vs F11 RELEASE e elaborado contrato F11D | RELATORIO_RECEBIDO; F11D não implementado; NO-GO BEGIN | [Rodada 131](rodadas/LICITA-ROD-20261120-131-f11c-snapshot-validado-f11d.md) |
| [LICITA-ROD-20261120-132](rodadas/LICITA-ROD-20261120-132-f11d-canal-pdfs-candidato.md) | F11D canal PDF candidato; testes e recuperação pendentes | RELATORIO_RECEBIDO (13/13 Node+D1, TypeScript/build; delta contexto pendente) | [Implementação e gate](../docs/operations/F11D_IMPLEMENTACAO_CANDIDATA.md); 8/8 Node, 5/5 D1, TS/build PASS no SHA `50173f2`; delta pendente |
| [LICITA-ROD-20261120-133](rodadas/LICITA-ROD-20261120-133-f11d-drive-recovery.md) | F11D recuperação de upload Drive incerto, M018 e testes adversariais candidatos | EM_EXECUCAO, SEM TESTE NOVO | [Rodada 133](rodadas/LICITA-ROD-20261120-133-f11d-drive-recovery.md) |
| [LICITA-ROD-20261121-134](rodadas/LICITA-ROD-20261121-134-f11d-http-upload-limites.md) | F11D HTTP: fallback Blob size, leitura limitada de PDF e testes adversariais | EM_EXECUCAO; novo código sem gate Windows | [Rodada 134](rodadas/LICITA-ROD-20261121-134-f11d-http-upload-limites.md) |
| [LICITA-ROD-20261121-135](rodadas/LICITA-ROD-20261121-135-f11d-http-workerd-local.md) | F11D HTTP Workerd/D1/JWT sintéticos; novo gate focalizado | EM_EXECUCAO; bootstrap Workerd corrigido, novo teste pendente | [Rodada 135](rodadas/LICITA-ROD-20261121-135-f11d-http-workerd-local.md) |
| [LICITA-ROD-20261121-136](rodadas/LICITA-ROD-20261121-136-f11d-d1-commit-readback.md) | F11D: confirmar grafo documental por readback em metadados D1 anômalos | RELATORIO_RECEBIDO; 8/8 HTTP, 23/23 Node, 6/6 D1, contexto delta PASS | [Rodada 136](rodadas/LICITA-ROD-20261121-136-f11d-d1-commit-readback.md) |
| [LICITA-ROD-20261121-137](rodadas/LICITA-ROD-20261121-137-f11-h0-inventario-paid-isolamento.md) | H0: inventário read-only de HML/Workers Paid e CPU 60 s; placeholders protegidos | H0_D1_INVENTORY_ACCEPTED; 17/17 PASS e HML_EXISTS_SEPARATE | [Rodada 137](rodadas/LICITA-ROD-20261121-137-f11-h0-inventario-paid-isolamento.md) |
| [LICITA-ROD-20261121-138](rodadas/LICITA-ROD-20261121-138-f11-h1-hml-schema-readonly.md) | H1 pré-check: esquema HML apenas por sqlite_master e D1 segregado | ACEITO_SCHEMA_READ_ONLY; 8/8 Windows PASS, 49 tabelas, 255 triggers, F11 0/4 | [Rodada 138](rodadas/LICITA-ROD-20261121-138-f11-h1-hml-schema-readonly.md) |
| [LICITA-ROD-20261121-139](rodadas/LICITA-ROD-20261121-139-f11-h1-hml-ocupacao-readonly.md) | H1: amostra read-only de ocupação de seis tabelas HML | ACEITO_AMOSTRA_READ_ONLY; 8/8 PASS, HML com 3 empresas/1 usuario/3 vinculos/1 operacao | [Rodada 139](rodadas/LICITA-ROD-20261121-139-f11-h1-hml-ocupacao-readonly.md) |
| [LICITA-ROD-20261121-140](rodadas/LICITA-ROD-20261121-140-f11-hml-auditoria-integral-readonly.md) | HML: ocupação integral de 49 tabelas e integridade, somente leitura | ACEITO_FULL_READONLY_AUDIT; 10/10 PASS, 10 linhas em 6 tabelas, quick/FK OK | [Rodada 140](rodadas/LICITA-ROD-20261121-140-f11-hml-auditoria-integral-readonly.md) |
| [LICITA-ROD-20261121-141](rodadas/LICITA-ROD-20261121-141-f11-hml-backup-local-candidato.md) | Backup local HML com consentimento explícito e SHA256 | EXPORT_HML_HASH_CONFIRMED_LOCAL_SQLITE_REPLAY_PASS; 6/6, SHA verificado; sem restore D1 | [Rodada 141](rodadas/LICITA-ROD-20261121-141-f11-hml-backup-local-candidato.md) |
| [LICITA-ROD-20261123-142](rodadas/LICITA-ROD-20261123-142-f11-hml-restore-d1-descartavel-plano.md) | Plano de ensaio de restauração D1 em banco descartável isolado | AUTORIZADO_EXECUTOR_PREPARADO_SEM_EXECUCAO_REMOTA; um D1 isolado, 34 testes pré-ação | [rodada R142](rodadas/LICITA-ROD-20261123-142-f11-hml-restore-d1-descartavel-plano.md) |
| [LICITA-ROD-20261123-143](rodadas/LICITA-ROD-20261123-143-f11-h1a-93next-miniflare-local.md) | F11 H1A: 486 registros sintéticos, 1474 SQL / 93 NEXT Miniflare local | ENCERRADA no escopo local; 1/1 PASS, FK=0, empresa inativa | [rodada R143](rodadas/LICITA-ROD-20261123-143-f11-h1a-93next-miniflare-local.md) |
| [LICITA-ROD-20261123-144](rodadas/LICITA-ROD-20261123-144-f11-h1b-workers-paid-cpu-deploy-readonly.md) | H1B: 1 versão ativa 100%; Workers Paid 60s confirmado pelo Dashboard | ENCERRADA para evidência de configuração; CPU real não medida | [rodada R144](rodadas/LICITA-ROD-20261123-144-f11-h1b-workers-paid-cpu-deploy-readonly.md) |
| [LICITA-ROD-20261123-145](rodadas/LICITA-ROD-20261123-145-f11-h1c-laboratorio-isolamento-preflight.md) | R145: 60s versionado e LAB isolado preparado | ENCERRADA localmente; 11/11 Windows PASS, sem Cloudflare remoto | [rodada R145](rodadas/LICITA-ROD-20261123-145-f11-h1c-laboratorio-isolamento-preflight.md) |
| [LICITA-ROD-20261123-146](rodadas/LICITA-ROD-20261123-146-f11-h1c-p1-d1-lab-isolado-plano.md) | R146: um D1 LAB novo vazio e segregado para H1C | ENCERRADA; 25/25 Windows PASS, D1 criado e sem tabelas, nenhuma migration/deploy | [rodada R146](rodadas/LICITA-ROD-20261123-146-f11-h1c-p1-d1-lab-isolado-plano.md) |
| [LICITA-ROD-20261124-147](rodadas/LICITA-ROD-20261124-147-f11-h1c-p1b-worker-lab-preparacao.md) | H1C-P1B novo Worker LAB | SUPERADA pela decisão de PROD direta; sem Worker/deploy | [rodada R147](rodadas/LICITA-ROD-20261124-147-f11-h1c-p1b-worker-lab-preparacao.md) |
| [LICITA-ROD-20261124-148](rodadas/LICITA-ROD-20261124-148-f11-producao-direta-dark-deploy.md) | F11 PROD direta, trava de código 503 e preflight D1 read-only | ENCERRADA P0; 17/17 Windows, PROD 0/4 F11, empresa operadora sem registros | [rodada R148](rodadas/LICITA-ROD-20261124-148-f11-producao-direta-dark-deploy.md) |
| [LICITA-ROD-20261124-149](rodadas/LICITA-ROD-20261124-149-f11-prod-dark-predeploy.md) | Preparar deploy escuro no Worker PROD: testes F11D/UI, Wrangler dry-run e versão ativa para rollback | BLOQUEADA F11D_LOCAL_GATES; trava e testes unitários PASS; log privado pendente | [rodada R149](rodadas/LICITA-ROD-20261124-149-f11-prod-dark-predeploy.md) |
| [LICITA-ROD-20261124-150](rodadas/LICITA-ROD-20261124-150-f11e-migrador-docker-local.md) | F11E migrador histórico local em Docker: D1 local, auditor independente, relatório e pacote de promoção (sem execução remota) | BLOQUEADA; dados reais 486/486 APROVADO local, 17 PDFs BLOQUEADA_POR_FONTE, promoção não executada | [rodada R150](rodadas/LICITA-ROD-20261124-150-f11e-migrador-docker-local.md) |
| [LICITA-ROD-20261124-151](rodadas/LICITA-ROD-20261124-151-f11e-saneamento-final-local.md) | F11E saneamento final local: 8 testes corrigidos na causa, sequência F11D completa até RELEASE (local), prova de backup BK1–BK9 e inventário documental privado | BLOQUEADA; testes PASS, dados APROVADO, 17 PDFs BLOQUEADA_POR_FONTE, produção NAO_PRONTA | [rodada R151](rodadas/LICITA-ROD-20261124-151-f11e-saneamento-final-local.md) |
| [LICITA-ROD-20261124-152](rodadas/LICITA-ROD-20261124-152-f11e-recuperacao-documental.md) | F11E recuperação documental automatizada: 17 PDFs lidos por ID (somente leitura), validação estrutural e ensaio completo até RELEASE em D1 descartável | BLOQUEADA para produção; local APROVADO (dados, 17/17 documentos, testes, ensaio E1–E8), produção NAO_PRONTA | [rodada R152](rodadas/LICITA-ROD-20261124-152-f11e-recuperacao-documental.md) |
| [LICITA-ROD-20261125-153](rodadas/LICITA-ROD-20261125-153-f11e-backup-prod-preparacao-promocao.md) | F11E backup produtivo somente leitura, laudo BK1–BK9 com cobertura integral e pacote da empresa de produção | BLOQUEADA por pendência técnica (ledger M015) e autorizações; backup APROVADO 9/9, 56/56; pacote PREPARADO; ensaio E1–E9 PASS | [rodada R153](rodadas/LICITA-ROD-20261125-153-f11e-backup-prod-preparacao-promocao.md) |
| [LICITA-ROD-20261125-154](rodadas/LICITA-ROD-20261125-154-f11e-preparacao-produtiva.md) | F11E preparação produtiva: ledger M015 reconciliado, M016–M018 aplicadas, deploy com trava de escrita F11 e flags de leitura | ENCERRADA; gates A–D e F PASS, E aprovado com verificação autenticada pendente; importação e RELEASE não executados | [rodada R154](rodadas/LICITA-ROD-20261125-154-f11e-preparacao-produtiva.md) |
| [LICITA-ROD-20261125-155](rodadas/LICITA-ROD-20261125-155-f11e-migracao-producao.md) | F11E migração integral para produção: backup pós-M018, deploy com allowlist F11 e RELEASE travado, 486 registros e 17 PDFs, auditoria pré-RELEASE | ENCERRADA; gates A–G 7/7; job CONFERENCIA, empresa inativa, RELEASE não executado | [rodada R155](rodadas/LICITA-ROD-20261125-155-f11e-migracao-producao.md) |
| [LICITA-ROD-20261125-156](rodadas/LICITA-ROD-20261125-156-f11e-release-encerramento.md) | F11E auditoria final independente, backup pré-RELEASE, RELEASE único, retirada das flags e trava ENCERRADO | ENCERRADA; gates A–G 7/7; job LIBERADO, empresa ativa, F11 encerrada | [rodada R156](rodadas/LICITA-ROD-20261125-156-f11e-release-encerramento.md) |
| [LICITA-ROD-20261125-157](rodadas/LICITA-ROD-20261125-157-f8-drive-deploy-protegido-consolidacao.md) | Proteção fail-closed de deploy, exclusão do Worker de laboratório, auditoria Picker, F8 Drive em produção e consolidação da main | ENCERRADA; gates 7/7 (Picker ADEQUADAMENTE RESTRITA; main CONSOLIDADA); F8 17/17 | [rodada R157](rodadas/LICITA-ROD-20261125-157-f8-drive-deploy-protegido-consolidacao.md) |
| [LICITA-ROD-20261126-158](rodadas/LICITA-ROD-20261126-158-notificacoes-orbita-extension.md) | Notificações por e-mail equivalentes ao Apps Script (motor, interface, modelo, agendador) e recuperação da Orbita-Extension | ENCERRADA; publicada em 27/11 (`209b62f0`), e-mail e financeiro do legado em produção; G parcial (cliente Chromium não localizado) | [rodada R158](rodadas/LICITA-ROD-20261126-158-notificacoes-orbita-extension.md) |
| [LICITA-ROD-20261127-159](rodadas/LICITA-ROD-20261127-159-auditoria-funcional.md) | Auditoria funcional de ponta a ponta; anexos dos boletos migrados | ENCERRADA; publicada (`4eced35a`); L1 e L2 corrigidas, L4–L8 pendentes; Docker 28/28 integrações | [rodada R159](rodadas/LICITA-ROD-20261127-159-auditoria-funcional.md) |
| [LICITA-ROD-20261127-160](rodadas/LICITA-ROD-20261127-160-continuidade-legado.md) | Continuidade operacional do legado (L4/L5) e plano R160–R166 consolidado | ENCERRADA; publicada (`a2ab022b`); revisão independente pendente; Docker 30/30 integrações | [rodada R159C](rodadas/LICITA-ROD-20261127-160-continuidade-legado.md) |
| [LICITA-ROD-20261127-161](rodadas/LICITA-ROD-20261127-161-nucleo-pncp.md) | R160: núcleo PNCP (adaptador oficial, descoberta, cache M019) | RELATORIO_RECEBIDO; não publicada; Docker 30/30 integrações | [rodada R160](rodadas/LICITA-ROD-20261127-161-nucleo-pncp.md) |
| [LICITA-ROD-20261129-162](rodadas/LICITA-ROD-20261129-162-radar-licitacoes.md) | R161: radar de licitações (consulta ao PNCP, sessões M020, tela) | ENCERRADA; publicada (`61d0726d`); teste humano pendente; Docker 31/31 integrações | [rodada R161](rodadas/LICITA-ROD-20261129-162-radar-licitacoes.md) |
| [LICITA-ROD-20261208-163](rodadas/LICITA-ROD-20261208-163-calculadora-difal.md) | R161B: imposto sobre a compra (DIFAL) na calculadora de preços | ENCERRADA; publicada conforme confirmação do gestor em 09/12/2026 | [rodada R161B](rodadas/LICITA-ROD-20261208-163-calculadora-difal.md) |

| [LICITA-ROD-20261209-164](rodadas/LICITA-ROD-20261209-164-edicao-cotacoes.md) | R161C: edição e exclusão lógica de cotações | RELATORIO_RECEBIDO (publicada; smoke humano pendente) | Worker `5be9bebe` / SHA `3d7ff5e`; [rodada R161C](rodadas/LICITA-ROD-20261209-164-edicao-cotacoes.md) |
| [LICITA-ROD-20261209-165](rodadas/LICITA-ROD-20261209-165-cotacao-compra.md) | R161D: cotação vinculada à licitação e importação em compras | RELATORIO_RECEBIDO (CI anterior PASS; revisão/release preparados, reteste pendente; produção R161C) | [rodada R161D](rodadas/LICITA-ROD-20261209-165-cotacao-compra.md) |
