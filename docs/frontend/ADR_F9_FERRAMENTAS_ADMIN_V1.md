# ADR F9 — Ferramentas administrativas com matemática auditável e comunicação desligada por padrão

- Data: 08/11/2026, fuso America/Sao_Paulo.
- Origem: F8 [PR #29](https://github.com/caiolunardi/Lunaris_Licita/pull/29), HEAD `80671eb59beeb7c07e66c1e2bb3e9b072970f7f0`, 10/10 workflows verdes.
- Desenvolvimento: F9 [PR #30](https://github.com/caiolunardi/Lunaris_Licita/pull/30), branch feat/frontend-f9-tools-admin-20261108, base F8. Escopo local e sintético; sem promoção remota.
- Objetivo: entregar calculadora/cotações, avisos, ajuda, configurações, equipe e histórico de forma que pessoa leiga entenda o que foi estimado, registrado ou somente preparado.

## Decisão 1 — Calculadora que não confunde lucro, margem e entrada financeira

Cálculo **centavos + inteiros BigInt**, quantidade em milésimos, taxas em basis points. Custo básico = arredondamento conservador para cima do custo unitário vezes quantidade; custo efetivo = básico + despesas extras. Despesa de venda = teto da receita vezes taxa de comissão. Lucro = receita estimada menos custo efetivo menos taxa de venda. **Margem** é lucro dividido pela receita; **markup** é lucro dividido pelo custo. Preço mínimo busca satisfazer a meta de margem incluindo a taxa, e usa margem de segurança de um centavo quando a comissão arredondada/quantidade fracionária derruba a meta. É proibido anunciar preço mínimo que, após os arredondamentos, gere margem inferior à meta.

O motor compartilhado mantém a fórmula v1 para entradas legadas F9 (`saleFeeBps` agregado) e acrescenta a fórmula v2 para entradas históricas F4 (`purchaseTaxCent`, `taxBps` e `otherFeeBps`) e a fórmula v3 para novas análises F4, sem reinterpretar snapshots já salvos. Na v3, `purchaseTaxPpm` representa percentual de compra em unidades de 0,0001 ponto percentual (1.000.000 = 100%); o Worker converte a alíquota em centavos sobre o total da mercadoria, antes de somar frete e demais despesas. Tributos e taxas da venda continuam arredondados para cima separadamente, e a busca do preço mínimo valida a margem após todos os arredondamentos. A fórmula v1 do F9 e os snapshots v1/v2 existentes permanecem inalterados. Somente POST /tools/pricing **sem persistência** produz estimativa calculada pelo Worker; CONSULTA pode simular, OPERADOR e ADMIN podem também **salvar cotação** separadamente em `cotacoes_precos` com versão da fórmula, entrada/resultado JSON, operação idempotente e auditoria D1. Nenhuma cotação altera `v_titulos_situacao`, `contas_receber`, saldos, banco, NFe ou comprovantes. Tributos não informados, transporte variável, riscos e edital podem alterar preços; resultado é sempre cenário, não receita realizada. A interface recebe vírgula pt-BR e rejeita ambiguidade com separador de milhar.

## Decisão 2 — Notificações confiáveis não fingem envios

`notificacoes_preferencias` guarda dias, até 3 horários e quantidade de contas; `ativo=0` e `remetente=NULL` **sempre** no comando F9. Destinatários são cadastrados no D1 local (e-mail normalizado), desativação usa versão CAS, idempotência e evento de auditoria. GET /notifications/preview só retorna contas a pagar **ABERTAS**, com vencimento futuro, valor íntegro, origem nativa conferida e ACL autorizada; se qualquer linha/agrupado for restrito, falha em vez de inventar total. Se não há contas, exibe "sem vencimentos futuros", não envia resumo zerado. Histórico consulta os estados R7 RESERVADO/INCERTO/ENVIADO sem promover nada.

R7 `notification-outbox.mjs` tem contratos de reserva/disparo e gate anti-duplicação; F9 não monta provedor de e-mail, não chama `dispatchNotification`, `reserveNotification`, `sender.send` nem cron. Nenhuma agenda salva é envio. INCERTO nunca pode ser reenviado sem conciliação humana. A identidade do remetente só pode vir de provedor real autorizado em etapa futura; não permitir remetente arbitrário na UI.

## Decisão 3 — Administração com privilégio mínimo e rastro

`configuracoes`: allowlist exclusivamente `exibir_dicas_iniciantes` (BOOLEANO) e `alertas_dias_antecedencia` (INTEIRO 1..60); mutação ADMIN com expectativa de valor anterior, transação D1, operação idempotente e auditoria. Não expor Client Secret, OAuth, JWT, buckets ou configurações de Cloudflare. A preferência de antecedência é para funcionalidades futuras; **não ativa envio**.

Equipe: ADMIN pode listar membros de sua empresa, revogar somente OPERADOR/CONSULTA com confirmação de alvo, versão CAS e motivo 8+ caracteres através de serviço R7 `revokeCompanyMembership`. Revogação do próprio usuário e **revogação de outros ADMIN na F9** negadas: sem gate de quorum transacional, duas revogações concorrentes poderiam remover todos os administradores; um fluxo supervisionado futuro precisa de contrato próprio. Sem convite, elevação de perfil ou criação de usuário. Restrições são sempre negativas `READ`/`WRITE`/`ALL` via `blockEntityForUser`; seleção guiada de LICITAÇÃO ou TÍTULO_PAGAR, status e justificativa, nunca conceder permissão positiva. Consulta de restrições aplica ACL do registro.

Auditoria: ADMIN pode consultar eventos e operações paginados por empresa. Resposta de auditoria limita-se a tipo/ação/estado/data/ator técnico, sem payload, conteúdo de arquivos, segredo, hash de tokens nem `plano_json`. Se houver negativa ACL de leitura para o administrador, relatório global falha fechado. O histórico não é editável.

## Decisão 4 — UX do usuário iniciante e segurança padrão

Rotas lazy: `/cotacoes`, `/notificacoes`, `/configuracoes`, `/equipe`, `/auditoria`, `/ajuda`. Central de ajuda versionada no Git, busca e etapas em português simples, sem IA/serviço externo. Calculadora conduz por entradas, preço mínimo e lucro, e explica margem versus markup com R$ 80 / R$ 100. Histórico diferencia simulação, cotação salva e receita efetiva. Notificações têm avisos explícitos de envio desligado. Ações de revogação exigem motivo e palavra REVOGAR.

Todos os BFFs exigem hostname local, `F1_RUNTIME_ENABLED=F9_RUNTIME_ENABLED=test_local_only`, D1 Miniflare, JWT Cloudflare Access RS256/JWKS, sessão ativa, papel e isolamento de tenant, Origin exato em POST/PATCH e cabeçalhos no-store. Wrangler público sem binding/flag D1/R2, sem e-mail, sem OAuth ou migração. A base SQL existente migrations 0001–0013 não foi alterada.

## Fora de aceite de produção

R7 E5 funcional e E6 auditoria independente ainda abertos; não operar e-mails reais, cron, integração Drive/R2 remota, liberação de dados legados, envio de push, alteração de ADMIN em produção ou dados financeiros reais. Pesquisa com pessoas leigas, acessibilidade/leitor de tela, segurança operacional e testes de carga permanecem pendentes. F10 Gabi deve ser consultiva **read-only**, com IAM hierárquica, prompt injection e custos limitados; não liberar IA real sem ADR/credenciais/autorização.

[Contrato F9](F9_API_CONTRACT_V1.md) · [matriz de testes](F9_TEST_MATRIX_V1.md) · [roteiro UX](F9_USABILIDADE_INICIANTES_V1.md) · [rodada 032](../../contexto/rodadas/LICITA-ROD-20261108-032-f9-ferramentas-admin.md) · [handoff F9→F10](../../contexto/HANDOFF_F9_F10_20261108.md).
