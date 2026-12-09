# R161B — Imposto sobre a compra (DIFAL) na calculadora de preços

- **ID:** `LICITA-ROD-20261208-163`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ENCERRADA`
- **Detalhe operacional do estado:** `R161B_DEPLOY_CONFIRMED_BY_MANAGER`. Homologação técnica do implementador em 08/12; publicação confirmada pelo gestor em 09/12/2026. Evidência técnica remota pendente.
- **Observação de numeração:** o registro sequencial 163 corresponde a um ajuste R161B, fora das etapas R162–R166 do plano.
- **Branch:** `feat/r161b-calculadora-difal-20261208` (a partir de `main` `aefb764`)

## Mandato

Pedido do gestor em 08/12/2026: a calculadora de preços (Cotações, F9) não permitia informar imposto na compra, como a DIFAL. A empresa é de São Paulo: na compra de fornecedor de outro estado paga a DIFAL, em percentual sobre o custo, que eleva o custo; na venda incide o Simples Nacional sobre o preço de venda. O gestor pediu para seguir a calculadora do sistema antigo (Apps Script 0.4, `historico/apps-script-v0.7.0/docs/CALCULADORA_DE_PRECOS.md`, e Órbita, `caiolunardi/Licita` `docs/validation/HOTFIX_ETAPA_3_1_2_PRICING_V2.md`).

## Resultado

- **Fórmula:** a calculadora passa à fórmula v3 do motor compartilhado (`web/ui/worker/f9-price-math.mjs`), a mesma da precificação de itens da licitação. Impostos da compra somados (`purchaseTaxPpm`, até 4 casas) incidem sobre quantidade × custo, não sobre o frete, como no sistema antigo; impostos e taxas da venda somados (`otherFeeBps`, até 2 casas; `taxBps` = 0) incidem sobre a receita.
- **Tela:** linhas nomeadas e removíveis (até 8 de cada), já abertas com "DIFAL" e "Simples Nacional"; resultado com custo total detalhado, preço para empatar, preço mínimo para a margem, impostos da venda e lucro; memória de cálculo por linha (centavos repartidos pelo maior resto, conciliados ao total); erro aponta o campo.
- **Worker:** devolve `breakEvenUnitCent` (preço com margem zero) no cálculo e no resultado salvo. Salva as linhas em `entrada_json.linhas` e confere que as somas batem com os totais. Linhas só com fórmula v3; cotação v1 (legado) continua aceita sem linhas. Sem migration.
- **Golden do sistema antigo:** 1 × R$ 100, DIFAL 5%, Simples 5%, margem 10% → custo R$ 105,00 e empate R$ 110,53, iguais. O mínimo para a margem dá R$ 123,56, não os R$ 123,53 algébricos: a 123,53 o Simples arredondado para cima (R$ 6,18) deixa a margem em 9,998%. O motor é conservador e garante a margem inteira.
- **Verificação local:** UI 127 testes, typecheck e build com orçamento; Worker F9 18/18 e motor 11/11; unitários 380; tela conferida no Chromium em 390 e 1280 px, sem rolagem lateral. Integrações gerais 432/445: as 13 falhas são de suítes F8 Drive/backup que exigem `python3` e também falham na `main` fora do Docker.

## Pendências

1. Merge verificado no GitHub e deploy confirmado pelo gestor em 09/12/2026; falta registrar o UUID ativo, SHA implantado e evidência do deploy protegido.
2. Teste humano na tela Cotações em produção.
3. Atualizar `web/ui/tests/e2e/f9.spec.ts`, já desatualizado antes desta rodada.

## Publicação — confirmação do gestor (09/12/2026)

O gestor informou expressamente: “eu confirmo o deploy da calculadora do difal, pode atualizar o github”. A supervisão técnica verificou que a `main` e `feat/r161b-calculadora-difal-20261208` apontavam para `eea8da69b3caef04a51831e466964f0f2dbd9988` antes do registro documental. A publicação é registrada com base nessa confirmação humana, sem inventar UUID, data exata da publicação, SHA implantado ou resultado de preflight. A versão `44ddb3e2` (republicação anterior de `aefb764` em 08/12) é referência histórica, não confirmação da versão ativa atual. A R161B não contém migration nova. Não houve novo deploy, escrita no D1 ou reexecução de testes pela supervisão nesta atualização. Os resultados de testes de 08/12 permanecem preservados, inclusive 432/445 integrações fora do Docker. Não repetir a publicação apenas para sanar a documentação; obter a evidência remota por leitura. Próximas ações: teste humano em Cotações, reteste das suítes gerais em Docker e correção do E2E F9.
