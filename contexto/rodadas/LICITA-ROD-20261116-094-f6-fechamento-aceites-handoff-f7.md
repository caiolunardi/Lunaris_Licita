# LICITA-ROD-20261116-094 — F6: correção de aceites cumulativos e transição para F7

- **ID:** `LICITA-ROD-20261116-094`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `PREPARADA`

## Escopo e decisão

A F6 já possui backend Workerd/R7, JWT/Access/ACL, remessas fracionadas por compra-item, metadados/rastreio de entrega, aceite/recusa cumulativos, nota interna de venda, contas a receber, conciliação monetária e retificação. A PR #46 passou 69/69 Vitest, 19/19 Miniflare F6 e build; foi publicada no site e teve a coluna Compra / fornecedor vista pelo operador em produção. **Não reimplementar esses ciclos nem gerar novas transações fictícias no D1 PROD.**

Esta rodada trata falhas do último quilômetro descobertas na inspeção do React.

## Problema confirmado no código antes da correção

Em `changeAcceptance`, ao editar **apenas** a quantidade aceita, a UI criava um rascunho `{yes: valorDigitado, no: "0", reason:""}`, mesmo quando a linha D1 já tinha `quantidade_recusada_mil > 0` e `motivo_recusa` preenchido. Ao enviar, o front podia **zerar a recusa anterior** e perder o motivo sem intenção do operador. Como a API R7 recebe totais cumulativos (não deltas), essa falha é material.

O formulário também nomeava o estado `ENTREGUE` como “aceite completo obrigatório”, mas a regra R7 permite concluir conferência se **todas as quantidades foram decididas (aceitas + recusadas)**; recusa não é aceite. A API exigia `dataEntrega` e completude, mas o formulário não prevenia a tentativa antes do POST.

## Implementação

1. `changeAcceptance` agora preenche quantidades e motivo das linhas lidas do D1, preservando os campos que o operador não mudou. O salvamento usa `??`, não `||`, portanto o campo intencionalmente esvaziado é inválido, não restaurado silenciosamente. Os rascunhos são limpos ao abrir outra ficha ou carregar uma versão atualizada, evitando reaplicar dados anteriores após CAS.
2. `shipmentConference` é função pura sem somar unidades incompatíveis; verifica por **linha** quantidades aceitas + recusadas = enviada. Dado desconhecido/inconsistente não libera o encerramento. Detalhe informa progresso de itens completamente classificados; a opção `ENTREGUE` só é habilitada na UI quando todos estiverem conferidos. `dataEntrega` continua obrigatória, inclusive validada antecipadamente no frontend; o Worker mantém o gate D1 existente.
3. E2E de demonstração: registra aceites e recusas mistos, exige motivo, testa que `ENTREGUE` está desabilitado antes da conferência e habilitado depois; salva metadados de entrega sem crédito bancário.
4. Handoff F6→F7: na lista e ficha das notas internas há botão **Acompanhar parcelas na F7**, navegando para `/contas-receber` sem disparar registro de crédito. Texto explicita que nota, conciliação e previsão de parcelas não significam dinheiro recebido; a F7 exige conferência bancária antes de marcar crédito.
5. Testes Vitest do helper, regressão React que edita apenas a quantidade aceita preservando `quantidade_recusada_mil` e `motivo_recusa`, regressão de navegação F6→F7, Playwright 390/768/1280 atualizado.

## Provas e limites

- Testes **novos ainda não executados** no HEAD desta branch. Os 69/69 Vitest e 19/19 Workerd da PR #46 pertencem ao baseline anterior; não declarar que validam esta correção até recompilar/testar.
- `web/ui/worker/f6-fulfillment.mjs`, `web/src/r7/*`, migrations, D1, Access, bindings e Worker F7 **não foram alterados** por esta rodada.
- Os dados de ensaio de `Anagato Informática` já persistidos em produção continuam identificados em P244. **Não realizar escrita remota sintética** para validar esta alteração.
- `ENTREGUE` é marcador de conferência de destino dos itens, incluindo recusas; não representa aceitação integral, recebimento financeiro ou liquidação do órgão.
- Recebíveis futuros seguem na F7, que é módulo já implementado; abertura de rota não é lançamento nem conciliação bancária.
- R7 E5/E6 e auditorias finais ainda têm gates independentes.

## Gate de integração

Rodar no clone Windows da branch, preservando o lockfile local:

```powershell
npm --prefix web/ui test
npm --prefix web/ui run build
$env:LICITA_PYTHON = (& py -3 -c "import sys; print(sys.executable)").Trim()
node --test web/integration/f6-miniflare.test.mjs web/integration/f7-miniflare.test.mjs
```

A suíte Playwright F6 demonstração em Chromium é recomendada para o fluxo novo; se indisponível, manter ressalva explícita. Com Vitest/build/Miniflare verdes, integrar PR F6, publicar pelo fluxo corrente e validar apenas em leitura. Somente fechar a **F6 funcional local** após provas da nova branch; homologação remota de escrita legítima segue gate específico e não pode ser substituída por ensaio fictício PROD.
