# Validação e homologação planejadas

## Execução atual — comprovantes 0.5.2

204 testes (181 regressões + 19 backend + 4 DOM), verificação estática e quatro roteiros Chromium. Novo roteiro cobre identidade/pasta, documento legado/reorganizado, aberto/pago, quitação, substituição/desfazer, ajuda/descarte, resposta perdida/reenvio, telas menores/temas. Backend inclui reordenação/intervenção durante upload, movimento de pais/arquivos, lixeira/permissão/URLs/chave, digest/idempotência e falhas em células/histórico.

Homologar em cópia com documentos/pastas de teste próprios: link/pasta/identidade exatos, duas contas iguais, tipos, aberto/pago, pagamento efetivo, preservar/complementar/substituir, reenvio e outro usuário autorizado. Copiar a planilha conserva links originais do Drive; não usar documentos da operação nesse ensaio. Nenhuma escrita real ou implantação nesta rodada. [Relatório/instalação](COMPROVANTES_BOLETOS_0_5_2.md).

## Execução anterior — observações 0.5.1

181 testes Node (166 anteriores + 15 novos), verificação estática e três roteiros Chromium aprovados. Novo percurso inclui observações no cadastro, editar aberto/pago, zeros/quebras/busca, cancelar/ajuda, resposta perdida e celulares/temas. Backend testa alteração de células/versão/histórico interrompida, intervenção externa, plano 0.5.0 e preservação de financeiro.

Homologação Google desta revisão pendente. Confira notas já existentes, ambos os tipos, edição/limpeza, busca por código, pagamento/desfazer, histórico e outro usuário autorizado. Compare valores/arquivos/quitação antes/depois. [Contrato, evidência e instalação](OBSERVACOES_BOLETOS_0_5_1.md).

**Situação da entrega 0.5.0:** app 0.5.0; 166 testes, verificação estática e três roteiros Chromium aprovados com serviços sintéticos. Nenhuma escrita/migração/implantação Google nesta revisão. [Relatório atual](RELATORIO_BOLETOS_0_5_0.md) e [guia de homologação/instalação](INSTALACAO_BOLETOS_0_5_0.md).

## Execução anterior — 0.5.0

npm test: 166 testes, zero falhas; npm run check: comentários/sintaxe/IDs/includes/dicionário/links e 19 abas/324 campos. npm run test:expenses, npm run test:browser e npm run test:calculator aprovados em Chromium 148.0.7778.0 / Playwright 1.62.1 com dados sintéticos.

30 novos testes cobrem migração física 2 → 3, preservação A:S/IDs/pagamentos, interrupção/retomada, coluna ocupada, pendência antes de efeitos, cadastro por tipo, hash/idempotência/arquivo/retomada, classificação e revisão concorrente, pagamento/desfazer, vínculos, filtros/busca/total e indicadores. Regressões das sete áreas e calculadora preservadas. Layout/temas/Fechar/Salvar/overflow conferidos em cinco larguras de 360 a 1280 px.

Para homologar no Google: copia/pasta de teste, ambos os tipos com arquivo, pagamento efetivo versus nominal, desfazer, filtros/categoria/busca/Mostrar todos, total filtrado versus global, histórico/recuperação, calculadora e outro usuário autorizado. Compare Fornecedores e custos de processo antes/depois de uma conta geral; devem conservar o resultado anterior. Só marque implantação/homologação após evidência real.

## Execução histórica — 0.4.0

`npm test` aprovou 135 testes. `npm run check` conferiu fonte gerada, sintaxe, comentários, includes, IDs, esquema/dicionário e links. `npm run test:calculator` e `npm run test:browser` passaram em Chromium com serviços sintéticos, incluindo modal somente X, busca/paginação/reutilização, resposta perdida, fluxo comercial/financeiro, arquivo preservado, ajuda/teclado/temas/celular. O relatório detalha o binário usado e os limites.

Na base real foi conferida a nova aba e seus cabeçalhos/formatos por integração Sheets; não foram gravadas cotações de exemplo nem atualizada a implantação Apps Script. Use o [guia 0.4.0](INSTALACAO_CALCULADORA_0_4_0.md) para o ensaio no Google.

## Preparação e migração

| Caso | Resultado esperado |
| --- | --- |
| Planilha com as duas abas atuais | Criar as 16 novas e acrescentar campos legados, preservando dados |
| Segunda execução | Nenhuma aba, ID ou registro duplicado |
| Interrupção após parte das abas | Retomar do checkpoint e conferir o conjunto |
| Interrupção durante geração de IDs | Manter IDs já gravados e completar apenas os ausentes |
| Boletos iguais | IDs diferentes, sem fusão |
| Fornecedores com nome equivalente | Preservar linhas e apontar ambiguidade |
| Coluna nova já ocupada | Informar conflito sem sobrescrever |
| Aba homônima incompatível | Preservar e bloquear migração afetada |
| Cabeçalho antigo ausente/incompatível | Diagnosticar, sem escolher a aba pela posição |
| Linha vazia | Não criar registro/ID |
| Legado pago sem data | Preservar Pago e não inventar data |
| Permissão insuficiente na planilha | Sem sucesso falso; diagnóstico claro |
| Pessoa sem acesso tenta abrir/preparar | Não criar abas nem migrar registros; apresentar o estado de acesso conforme P10 |
| Pasta inacessível | Pendência distinta da criação de abas |
| Duas execuções simultâneas no mesmo projeto | Uma mudança de estrutura por vez; resultado consistente |
| Base maior que um lote | Retomar por lotes, sem anunciar versão final antes de concluir |

