# LICITA-ROD-20261111-072 — Cancelamento F3 confirmado na listagem de PROD

- Evidência: screenshot fornecido pelo responsável em sequência à rodada 071.
- Host de referência: `https://licita.lunaris.dev.br`; empresa `Lunaris DEV`.
- Estado: **CANCELAMENTO VISÍVEL NA LISTAGEM**; reconciliação do total mensal ainda pendente.

## Prova visual

O responsável relatou ter executado a ação `Cancelar título` e que o registro desapareceu da listagem com filtro `Em aberto`. Ao selecionar o filtro `Canceladas` em `Contas a pagar`, a captura mostra exatamente um registro, com descrição principal `Lunaris DEV`, complemento `chat GPT`, vencimento `2026-11-15`, valor `R$ 100,00` e situação `Cancelado`. O registro continua disponível para `Abrir ficha`.

**Conclusão delimitada:** a ação de cancelamento foi refletida no estado do registro, que permanece consultável por filtro em produção. Isso não é exclusão física e não demonstra pagamento. Não há evidência visual independente do journal de auditoria, teste F5 após cancelamento ou do impacto do cancelamento no resumo mensal nesta rodada.

## Próxima verificação

Abrir `Fluxo mensal`, selecionar novembro de 2026, conferir se `Total conhecido de compromissos` passou de R$ 100,00 para R$ 0,00 e se o título cancelado saiu da composição de obrigações ativas. Se houver diferença, investigar regra de totalização sem criar novos dados. Evitar novos pagamentos fictícios, migrações, bootstrap ou SQL destrutivo.

F3 foi validado no cenário básico de criação, leitura, consolidação antes do cancelamento e visualização do estado cancelado. Baixas/desfazimentos, recorrências, ACL negativa, auditoria exaustiva e R7 E5/E6 continuam pendentes.
