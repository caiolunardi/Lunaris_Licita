# Calculadora de preços e histórico de cotações

## Autorização e escopo

Em 10/10/2026, Caio autorizou implementar e documentar a calculadora. O modal deve fechar somente pelo X: clique no fundo, Escape, cálculo, salvamento e consulta não o fecham. As cotações devem ser salvas na base existente e consultáveis por busca.

Este contrato foi registrado antes da implementação. A entrega terá versão 0.4.0, esquema 2 e contrato de cálculo 1. O relatório da entrega registra os testes efetivamente executados; este documento descreve o comportamento esperado.

## Experiência

- Ícone de calculadora no cabeçalho, disponível tanto em abas quanto no menu lateral.
- Duas áreas no mesmo modal: Calculadora e Cotações salvas.
- Quantidade e custo unitário; frete de compra, frete de entrega e outros custos em reais, por unidade ou pelo total.
- Linhas nomeadas de percentuais sobre compra e sobre venda. Percentuais com bases distintas nunca são misturados.
- Objetivos: cobrir custos; margem sobre venda; lucro em reais por unidade; lucro em reais no total; testar preço unitário.
- Resultado recalculado no navegador, destacando unidade e mostrando também o total. Conferência dos custos e resultados sempre visível junto da simulação.
- Salvar cotação é uma ação explícita, com descrição obrigatória e fornecedor, referência e observações opcionais.
- Busca por descrição, fornecedor, referência e observações, ignorando caixa e acentos, com paginação.
- Consultar uma cotação mostra seus valores históricos. Usar como nova cotação preenche o simulador e conserva a origem; nunca atualiza a linha original.
- Fechar pelo X conserva o rascunho em memória durante a visita. Dados comerciais não são gravados no armazenamento do navegador.
- Foco permanece no diálogo; o fundo fica inerte. Ao fechar, foco e rolagem retornam ao estado anterior. Outros formulários abertos não são substituídos.

## Contrato matemático

Todos os percentuais de compra desta versão têm a mesma base: quantidade × custo unitário. Todos os percentuais de venda têm a mesma base: receita da operação. Não é um motor tributário; alíquotas e custos são informados pelo operador. Tributos já embutidos no custo não devem ser acrescentados novamente.

| Símbolo | Significado |
| --- | --- |
| Q | Quantidade, até três casas decimais |
| CU | Custo unitário, em centavos |
| VC | Valor da compra: Q × CU, arredondado ao centavo |
| IC | Custos percentuais adicionais sobre VC |
| C | VC + IC + fretes + outros custos informados |
| P | Preço ofertado por unidade, em centavos |
| R | Receita: Q × P, arredondada ao centavo |
| IV | Custos percentuais sobre R |
| L | Lucro estimado: R − IV − C |
| s | Soma das taxas de venda, como fração |
| m | Margem desejada sobre venda, como fração |

Referências algébricas antes do arredondamento monetário:

- Preço para cobrir custos: C ÷ [Q × (1 − s)].
- Preço para margem: C ÷ [Q × (1 − s − m)].
- Preço para lucro total A: (C + A) ÷ [Q × (1 − s)].
- Preço para lucro unitário a: (C + Q × a) ÷ [Q × (1 − s)].
- Margem real: L ÷ R × 100; indisponível quando R = 0.
- Lucro sobre custo: L ÷ C × 100; indisponível quando C = 0. Não é o acréscimo bruto de preço chamado markup.

### Precisão e metas

Entradas monetárias aceitam até duas casas; quantidade, três; percentuais, quatro. Entradas inválidas, negativas, com precisão excedida ou resultado fora do limite seguro são recusadas. Campos de custo/quantidade obrigatórios não viram zero automaticamente. Fretes e custos opcionais vazios representam ausência de custo adicional informado.

A aritmética intermediária usa inteiros BigInt e razões, sem erros binários de ponto flutuante. DTOs enviados ao navegador e valores de Sheets contêm apenas números seguros, texto, booleanos e null; BigInt nunca atravessa RPC/JSON.

Os percentuais de cada base são calculados em conjunto e o total é arredondado ao centavo, com metade para cima. A distribuição dos centavos entre linhas usa as maiores frações, mantendo a memória conciliada ao total. Essa convenção é uma estimativa operacional explicitamente definida, não uma regra fiscal universal.

O preço mínimo é resolvido em centavos usando a receita efetiva Q × P e o custo de venda arredondado. Metas são conferidas com o lucro total, antes de arredondar sua apresentação por unidade. Margem alvo compara frações inteiras; lucro nominal por unidade compara L × 1000 com a × quantidade em milésimos. Uma perda pequena no lote não desaparece por arredondar o lucro unitário.