Comparar contagens e valores de A:F de Boletos e A de Fornecedores antes/depois. Conferir IDs, URLs e datas. Os exemplos de teste devem ser sintéticos ou uma cópia controlada, sem publicar dados comerciais no repositório.

## Percurso das sete etapas

| Área | Cenário mínimo |
| --- | --- |
| Licitação | Dois itens; um ganho e um perdido; preço final distinto do inicial |
| Empenho | Dois empenhos no mesmo processo, mantendo seus itens e prazos |
| Compra | Dois fornecedores; quantidades e especificações conferidas |
| Envio | Despachos parciais; aceite e recusa; previsão distinta do prazo contratual |
| NF | Faturamento parcial e NF antes do despacho; documento do fornecedor separado |
| Boleto | Compra com dois boletos e boleto antigo sem vínculo |
| Recebimento | Crédito parcial, retenção confirmada, segundo crédito e estorno de registro |
| Encerramento | Venda concluída com fornecedor ainda aberto claramente visível |

## Integridade e cálculos

- Referência a órgão/fornecedor/processo inexistente é recusada.
- Item de compra de outro empenho não entra no envio.
- Item faturado pertence ao empenho da nota.
- Não ultrapassar quantidade contratada/comprada sem tratamento explícito.
- Aceita + recusada não ultrapassa a quantidade do envio.
- Planejamento de envio não conta como despacho.
- Nota em rascunho/cancelada não aumenta faturamento válido.
- Parcelas conciliam com o valor da NF; divergência não é ajustada silenciosamente.
- Crédito não é duplicado por abrir novamente a página.
- Retenção prevista não quita saldo.
- Estorno não pode superar o recebimento original nem perder o vínculo.
- Cancelamento não remove crédito ou aceite efetivo.
- Soma monetária usa política de centavos definida; moeda formatada não vira texto para cálculo.
- Compra + boletos e NF + recebimentos não são somados duas vezes.
- Sem vencimento permanece “sem previsão”.
- Mudança de dia e fuso não desloca o vencimento civil.
- Atraso é calculado, não um estado histórico congelado.
- Margem estimada indica quais custos estão ausentes e qual é a base percentual.

## Gravações, falhas e concorrência

| Falha simulada | Evidência necessária |
| --- | --- |
| Recusa por validação | Nenhum efeito anterior à validação |
| Falha depois de registro principal, antes de itens | Pedido identificado e retomada sem duplicação |
| NF gravada antes das parcelas | Completar somente contas ausentes |
| Arquivo criado, planilha não gravada | Estado do arquivo conhecido e ação de recuperação definida |
| Escrita concluída, leitura posterior falhou | Aviso de recarga preservado até atualização |
| Resposta perdida | Consulta pelo mesmo ID mostra resultado; não repetir como nova intenção |
| Duplo clique | Um único pedido lógico |
| Mesmo pedido reenviado | Mesmo resultado, sem nova obrigação/receita |
| Mesmo ID, conteúdo diferente | Conflito explícito |
| Ficha antiga salva depois de outro operador | Versão recusada, sem sobrescrever |
| Boleto reordenado na planilha | ID continua localizando o registro certo |
| Histórico falhou após escrita | Operação não declarada integralmente concluída sem resolver/explicar essa etapa |

O diário não deve ser apenas decorativo: testar o percurso que grava, falha, reabre e recupera. O comportamento de uma consulta que retome pendências precisa ser documentado exatamente como implementado.

## Regressões dos boletos

Preservar as seis colunas, fornecedores e anexos atuais. Confirmar A pagar / Pagos, busca, agrupamento, total mensal, confirmação de pagamento, desfazer e proteção de rascunho.

Registrar um pagamento com data efetiva anterior a hoje e conferir a preservação da coluna Pago em. Diferenciar valor nominal, valor efetivo e comprovante, sem inferir os campos desconhecidos dos boletos históricos.

Dois boletos com mesmo fornecedor/valor/vencimento devem ser selecionados separadamente. Novos boletos devem receber ID e metadados. Mudanças em estado de cancelamento precisam ser refletidas nos totais e na lista, inclusive depois de reabrir.

## Interface e ajuda

