# LICITA-ROD-20261111-081 — F4: modalidades em dropdown, demanda de precificação por item e primeira ficha com resultado

- Data: 2026-11-11 (America/Sao_Paulo).
- Repositório canônico privado: `caiolunardi/Lunaris_Licita`.
- Estado: **DROP-DOWN F4 CORRIGIDO NA MAIN, VALIDAÇÃO ESTÁTICA PASS, BUILD/PLAYWRIGHT/DEPLOY AINDA NÃO EXECUTADOS**. **Precificação F9 existe, integração direta F4↔F9 ainda não implementada.**

## Evidência enviada pelo responsável

1. Captura do formulário `Nova licitação` preenchido: órgão cadastrado IME-USP, processo `123456789`, ano `2026`, modalidade digitada `Dispensa`, participação `PENDENTE`, situação `Em análise`. Responsável sugeriu substituir entrada de texto livre por dropdown.
2. Captura posterior da ficha do processo `123456789` demonstra item `ar condicionado split 9000 btu`, 4 UN previstas, resultado `Ganho`, 4 unidades ganhas, valor final unitário **R$ 3.200,00**, banner `Resultado do item registrado pela R7, sem criar empenho.` Nenhum empenho gerado, documento vinculado ausente na captura. Isto prova **criação/consulta do processo e item e operação de resultado visíveis na UI**, com mensagem de registro; **não houve confirmação explícita de F5 após essa operação**, nem verificação SQL/auditoria independente. Não inferir que o processo é real ou que houve venda/faturamento.
3. Usuário perguntou onde inserir **preço de custo, impostos, frete e margem** para precificação antes da licitação.

## Diagnóstico do código

- F4 `web/ui/src/tenders/TenderPage.tsx` atualmente grava `modalidade` como texto, mostra `valor_proposta_unit_cent` no formulário do item e `valor_final_unit_cent` no resultado; **não tem custo, tributos ou margem por item**.
- F5 `web/ui/src/commercial/CommercialPage.tsx` registra **custo de compra**, frete, outros custos e prazos **após o empenho/compra**. Não substitui a análise de rentabilidade anterior à licitação.
- F9 `web/ui/src/tools/PricingTool.tsx` já tem **Calculadora e cotações** com quantidade, custo unitário, custos extras totais, taxas sobre a venda (%), margem desejada, preço pretendido e resultado calculado pelo Worker, cotação opcional salva no D1 `cotacoes_precos`. Não é venda/pagamento. **As taxas estão agregadas em percentual; não há cálculo tributário automático por regime nem vínculo automático à licitação/item.** A entrada de impostos aplicáveis deve ser informada e conferida, sem alíquotas presumidas.
- Fonte normativa consultada: Lei 14.133/2021 art. 28 enumera pregão, concorrência, concurso, leilão e diálogo competitivo. Dispensa e inexigibilidade integram contratação direta (art. 72). Portal PNCP pode expor categorias administrativas mais amplas; a interface evita tratá-las como modalidades no mesmo grupo.

## Correção frontend implementada na main

- `web/ui/src/tenders/TenderPage.tsx`: substituído campo de texto de modalidade por seletor **Modalidade / forma de contratação**. `<optgroup>` distingue **modalidades de licitação** (pregão eletrônico/presencial, concorrência eletrônica/presencial, concurso, leilão, diálogo competitivo), **contratação direta** (Dispensa, Inexigibilidade) e **procedimentos auxiliares** (Credenciamento, Pré-qualificação, Manifestação de interesse). O valor `Dispensa` já cadastrado é preservado literalmente.
- Em edição, valores antigos ou não padronizados que não constem da lista são preservados como opção `(valor já cadastrado)`, **sem migração, regravação ou descarte silencioso**.
- `web/ui/tests/e2e/f4.spec.ts`: teste de seleção `Dispensa` e confirmação de exibição do valor na ficha dentro do fluxo sintético já existente.
- Checagem estática remota pós-escrita confirma seletor, grupos, proteção legado e regressão de teste (**PASS**).
- **NÃO executados:** build TypeScript/Vite, Playwright, deploy ou smoke em produção. Nenhum Worker backend, banco, schema, migration ou dado alterado pelo assistente.

## Próximo aprimoramento funcional sugerido (A IMPLEMENTAR EM RODADA SEPARADA)

Adicionar à **ficha de cada item F4** seção `Precificação e rentabilidade`, reutilizando o motor calculador F9 (não duplicar fórmula). Por item, permitir:
- custo unitário de aquisição estimado, quantidade, frete, seguro/embalagem e outros custos rateados; taxas de comissão e tributos efetivos configuráveis; margem-alvo;
- preço mínimo sustentável, preço de proposta, preço/lance final, lucro e margem projetada; cenários e comparação;
- vínculo audível da cotação F9 com `licitacao_id` **e `licitacao_item_id`** mediante migração e contrato futuros, preservando snapshots/versionamento e histórico e isolando tudo por empresa;
- não pressupor impostos fixos ou motor fiscal automático. Avaliar ICMS, ISS, Simples, substituição tributária, diferencial, frete conforme operação e orientação contábil; não tratar tributação de compra igual à de venda. Evitar registrar custos comerciais como títulos a pagar.
- separar **previsão anterior à licitação** de **custos reais da compra F5** e **receita real F6/F7**; nenhum resultado `Ganho` cria empenho, faturamento ou saldo bancário automaticamente.

Este é um plano de melhoria **não implementado** nesta rodada. A prioridade imediata é orientar o operador a usar a ferramenta F9 existente e promover o dropdown para PROD após build bem-sucedido. Prosseguir prova F4 após F5, depois F5–F10. Pendências de R7 E5/E6 e migração legado permanecem.