Impostos de venda devem somar menos de 100%; impostos de venda + margem desejada também devem somar menos de 100%. Testar um preço abaixo do mínimo é permitido e mostra o prejuízo. A interface informa lucro estimado após os custos informados, não lucro líquido contábil da empresa.

## Persistência e recuperação

Base: `1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk`. Nova aba: `CotacoesPrecos`. Os campos seguem a ordem abaixo. Entradas e resultados detalhados são snapshots JSON versionados; alterações futuras de custo não reescrevem o histórico.

| Campo | Tipo | Finalidade |
| --- | --- | --- |
| CotacaoPrecoID | ID | Identidade estável da cotação |
| Descricao | texto | Produto ou identificação da simulação |
| Fornecedor | texto | Fornecedor informado, opcional |
| Referencia | texto | Referência livre de processo, cliente ou pesquisa |
| LicitacaoID | ID | Vínculo opcional com processo existente |
| ItemLicitacaoID | ID | Vínculo opcional com item do processo |
| Quantidade | quantidade | Quantidade usada |
| CustoUnitario | moeda | Custo unitário informado |
| CustoEfetivoTotal | moeda | Custo da operação, incluindo adicionais |
| PrecoMinimoUnitario | moeda | Preço unitário para cobrir os custos |
| PrecoVendaUnitario | moeda | Preço calculado ou testado |
| ReceitaTotal | moeda | Receita pelo preço unitário efetivo |
| CustosVendaTotal | moeda | Total dos custos percentuais sobre venda |
| LucroTotal | moeda | Lucro ou prejuízo da operação |
| MargemPercentual | percentual | Lucro ÷ receita × 100 |
| LucroSobreCustoPercentual | percentual | Lucro ÷ custo efetivo × 100 |
| Objetivo | enum | Objetivo do cálculo |
| EntradaJSON | JSON | Entradas normalizadas e bases de incidência |
| ResultadoJSON | JSON | Resultado e memória do momento |
| VersaoCalculo | inteiro | Contrato matemático utilizado |
| CotacaoOrigemID | ID | Origem de uma simulação reutilizada |
| Observacoes | texto | Anotações pesquisáveis |
| CriadoEm | instante | Instante da criação |
| CriadoPor | texto | Operador autenticado |
| Versao | inteiro | Versão do registro, inicialmente 1 |
| OperacaoID | ID | Pedido recuperável que criou a cotação |

O servidor autentica, valida e recalcula antes de salvar, ignorando resultados financeiros enviados pelo cliente. O salvamento usa trava, diário `Operacoes`, histórico e o mesmo ID para retomada. Uma falha após inserir a cotação não gera duplicata ao repetir/retomar. Cotações parcialmente persistidas só aparecem nas consultas após conclusão do pedido.

A aba pode ser acrescentada diretamente sem mudar a versão da base em uso pelo app antigo. A atualização 0.4.0 aceita a migração aditiva do esquema 1 para 2 pela preparação existente, conferindo os cabeçalhos antes e preservando as 18 tabelas anteriores. Versões posteriores/desconhecidas são recusadas. A versão 2 só é marcada ao concluir a preparação. Nenhum registro comercial real de exemplo será inserido na base.

## Validação prevista

- Compra e venda com múltiplas taxas, fretes por unidade/total e quantidade fracionária.
- Cinco objetivos, preço zero, custos zero, porcentagens inválidas e precisão excessiva.
- Regressão do arredondamento do Licita: 10 × R$ 1.000, 5% sobre compra e 5% sobre venda não pode indicar mínimo com prejuízo no total.
- Metas nominais e percentuais verificadas pelo resultado efetivo; lucro por unidade arredondado não mascara perda.
- Servidor recalcula; fórmula em texto permanece texto; identidade inválida não acessa a base.
- Resposta perdida, falha após escrita, retomada e prevenção de duplicatas.
- Busca com acentos, paginação, consulta e reutilização sem editar o original.
- Modal não fecha por clique fora, Escape, consulta ou salvamento; X restaura foco/rolagem e conserva rascunho.
- Chromium com dados sintéticos: fluxo completo, tema e tela móvel. Os testes locais não substituem homologação do Apps Script implantado.

## Fontes

- [Precificação V2 do Licita](https://github.com/caiolunardi/Licita/blob/7fd0d5864c0631874336d730260aefc2d8af3ca7/docs/validation/HOTFIX_ETAPA_3_1_2_PRICING_V2.md).
- [Objetivos da precificação](https://github.com/caiolunardi/Licita/blob/7fd0d5864c0631874336d730260aefc2d8af3ca7/docs/validation/ETAPA_3_2A_GABI_PRICING.md).
- `Controle.xlsx`, aba Calculadora, analisada em 10/10/2026: inspiração de campos; suas fórmulas experimentais não serão copiadas.
