# LICITA-ROD-20261116-094 — F6: correção de aceites cumulativos e transição para F7

- **ID:** `LICITA-ROD-20261116-094`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ACEITE_FUNCIONAL_LOCAL_APROVADO; PR47_MERGED; DEPLOY_PROD_PENDENTE`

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

- Testes **NOVOS EXECUTADOS E APROVADOS no clone Windows**, conforme saída integral recebida em 17/11/2026: Vitest 72/72 (16 arquivos), TypeScript/Vite/budget PASS, F6+F7 Miniflare 37/37 e Playwright F6 Chromium 4/4 (390/768/1280 e fail-closed).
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

## Evidência de aceite local — 17/11/2026

O responsável forneceu saída integral do PowerShell a partir de `D:\Projetos\Lunaris_Licita`, rastreando `origin/fix/f6-aceite-parcial-semantica-20261117`. O `web/ui/package-lock.json` continuou modificado apenas no Windows, sem reset nem promoção nesta rodada.

| Prova | Resultado |
| --- | --- |
| `npm --prefix web/ui test` | **16/16 arquivos, 72/72 testes PASS**, 0 falhas |
| `npm --prefix web/ui run build` | **tsc --noEmit PASS, Vite Worker/client PASS, F0_BUDGET_PASS** |
| `node --test web/integration/f6-miniflare.test.mjs web/integration/f7-miniflare.test.mjs` | **37/37 PASS: 19 F6 + 18 F7**, 0 falhas, skips ou cancelamentos |
| `npm --prefix web/ui run test:e2e -- f6.spec.ts` | **4/4 PASS no Chromium**, fluxos F6 em **390/768/1280 px**, mais endpoint fail-closed |

O resultado comprova a regressão do formulário de conferência cumulativa e o caminho visual da nota interna até A receber, além das verificações de identidade/tenant, CAS e no-double-credit cobertas pela suíte F7 existente. O teste Playwright passou; **não persistiu documento bancário, fiscal ou nova remessa em PROD**, pois roda na prévia sintética.

**Ressalvas finais:** esses testes não equivalem a homologação de operações autênticas de F6 em D1 PROD nem a auditorias R7 E5/E6. O aceite **funcional local** da F6 está liberado; resta merge da PR #47, build/deploy da main se autorizado e smoke somente em leitura para esta versão. A PR #48 da F7 permanece independente e precisa da própria validação no HEAD após reconciliação de contexto.

## Integração Git concluída

A PR [#47](https://github.com/caiolunardi/Lunaris_Licita/pull/47) foi integrada à `main` no commit **`8d4eb3e55426dc382c520ae911af3a5a70e4edfe`** após as provas 72/72 Vitest, 37/37 Miniflare, build/budget e 4/4 Playwright. Isso encerra a **F6 funcional local**, não comprova deploy do novo HEAD nem a homologação remota de escrita. A PR #48 F7 segue separada e precisa de provas próprias.
