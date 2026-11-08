# LICITA-ROD-20261108-032 — F9 cotações, notificações e administração

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261108-032`
- **Estado da rodada:** `ENCERRADA` — exclusivamente implementação/testes locais, sem E5/E6, UX real ou homologação de release.
- **Corte/fuso:** 08/11/2026, America/Sao_Paulo.
- **Mandato:** cumprir as vistas F9 planejadas S18–S19, conectar front a BFF/D1 local, respeitar IAM e zero e-mail externo, documentar handoff F10.
- **PR:** [#30](https://github.com/caiolunardi/Lunaris_Licita/pull/30), draft sobre F8 [#29](https://github.com/caiolunardi/Lunaris_Licita/pull/29), base `80671eb59beeb7c07e66c1e2bb3e9b072970f7f0`.
- **Âncora:** Licita-Round: LICITA-ROD-20261108-032.
- **Portas:** F9_REMOTE=BLOCKED, R7_E5_FUNCIONAL=OPEN, R7_E6=OPEN, MAIN/DEPLOY/MIGRACAO=NO.

## Entrega local

- Rotas React lazy `/cotacoes`, `/notificacoes`, `/configuracoes`, `/equipe`, `/auditoria`, `/ajuda`, com navegação/tema F0, help estático versionado e demos separadas por empresa. Screens 390/768/1280 e teclas/campos validáveis.
- Cálculo percentual determinístico `web/ui/worker/f9-price-math.mjs`: custo em centavos, quantidade milésima, comissão em basis points, preço mínimo e lucro, margem sobre venda versus markup sobre custo. Verificação de margem após arredondamento para cima da comissão evita anunciar preço que não atende a meta mesmo com quantidades fracionárias mínimas. `/pricing` apenas calcula e admite CONSULTA; `/quotes` cria/lista cotações nativas via D1 e journal idempotente, sem criar crédito bancário, NF, receita ou obrigação.
- Notificações `notificacoes_preferencias/destinatarios/envios`: opções e destinatários persistidos localmente com `ativo=0` e remetente NULL. Preview de títulos ABERTOS futuros, NATIVO/VALIDADO e ACL autorizada; vazio não gera e-mail. Outbox consultado, nunca disparado; sem `reserveNotification`, `dispatchNotification`, `sender.send` ou cron real. Destinatários inativos preservam histórico e motivo.
- Configurações ADMIN com allowlist limitada a dicas para iniciantes e antecedência 1–60 dias, CAS e operação auditada, sem credenciais.
- Equipe ADMIN lê papéis autorizados, revoga operadores/consultores via IAM R7 CAS com justificativa e confirmação, impede self e outros ADMIN (sem quorum transacional seguro). Restrições negativas READ/WRITE/ALL e seleção de registro autorizado, auditoria sem expor payload ou segredo. ACL negativa sobre listagens também preservada.
- `web/ui/worker/f9-tools.mjs`, `f9-price-math.mjs` e suite Workerd com migrations `0001..0013`, JWT Access RS256/JWKS, sessão ativa e company role, Origin estrita POST/PATCH, flags `F1_RUNTIME_ENABLED=F9_RUNTIME_ENABLED=test_local_only` e hostname local; nenhuma alteração na base ou cloud real.
- Central de ajuda `help.ts` cobre acesso, dinheiro, recebimentos, pagamentos, versão documental, preços, avisos, segurança e auditoria com português simples; sem IA.
- Matriz e decisão: [ADR F9](../../docs/frontend/ADR_F9_FERRAMENTAS_ADMIN_V1.md), [API](../../docs/frontend/F9_API_CONTRACT_V1.md), [testes](../../docs/frontend/F9_TEST_MATRIX_V1.md), [roteiro UX](../../docs/frontend/F9_USABILIDADE_INICIANTES_V1.md), [handoff F9→F10](../HANDOFF_F9_F10_20261108.md).

## Evidências e separação de gates

- **Workflow específico F9:** `.github/workflows/f9-tools.yml` com matemática independente (5 testes + prova volumétrica de arredondamento após patch), Worker D1 JWT/ACL e gates de não envio/sem flag pública. Testes `web/integration/f9-price-math.test.mjs`, `f9-miniflare.test.mjs`, `web/ui/src/tools/types.test.ts`, `web/ui/tests/e2e/f9.spec.ts`.
- **Checkpoint inicial comprovado:** `6c8b0be18a3cb10ee404b7f14b62bbf3ed90c769`: 5/5 matemática + 16/16 Workerd. A partir de `97a28aee1cec0151225683e7116ac48cb85e0361` adicionados testes de centavos e de ADMIN quorum; o resultado exato deve ser conferido nos 11 workflows no HEAD FINAL desta rodada. Não extrapolar contagens anteriores para novas revisões.
- **Critério de fechamento local:** 11/11 GitHub Actions SUCCESS no mesmo HEAD final, F9 tests, F0 Vitest/Playwright, regressões F1–F8, raiz `context/v1` 30 rodadas e zero erros. Não confundir com auditoria E6 independente.
- **Permanecem abertos:** envio real de e-mail, autenticação e identidade do remetente, planejamento cron e quota, R2/Drive externo, guarda documental de 24 meses, migração de dados, homologação E5 e auditoria E6, configuração de ADMIN com quorum dedicado, UX real com leigos, testes a11y e segurança de produção.
