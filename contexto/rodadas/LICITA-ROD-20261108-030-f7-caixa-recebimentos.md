# LICITA-ROD-20261108-030 — F7 meu dinheiro, recebíveis e compromissos

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261108-030`
- **Estado da rodada:** `ENCERRADA` — exclusivamente código e testes locais; sem auditoria externa ou release.
- **Corte/fuso:** 2026-11-08, America/Sao_Paulo.
- **PR:** [#28](https://github.com/caiolunardi/Lunaris_Licita/pull/28), draft, branch feat/frontend-f7-caixa-recebimentos-20261108, base F6 #27 SHA bba7b4b107808e9c128ca7326f54e7e76402ab1e.
- **Mandato:** interface para leigos e domínio financeiro fim a fim, sem permitir que uma previsão vire dinheiro real.
- **Âncora:** Licita-Round: LICITA-ROD-20261108-030.
- **Portas:** F7_REMOTO=BLOCKED; R7_E5_FUNCIONAL=OPEN; R7_E6=OPEN; MAIN_MERGE=NO; DEPLOY=NO.

## Implementação

- React lazy `web/ui/src/cash` e navegação no App: quando empresa ativa, Visão geral mostra planejamento com quatro valores separados (contas pendentes, saídas pagas, créditos efetivos, receitas futuras) e agenda, mais guia em três passos sobre "Quanto posso gastar". Sem empresa, F0 permanece demonstração. Nova rota `/contas-receber` lista parcelas F6 e abre crédito parcial, comprovante de retenção ADMIN, estorno com motivo, vencimento previsto CAS.
- BFF `web/ui/worker/f7-cashflow.mjs` e `f7-cashflow-math.mjs`, Workerd+D1 local, JWT Cloudflare Access RS256/JWKS, sessão e papéis, negative ACL em receitas/despesas/itens, agregados inteiros fail-closed, reuso de registerCredit, reverseCredit, attestRetention, JSON/Origin/CAS/idempotência e journal/audit. Creditar somente com data até hoje, sem presumir PDF/Drive/SEFAZ ou extrato bancário.
- Determinismo: dinheiro estimado para gasto = max(0,saldo bancário atual informado pela pessoa menos contas ainda a pagar até fim do mês, inclusive atrasadas, menos reserva). Sem descontar pagamento anterior duas vezes, sem contar NF emitida ou retenção em caixa. Sem dados suficientes, limite indisponível; saldo/reserva somente estado do browser, sem persistência.
- Performance: verificador alterado para separar entrypoint + imports estáticos 120KiB gzip, lazy chunks 40KiB, JS total 240KiB, CSS 32KiB; antes somava todos os lazy no primeiro carregamento, uma métrica enganosa. Gate permanece estrito e mede mais dimensões.
- Suítes `web/integration/f7-miniflare.test.mjs`, `f7-cashflow-math.test.mjs`, `web/ui/src/cash/types.test.ts` e `web/ui/tests/e2e/f7.spec.ts`, workflow F7 e regressões F0–F6. Base D1 migrations 0001–0013, nenhuma alteração remota.
- Registros: [decisão](../../docs/frontend/ADR_F7_CAIXA_RECEBIVEIS_USABILIDADE_V1.md), [contrato](../../docs/frontend/F7_API_CONTRACT_V1.md), [matriz](../../docs/frontend/F7_TEST_MATRIX_V1.md), [roteiro iniciante](../../docs/frontend/F7_USABILIDADE_INICIANTES_V1.md), [handoff F7→F8](../HANDOFF_F7_F8_20261108.md).

## Evidência funcional e encerramento local

**Provas F7 no SHA f3dea2ff1d6c00fa11eec6a7a477023c77205f8b:** [25/25 testes financeiros Workerd/D1](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42514383544), [37/37 Vitest e 32/32 Chromium (390/768/1280 px)](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42514383601), [regressão F1](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42514383573), [regressão F2](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42514383533), [regressão F3](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42514383530), [regressão F4](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42514383556), [regressão F5](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42514383546), [regressão F6](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42514383515), [CI geral/context v1](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42514383554) (165 Node, 130 Workerd, verificador zero erros): **9/9 workflows SUCCESS**. Gzip entry 71249/122880, maior lazy 11247/40960, JS total 132962/245760, CSS 8802/32768 bytes. **Revalidar o HEAD documental final.**

## Gates e pendências

- Rodada ENCERRADA somente no escopo de desenvolvimento local, com CI funcional verde; reconfirmar nove workflows no HEAD documental final, sem presumir auditoria ou homologação.
- E5 funcional R7 e E6 auditoria independente continuam abertas e não bloqueiam próximos códigos locais, mas bloqueiam deploy. Nenhum banco, autenticação remota, migração, Google Drive/R2 ou segredo real foi alterado.
- Necessária sessão observada com leigos para validar linguagem; acessibilidade/teclado/contraste, LCP/INP de campo, teste externo de concorrência e backups ficam pendentes antes do release. Não declarar interface perfeita sem esse estudo.