- Teclado percorre controles e títulos sem prender Tab.
- ESC fecha a ajuda e mantém o formulário subjacente.
- Fechar ajuda devolve foco à origem.
- Abrir ajuda mantém arquivo escolhido e dados não salvos.
- Tema permanece legível nas variantes aprovadas.
- Preferência individual acompanha o contrato GRADIP: Sistema por padrão, persistência local e nenhuma gravação na planilha para trocar o tema.
- Ações importantes continuam acessíveis em tela menor.
- Mensagens não afirmam recarga feita quando a leitura falhou.
- Ajuda trata resultado incerto e gravação parcial sem prometer que nada mudou.
- Nenhum clique em registrar pagamento, crédito ou NF sugere execução bancária/fiscal real.
- Conteúdo de célula é exibido como texto, sem execução de HTML ou fórmula acidental na escrita de texto.

## Homologação real no Google

Ensaios locais com serviços simulados verificam a lógica, mas não comprovam permissões, autorização, Drive, fuso e comportamento real do Apps Script.

Homologar numa cópia com:

1. Estrutura antiga representativa.
2. Primeira execução e autorização.
3. Inicialização, interrupção e repetição.
4. Upload e leitura de arquivos.
5. Ciclo completo com quantidades e créditos parciais.
6. Concorrência de duas sessões do mesmo app.
7. Resposta perdida/falha de leitura posterior.
8. Reabertura e conferência dos dados persistidos.
9. Identidade/acesso do operador conforme implantação escolhida.
10. Transição do app antigo, com um único projeto de escrita ativo.

Acesso, acionadores e implantação reais devem ser documentados a partir da configuração efetivamente usada, não apenas das instruções do ZIP.

## Critério de liberação

A versão candidata deve passar os casos pertinentes à fatia e as regressões afetadas. Para uso completo, o percurso das sete etapas e a migração devem estar homologados no Google.

Relatório final informa o que foi executado, o que apenas foi inspecionado, evidências e limitações. Não publicar uma lista de testes planejados como se fossem testes aprovados.

## Execução da etapa 2

App 0.2.0: 50 testes locais aprovados, cobrindo regressões dos boletos, fluxo completo até NF/parcelas, saldos, vínculos, revisão e falhas recuperáveis. Verificação estática aprovada. DOM simulado não comprova foco/layout real; test:browser encerrou por ausência do executável Chromium, antes de abrir a página. Google real permanece pendente. Evidências e limites em [RELATORIO_ETAPA_2.md](RELATORIO_ETAPA_2.md); roteiro de atualização/homologação em [INSTALACAO_ETAPA_2.md](INSTALACAO_ETAPA_2.md).

## Execução da revisão visual 0.2.1

60 testes locais aprovados e verificação estática. Novos casos cobrem preferência visual, navegação/foco, bloqueio de armazenamento, manutenção da escolha no celular, ausência de RPC na troca, campos condicionais e preservação dos dados. Isso não constitui teste de usabilidade ou inspeção em navegador real. Conferir a implantação com usuários e nos dois visuais, conforme [RELATORIO_UX_0_2_1.md](RELATORIO_UX_0_2_1.md).

## Execução da etapa 3

98 testes locais aprovados: 60 regressões, 27 casos financeiros de integração e 11 de cliente financeiro. Sintaxe, referências, IDs, esquema/manifesto e comentários de funções conferidos. Serviços e DOM são simulados; dados sintéticos.

O roteiro de navegador foi ampliado, mas não iniciou os cenários por falta do Chromium. A tentativa de instalação falhou com arquivo ZIP inválido. Não há inspeção visual ou teste de usabilidade aprovados nesta rodada.

O roteiro de cópia em [INSTALACAO_ETAPA_3.md](INSTALACAO_ETAPA_3.md) cobre as sete áreas, centavos/retencão, estorno no período original, comprovante, vencimento, cobrança interna, encerramento pela demanda empenhada, avisos de ganho sem empenho e fornecedor aberto. Registrar autorização/Drive, fuso, concorrência, diário/histórico, resultado incerto e ambos os visuais realmente usados.

Nenhuma escrita/migração da planilha de trabalho, implantação ou instalação de acionadores foi realizada. Preservar essa distinção ao registrar a homologação futura.

## Execução da Central de Ajuda 0.3.1

117 testes locais aprovados (98 regressões, 18 da central e um contextual financeiro); verificação estática. Parser LinkeDOM com foco/visibilidade simulados não constitui engine visual.

Roteiro de navegador ampliado para ajuda sobre cadastro, anexo, busca/FAQ e temas/360–1280 px, mas não executado. Chromium padrão ausente/download inválido; alternativa encerrou antes de iniciar cenários. Não há aprovação visual ou captura validada.

Para homologação real, siga [INSTALACAO_AJUDA_0_3_1.md](INSTALACAO_AJUDA_0_3_1.md). Evidências, arquivos preservados e limitações: [RELATORIO_AJUDA_0_3_1.md](RELATORIO_AJUDA_0_3_1.md).

