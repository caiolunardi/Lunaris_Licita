# ADR F7 — Caixa compreensível e recebimentos reais

- **Corte:** 08/11/2026, America/Sao_Paulo.
- **Origem:** [PR draft #28](https://github.com/caiolunardi/Lunaris_Licita/pull/28) sobre o HEAD validado F6 bba7b4b107808e9c128ca7326f54e7e76402ab1e. Sem merge, deploy ou migração.
- **Mandato de produto:** permitir que uma pessoa sem conhecimentos contábeis responda "o que devo pagar, já paguei, já recebi, ainda falta receber e quanto posso gastar este mês?". Sem prometer precisão que o banco não fornece.

## Decisão 1 — Quatro números com significado inequívoco

1. **Ainda precisa pagar:** títulos em aberto até o fim do mês, incluindo atrasados de meses anteriores, mais recorrências ainda não materializadas. O título gerado da competência substitui a regra recorrente no mesmo mês, inclusive quando cancelado. Datas desconhecidas de saída invalidam a autorização de gasto, não viram zero.
2. **Já pagou no mês:** quitações ativas, após retirar os desfazimentos. Pagamentos que já saíram não podem ser subtraídos outra vez do saldo bancário atual digitado.
3. **Já entrou de verdade:** somente eventos RECEBIMENTO efetivos, ativos (sem estorno), datados até hoje, separando retenções do dinheiro efetivamente recebido. Não confundir nota emitida, parcela ou atestado de retenção com crédito.
4. **Ainda pode entrar no mês:** somente saldo ainda não liquidado de parcelas de contas_receber F6 com vencimento no mês. Não somar previsões ao saldo disponível. Parcelas sem vencimento não são arbitrariamente distribuídas.

## Decisão 2 — Quanto posso gastar: cálculo conservador

Para o **mês corrente**, somente com saldo bancário atual **informado pelo usuário** (não obtido pelo sistema), reserva opcional, despesas cadastradas e conferência explícita:

    LIMITE_ESTIMADO = max(0, SALDO_ATUAL_INFORMADO
                            - DESPESAS_NAO_PAGAS_ATE_O_FIM_DO_MES
                            - RESERVA_ESCOLHIDA)

Se negativo, mostrar zero de folga e quanto falta para as obrigações/reserva. Se não houver saldo informado ou confirmação das contas, status "Ainda não calculado". Se uma saída tiver valor/dia/proveniência inconferidos, ou ACL bloqueada, também não exibir limite de gasto. Mês não atual oferece previsão, não um limite sobre saldo de hoje. Nunca contar receita prometida, notas, valor retido nem quitação antiga como dinheiro novo. Nada do saldo bancário digitado vai para o servidor ou localStorage; apenas estado React volátil. O resultado **não é saldo bancário conciliado**, nem limite garantido para despesas não cadastradas.

## Decisão 3 — Reutilizar integralmente a R7

- NF da F6 já insere contas_receber/parcelas; F7 **não cria nem duplica** essas parcelas. Usa v_contas_receber_saldos e v_recebimentos_ativos; não credita nota emitida automaticamente.
- Registro parcial por R7 `registerCredit`, limitado ao saldo nominal, com campo de dinheiro depositado separado da retenção. Retenção positiva exige `retencao_atestados` com documento e versão VERIFICADOS, por ADMIN via `attestRetention`; sem PDF inventado. Data de crédito futura não prova entrada e é recusada no BFF.
- Reversão por `reverseCredit` acrescenta evento ESTORNO sem apagar o original nem transferir dinheiro pelo banco. Ajuste de vencimento em contas_receber por CAS + D1.batch + journal + audit, apenas NATIVO VALIDADO, NF ativa, sem qualquer crédito anterior.
- Dados em centavos inteiros (BigInt nos cálculos), prazo brasileiro America/Sao_Paulo, datas civis verificadas e sem absorver LEGADO não conferido em soma falsa.

## Decisão 4 — Privacidade, ACL e arquitetura

- React lazy em `web/ui/src/cash/`; Visão geral `/` exibe cockpit quando há empresa ativa, preservando demonstração F0 para visitante sem empresa; `/contas-receber` é a lista/ficha. F3 `/financeiro`, `/contas-pagar` e `/recorrencias` continuam.
- Worker `web/ui/worker/f7-cashflow.mjs` e função pura `f7-cashflow-math.mjs` somente Workerd local. JWT Access RS256/JWKS, sessão R7, empresa ativa, papel, ACL negativa em contas, NF, empenhos, licitações e movimentos; qualquer bloqueio relevante impede agregado inteiro, inclusive ADMIN. Busca com cursor e escopo; limite 5000 linhas/500 movimentos para rejeitar resposta incompleta. Mutação protege Origin, JSON 8KiB, intentId e idempotência.
- Somente hosts locais + flags F1/F7 `test_local_only` + D1 local; Wrangler sem binding/flag ou rota remota, workers_dev=false, preview_urls=false. Sem API de banco, D1/R2 remoto, Access real financeiro, Google Drive ou secrets.

## Decisão 5 — Gate de performance com significado correto

O verificador antigo `web/ui/scripts/check-bundle.mjs` somava **todos** os chunks lazy e os chamava erroneamente de JS inicial. F7 passa a medir separadamente: entrypoint e imports estáticos <= 120KiB gzip; cada chunk carregado sob demanda <= 40KiB; soma de todo JavaScript <= 240KiB; CSS <= 32KiB. Não reduzir guardrails do primeiro carregamento; a mudança reflete a transferência real, não uma autorização para carregar todo o app na abertura.

## Restrições de aprovação

A implementação de uma UX de baixa complexidade numérica não é prova de que ela seja "perfeita". Testes automatizados de cálculo, fluxo e breakpoints devem ser complementados por observação com pessoas leigas, acessibilidade/teclado/contraste, LCP/INP em campo e teste de concorrência/auditoria adversarial. R7 E5 funcional e E6 seguem OPEN e bloqueiam release, mas não o desenvolvimento local das etapas seguintes.

[Contrato de API](F7_API_CONTRACT_V1.md) · [matriz de provas](F7_TEST_MATRIX_V1.md) · [avaliação de iniciantes](F7_USABILIDADE_INICIANTES_V1.md) · [rodada 030](../../contexto/rodadas/LICITA-ROD-20261108-030-f7-caixa-recebimentos.md) · [handoff F7→F8](../../contexto/HANDOFF_F7_F8_20261108.md).
