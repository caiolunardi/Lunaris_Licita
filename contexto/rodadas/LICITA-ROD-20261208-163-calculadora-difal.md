# R161B — Imposto sobre a compra (DIFAL) na calculadora de preços

- **ID:** `LICITA-ROD-20261208-163`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ENCERRADA`
- **Detalhe operacional do estado:** `R161B_READY_FOR_AUTHORIZED_PUBLICATION`. Homologação técnica do implementador. Produção inalterada.
- **Observação de numeração:** o registro sequencial 163 corresponde a um ajuste R161B, fora das etapas R162–R166 do plano.
- **Branch:** `feat/r161b-calculadora-difal-20261208` (a partir de `main` `aefb764`)

## Mandato

Pedido do gestor em 08/12/2026: a calculadora de preços (Cotações, F9) não permitia informar imposto na compra, como a DIFAL. A precificação de itens da licitação (F4) já tinha "Tributos não recuperáveis na compra (%)" na fórmula v3; a calculadora avulsa seguia na fórmula v1.

## Resultado

A calculadora passa a usar a fórmula v3 do mesmo motor (`web/ui/worker/f9-price-math.mjs`): novo campo "Impostos sobre a compra, como a DIFAL (%)", até 4 casas, aplicado sobre quantidade × custo e somado ao custo total antes da margem; "Taxas sobre a venda" segue como um único percentual (`otherFeeBps`, `taxBps` = 0). O Worker aceita salvar cotações v1 (legado) ou v3, sem misturar campos; cotações antigas ficam como estão (`versao_calculo` 1). Sem migration: a entrada e o resultado ficam em `entrada_json`/`resultado_json` com `versao_calculo` 3. Local: UI 126 testes, typecheck e build com orçamento; Worker F9 18/18 e motor 11/11; unitários 380.

## Pendências

1. Autorização do gestor para merge e deploy protegido.
2. Teste humano na tela Cotações em produção.
