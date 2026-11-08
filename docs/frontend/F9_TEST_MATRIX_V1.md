# F9 — matriz de provas, segurança e continuidade

- Nova CI: `.github/workflows/f9-tools.yml`.
- Node puro: `web/integration/f9-price-math.test.mjs`, matemática com BigInt, margem/markup, round conservador inclusive lote fracionário e comissão de 1 centavo.
- Workerd/D1: `web/integration/f9-miniflare.test.mjs` com 13 migrations, Miniflare, JWT RS256 assinado e duas empresas sintéticas.
- Vitest: `web/ui/src/tools/types.test.ts`, entrada pt-BR e equivalência com fórmula do Worker.
- Chromium: `web/ui/tests/e2e/f9.spec.ts` em 390/768/1280 pixels, demo sem persistência, trocas de tenant, ajuda e rotas F9 bloqueadas sem flag.
- Regressões: todos os workflows F0–F8 mais bootstrap/context/v1 (total esperado **11 workflows**, não 10). Conclusão só com 11/11 SUCCESS no **mesmo HEAD documental final**, sem mascarar pendências E5/E6.

| Gate | O que comprovar |
| --- | --- |
| Matemática financeira | R$80 custo, R$100 venda: 20% margem, 25% markup; frete, comissão, quantidade fracionária, teto de centavos, denominador inviável e overflow |
| Consulta não é gravação | CONSULTA pode usar /pricing sem inserir linha; somente OPERADOR/ADMIN salva `cotacoes_precos`, operação e evento |
| Integridade/replay | Mesmo intent+conteúdo repete, mudança com mesmo intent falha, entrada inválida rejeitada, versão da fórmula íntegra |
| Tenant, sessão e ACL | Token forjado/expirado, sem sessão, empresa distinta, cotação oculta não listada; Origin falsificada recusada |
| Preferências | CAS `expectedValue`, allowlist de duas chaves, escrita ADMIN e auditada, rejeita segredo arbitrário |
| Notificação desativada | Dias/horários e destinatários locais em D1, `ativo=0`, remetente NULL, nenhuma `notificacoes_envios` criada, 503 sem flags; sem e-mail real |
| Preview de faturas | Somente títulos NATIVO/VALIDADO/ABERTO com vencimento futuro, ACL/grupos fail closed, sem resumo vazio disparado, `sent:false` |
| IAM | Listagem ADMIN, revogação CAS com motivo/confirmação, proíbe self e ADMIN sem quorum seguro, restrição R7 deny-only, tenant distinto recusado |
| Auditoria | Metadados de eventos/operações, paginados, ADMIN-only, sem segredo/plano_json/payload_privado_ref |
| UX | Formulário por etapas, valor em vírgula, explicação de margem/markup, ajuda pesquisável, alertas nunca prometem e-mail, 390/768/1280 sem scroll horizontal |
| Release | Wrangler sem D1/R2 remotos, flags F9 e email sender; sem deploy/merge/migrations/OAuth/Drive |
| Contexto | rodada 032, decisão, API, provas, roteiro UX, handoff F9→F10, AGENTS/START_HERE/STATUS/CONTINUIDADE/PENDENCIAS/RODADAS/plano/readme indexados; verificador context/v1 zero erros |

**Pendências separadas:** R7 E5 funcional/E6 auditoria independente, operação real de e-mails e identidade do remetente, cron, controle de entrega INCERTO, pesquisa com usuários iniciantes, acessibilidade com teclado/leitor de tela, volumetria/concor­rência de D1, revisão adversarial externa. CI local verde não autoriza HML/PROD.

[decisão](ADR_F9_FERRAMENTAS_ADMIN_V1.md) · [contratos](F9_API_CONTRACT_V1.md) · [handoff](../../contexto/HANDOFF_F9_F10_20261108.md).

## Provas do checkpoint funcional

**Checkpoint funcional F9 SHA `a3fe0002fc6d4ae4f2f772e847462360cd790e22`:** [F9 6/6 testes BigInt/margem + 17/17 Workerd/D1/JWT/ACL](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919225); [Fase 1](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919321), [Fase 2](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919181), [Fase 3](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919163), [Fase 4](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919183), [Fase 5](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919222), [Fase 6](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919206), [Fase 7](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919203), [Fase 8](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919337) SUCCESS; [CI raiz 165/165 testes Node + 130/130 Workerd + verificador context/v1 zero erros no checkpoint pré-rodada](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919246). [F0/UI Chromium e orçamento](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42520919226) devem ser reconfirmados no HEAD final. **Para F10, exigir 11/11 workflows verdes no SHA documental definitivo, e não inferir de um checkpoint parcial.**

Revalidar número total de testes, Chromium e contexto no SHA documental final; o preview de e-mails não é envio.
