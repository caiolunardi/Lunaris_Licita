# LICITA-ROD-20261110-043 — Integração funcional F1–F7 produtiva

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261110-043`
- **Estado da rodada:** `EM_EXECUCAO`
- **Corte:** 2026-11-10, America/Sao_Paulo

## Mandato
F0–F10 visuais já concluídas. Responsável determinou foco EXCLUSIVO em ligar frontend às funcionalidades reais e continuar entregando módulos diretamente à `main`; auditorias abrangentes e revisões independentes somente no final.

## Implementações na main
- Modo produtivo F1/F2 adicionado a `web/ui/worker/a1-runtime-gate.mjs`; F3–F7 em `web/ui/worker/a2-runtime-gate.mjs`. Reutiliza handlers existentes JWT/D1/tenant/ACL e não altera as rotas HML sintéticas.
- Telas e estados de identidade, fornecedores/órgãos, financeiro, licitações, compras, empenhos, remessas, notas e caixa tiveram mensagens ajustadas ao ambiente produtivo.
- Testes de contrato novos em `web/tests/f1f2-production-gate.test.mjs` e `web/tests/f3f7-production-gate.test.mjs`; **não executados no ambiente local/CI durante esta rodada**.
- Documento operacional compacto: [Integração funcional F1–F7](../../docs/operations/INTEGRACAO_FUNCIONAL_F1_F7_PRODUCAO.md).

## Estado verdadeiro
`CODE_MAIN=YES`; `PRODUCTION_D1_BINDING=NO` no `wrangler.jsonc` atual; `PRODUCTION_F1_F7_ENABLED=NO` por ausência de bindings/flags; `CLOUDFLARE_DEPLOY_CURRENT_SHA=NAO_VERIFICADO`. Nenhuma migration, bootstrap, operação financeira real, alteração remota no D1, R2 ou segredos. A2 HML sintética mantém condições anteriores.

## Continuação objetiva
Completar a ligação D1 produtiva uma única vez (banco próprio, schema 0013, usuário/admin+empresa, ACCESS vars e flags); então F1–F7 aproveitam os handlers já existentes. **Não reiniciar fase visual nem repetir testes A1 já aceitos.** Prosseguir com F8 documentos e F9/F10 quando F1–F7 ativos. Migração dos dados legados e auditoria ampla ficam para o final.
