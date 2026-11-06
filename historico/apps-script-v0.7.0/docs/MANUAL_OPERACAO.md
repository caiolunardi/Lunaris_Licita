# Manual de operação — app 0.7.0

## Cadastrar internet/aluguel recorrente, mesmo sem boleto

1. Em Boletos e contas, clique **Cadastrar boleto ou conta** e escolha **Outra conta**.
2. Informe beneficiário, categoria, valor e primeiro vencimento. O arquivo é opcional.
3. Marque **Repetir todo mês**, confira o dia mensal e, se desejar, preencha o último mês. Dias 29–31 usam o fim de meses menores e retornam ao dia original depois.
4. Salve. Cada competência aparece em A pagar e entra uma vez nos totais e nos lembretes. Se o primeiro mês já existe como avulso, comece no próximo mês para evitar duplicidade.

Arquivo e observações do cadastro pertencem somente ao primeiro mês. Nos demais, abra o lançamento correspondente para anotar código de barras e anexar comprovante. Sem boleto original, o comprovante fica na pasta configurada de boletos. Confirmar pagamento exige data/valor efetivos e não quita os outros meses.

Em **Contas recorrentes**, **Alterar valor** aplica o novo valor a partir do próximo mês aos futuros abertos, mantendo mês atual e pagos. **Encerrar repetição** informa o último mês inclusivo; os abertos posteriores ficam cancelados no histórico com motivo, sem excluir documentos. Comprovante futuro sem baixa exige conferência; não se encerra antes de um mês já pago.

A barra inferior soma abertos vencidos e os do mês atual, conforme filtros. Na Visão geral, **Compromissos com vencimento no período** inclui pagos e abertos pelo nominal; pagamentos continuam usando desembolso/data efetivos. **Contas a pagar — todos os meses preparados** inclui também o futuro. Escolha outro período para projetar seus compromissos.

O app prepara mês atual+11 e atualiza a janela ao abrir/atualizar, consultar o financeiro e antes de enviar lembretes. Se o volume exigir mais de 24 novos títulos, atualize novamente conforme a mensagem; os totais parciais não são apresentados como completos. As seções antigas abaixo conservam orientações do histórico; [guia atual](CONTAS_RECORRENTES_0_7_0.md).


## Escolher quantos próximos boletos aparecem

Em Notificações, ajuste **Quantos próximos boletos mostrar?** (1–50, padrão cinco). A seção Próximos boletos a vencer mostra os futuros mais próximos, sem limitar dias, com data e “vence em X dias”. Vencidos e hoje aparecem completos. Totais consideram somente o que está exibido, e a seção informa o recorte.

A prévia usa a quantidade preenchida sem salvar nem enviar; depois salve para aplicar aos próximos horários. Quantas vezes por dia continua controlando os envios, de forma independente. Sem nenhum boleto aberto cadastrado, o e-mail traz uma mensagem curta nos mesmos horários. [Atualização 0.6.1](NOTIFICACOES_BOLETOS_0_6_1.md).

## Programar os lembretes de boletos

Abra **Notificações**, marque os dias, escolha quantas vezes por dia e preencha os horários. Cadastre os destinatários, confira a prévia, marque Ativar e salve. Cada pessoa recebe um e-mail com vencidos, hoje e próximos N boletos futuros em cada horário, mesmo com a mesma lista. Ao pagar, marque o pagamento no app para sair dos próximos resumos. Comprovante sozinho não dá baixa.

Para pausar, desmarque Ativar e salve. Só a remetente pode alterar programação ativa. Confira problemas no histórico e resolva operações pendentes/dados inválidos; a prévia não envia. Horários de Brasília são aproximados e não recuperam execuções anteriores. A primeira instalação requer autorizações adicionais conforme [o guia 0.6.0](NOTIFICACOES_BOLETOS_0_6_0.md).

## Anexar um comprovante a cada boleto

Abra o cartão correto em A pagar ou Pagos, confira a conta e clique em **Anexar comprovante**. Clique em **Escolher comprovante** ou arraste um PDF/imagem até 10 MB para a área tracejada, confira o nome e **Salvar comprovante**. O app guarda o documento na mesma pasta do arquivo do boleto e mostra **Abrir comprovante**, separado de **Abrir boleto**. Anexar sozinho não registra pagamento.

Também é possível escolher o arquivo ao confirmar o pagamento, junto da data e valor efetivos. Se preferir usar um documento existente, informe o link em vez de enviar arquivo. Quando já há comprovante, a quitação o conserva.

Para corrigir um anexo, **Substituir comprovante** troca o link e mantém arquivo anterior no Drive e histórico. **Desfazer pagamento** conserva o comprovante ao corrigir a marcação. Cancelar/X com arquivo escolhido pede confirmação antes de descartar; abrir ajuda mantém arquivo e campos.

Se o envio falhar, consulte/retome o mesmo pedido. **Reenviar arquivo original** exige o documento do pedido, não outro comprovante. Confira acesso/pasta do arquivo original se não puder guardá-los juntos. [Guia atual e limites](COMPROVANTES_BOLETOS_0_5_2.md).

## Observações, código de barras e lembretes

No cadastro dos dois tipos, **Observações** é opcional e aceita até 4.000 caracteres, em várias linhas. Você pode colar código de barras/linha digitável ou digitar lembretes; zeros à esquerda, espaços e quebras são guardados como texto. A descrição permanece a identificação curta da conta.

Para acrescentar/alterar em boleto existente, abra o cartão em A pagar ou Pagos, clique em **Editar observações**, preencha e **Salvar observações**. Também funciona em registros antigos ou já pagos. Apagar todo o texto e salvar limpa o campo. Se não alterar nada, Salvar fica desabilitado.

Cancelar ou fechar com texto alterado pede confirmação de descarte. Abrir a ajuda mantém o rascunho. O salvamento conserva valores, vencimento, arquivo e pagamento; o histórico registra a alteração. A busca compartilhada também procura nas observações. Selecione/copie o texto quando precisar usá-lo no seu banco; o app não confere automaticamente o código nem efetua pagamento.

## Cadastrar energia, internet, aluguel ou outra conta

1. Abra **6. Boletos e contas** e **Cadastrar boleto ou conta**.
2. Em **Tipo de boleto**, escolha **Outra conta**.
3. Informe **Quem recebe o pagamento** (por exemplo Enel, operadora ou proprietário) e a **Categoria**.
4. Se desejar, preencha **Descrição**, como Energia da loja — outubro/2026.
5. Informe o valor e o vencimento e anexe o PDF/imagem de até 10 MB.
6. Confira e clique em **Salvar boleto**. O botão permanece visível enquanto você rola os campos.

Não precisa criar fornecedor, compra ou licitação. Cada vencimento é uma conta separada; o app não gera automaticamente os próximos meses. Trocar o tipo conserva campos/arquivo no rascunho, mas só grava os campos do tipo escolhido. Para boleto de fornecedor, mantenha **Fornecedor** e escolha o cadastro/compra como antes; descrição também é opcional.

## Ver todas as contas e registrar o pagamento

Fornecedores e outras contas aparecem juntos em **A pagar** e **Pagos**, identificados no cartão. **Mostrar** filtra o tipo; **Categoria das outras contas** permite selecionar Energia, Internet, Aluguel e outras. A busca procura quem recebe, descrição, categoria, valor e data, nas duas listas. **Mostrar todos** limpa filtros e busca.

Os contadores e **Falta pagar no mês** acompanham o recorte; a tela informa **filtro aplicado**. Esse total soma os títulos abertos vencidos e os que vencem no mês atual. Limpe os filtros para conferir o conjunto completo; filtragem não altera/apaga registros.

Após pagar pelos seus meios habituais, abra o cartão e escolha **Marcar como pago**, confirmando data e valor efetivos e, se desejar, comprovante. Juros/desconto podem diferenciar o pago do nominal. **Desfazer pagamento** corrige a marcação e conserva histórico; não executa estorno bancário. O app registra quitação integral, sem parcelas de pagamento deste boleto.

A **Visão geral** soma todos e mostra separadamente fornecedores e outras contas, sem usar os filtros da tela de boletos. Conta geral não altera custo/margem dos produtos ou encerramento de licitação. Registros antigos sem classificação permanecem de fornecedor; não cadastre novamente uma conta antiga apenas para categorizá-la.

O menu e as abas usam ícones acompanhados dos nomes. Passar o mouse destaca e eleva a opção; o item selecionado mantém sua marcação. O efeito respeita a preferência de reduzir movimento. A escolha **Usar abas / Usar menu lateral** continua no topo; no celular, deslize a faixa horizontal para acessar as demais etapas.

## Calculadora de preços

Abra o ícone de calculadora no cabeçalho. Informe quantidade e custo de compra por unidade; acrescente fretes e outras despesas escolhendo por unidade ou no total. Nos grupos de impostos/taxas, acrescente somente valores que ainda não estejam incluídos no custo. As taxas de compra incidem no valor dos produtos; as de venda, na receita.

Escolha o que quer descobrir: cobrir os custos; alcançar uma margem sobre a venda; ganhar um valor em reais por unidade; ganhar um valor no lote; ou testar um preço unitário. A simulação mostra preço mínimo, oferta, lucro médio por unidade, lucro total e margem, com conferência dos custos. No celular, um resumo aparece antes dos campos e **Ver detalhes do resultado** leva à conferência completa.

Margem e lucro sobre custo têm bases distintas: 10% de margem significa R$ 10 de lucro a cada R$ 100 vendidos. Os valores são estimativas após os custos informados. O resultado identifica perda no total mesmo que o lucro médio por unidade arredonde para zero.

Para registrar, informe uma descrição e clique em **Salvar cotação**. Fornecedor, referência e observações ajudam na busca. Em **Cotações salvas**, busque por esses campos; **Ver cotação** consulta as premissas/resultados originais. **Usar como nova cotação** copia os campos e permite alterar/salvar outra, conservando o registro anterior.

Somente o X fecha a calculadora. Clicar fora, apertar Escape, salvar ou consultar a mantém aberta. Fechar/reabrir na mesma página conserva os campos. Se o salvamento ficar incerto, use **Conferir e retomar salvamento**, com o mesmo pedido; não faça outra cotação para resolver a dúvida. Atualizar/reabrir a página descarta o rascunho local, mas cotações já salvas continuam consultáveis.

O menu acompanha as sete áreas do negócio. Use Visão geral para acompanhar pendências e Cadastros para órgãos e fornecedores. A opção Abas/Menu lateral muda apenas a apresentação e guarda sua escolha no navegador.

A operação pode ter documentos em ordens diferentes: boleto pode surgir na compra e NF pode ser emitida antes do despacho. Preencha os fatos e os prazos reais, sem criar registros só para completar uma sequência.

## Percurso básico

1. **Cadastros:** confira o órgão comprador e os fornecedores antes de abrir os documentos.
2. **1 Licitação:** registre o processo e seus produtos. Em resultado, informe o que aconteceu com cada produto, sua quantidade ganha e o preço final. Ganhar não significa receber um empenho para toda a quantidade.
3. **2 Empenho:** registre a demanda efetivamente confirmada pelo órgão, endereço, quantidade e prazo. Confira o produto comprometido; vários empenhos podem pertencer ao mesmo processo.
4. **3 Compra:** informe fornecedor, produtos, quantidade, custo e condições. Vincule boletos existentes ou novos à compra sem duplicar o custo.
5. **4 Envio:** registre o despacho real, rastreio e entrega. Uma remessa parcial é uma parte da quantidade, não um segundo pedido. Informe a quantidade aceita e recusada; a recusa exige motivo e mantém a ocorrência visível.
6. **5 Nota fiscal:** cadastre a NF emitida externamente, seus produtos, apresentação e parcelas revisadas. O app não emite a NF. A retenção prevista é uma estimativa, sem quitar o saldo.
7. **6 Boletos:** confira o título e registre o pagamento somente depois de pagar de fato. Informe a data e o valor efetivo, que podem diferir do nominal; comprovante é opcional.
8. **7 Recebimentos:** selecione a parcela e registre o crédito depois de conferi-lo no extrato. Dinheiro que entrou e retenção confirmada são campos separados.

Os detalhes opcionais guardam arquivos, condições e observações. Use a ajuda da própria área para entender uma situação antes de salvar.

## Registrar um recebimento

Abra a parcela, confira NF, órgão, valor e saldo. Informe data real do crédito, dinheiro creditado e retenção confirmada, se houver. A conta de destino é uma identificação informada; uma referência externa opcional ajuda a reconhecer o crédito. Não use como referência uma descrição genérica repetida.

Exemplo: uma parcela de R$ 5.000,00 pode ser liquidada por R$ 2.000,00, depois R$ 2.800,00 e R$ 200,00 de retenção confirmada. O total que entrou é R$ 4.800,00; a parcela fica sem saldo porque dinheiro e retenção confirmada somam R$ 5.000,00.

O app recusa data futura, valor acima do saldo e referência externa ativa repetida na mesma identificação de conta. Uma retenção apenas prevista não entra nesse cálculo.

Depois de salvar, você pode anexar o comprovante ao crédito. O upload conserva seus valores, data e vínculos.

## Corrigir um lançamento

Use Estornar registro, confira o original e informe o motivo. O estorno cancela o efeito do registro inteiro, preservando ambos no histórico. Em seguida, se necessário, registre os valores corretos como uma nova intenção.

O estorno não faz uma transferência bancária. Sua data civil e valores são os do original, para corrigir o mesmo período; a data de criação mostra quando a correção foi cadastrada. Cada original admite um estorno. Correção parcial também segue estorno integral e novo registro correto.

Se a venda estiver encerrada, reabra com motivo antes de corrigir um crédito.

## Vencimento e cobrança

Ajuste o vencimento quando houver informação nova, com justificativa. Sem data significa Sem previsão; não significa vencida. O prazo é o informado por você, sem cálculo jurídico automático.

Registrar cobrança guarda a anotação e a data no histórico. Não envia e-mail ou mensagem ao órgão. Use-a para manter o acompanhamento interno verificável.

## Ler os indicadores

| Informação | Como interpretar |
| --- | --- |
| Saldo de parcelas | Valor bruto menos dinheiro e retenção confirmada, líquidos de estornos |
| Retenção prevista | Estimativa informativa; não baixa o saldo |
| Entradas do período | Créditos pela data civil, corrigidos pelos estornos no período original |
| Boletos abertos | Fornecedores + outras contas, separados no indicador; não são custo de produto |
| Pagamentos conhecidos do período | Valor efetivamente pago com data conhecida |
| Custo das compras | Custo comercial informado, separado dos títulos e do caixa |
| Alertas | Prazos informados, pendências de entrega/documentos e acompanhamento |

Se boletos antigos estiverem pagos sem valor ou data conhecidos, o painel aponta a informação ausente e não presume que o nominal foi o desembolso. Pedidos pendentes ou inconsistências suspendem os totais para revisão. Esses indicadores não são saldo bancário conciliado nem lucro final.

## Encerrar ou reabrir a venda

Na Visão geral, abra o processo e confira os motivos de bloqueio e avisos. Encerrar exige resultados definidos, empenho confirmado, demanda empenhada aceita e faturada, parcelas liquidadas, documentos confirmados e ausência de ocorrências abertas ou rascunhos ativos.

Quantidade ganha ainda sem empenho aparece como aviso para revisão humana. Ela não é demanda contratada artificialmente. Se encerrar nesse cenário, explique a decisão no motivo; para registrar novo empenho depois, reabra.

O boleto do fornecedor pode continuar aberto após encerrar a venda. O app conserva esse acompanhamento separado. Também exige documentação/valores conhecidos antes de indicar pagamentos de compras documentados e conferidos.

Reabrir exige motivo e conserva o fechamento anterior no histórico. Reabra antes de alterações comerciais, ajustes de vencimento, cobrança ou correções financeiras. É possível pagar o fornecedor de uma venda encerrada.

## Se acontecer um erro

Quando a gravação terminou e só a atualização da tela falhou, recarregue os dados. Se o resultado estiver desconhecido ou pendente, consulte o pedido original e use sua retomada específica; não recadastre como uma nova intenção para tentar resolver.

O formulário é preservado em falhas. Fechar/Voltar pode pedir descarte explícito. Não edite diretamente as linhas envolvidas enquanto uma gravação/retomada está em andamento: a conferência recusa sobrescrever alterações externas.

Guia de instalação: [INSTALACAO_AJUDA_0_3_1.md](INSTALACAO_AJUDA_0_3_1.md). Regras técnicas e trilha: [AUDITORIA_CODIGO.md](AUDITORIA_CODIGO.md).

## Encontrar uma orientação no app

Abra Ajuda no cabeçalho. Comece aqui oferece atalhos por tarefa; os guias acompanham as sete áreas. Use Entenda esta etapa/Guia desta ficha para abrir o assunto correspondente sem fechar seu cadastro.

Busque termos como entrega parcial, retenção ou salvei. A busca ignora acentos e maiúsculas; Limpar volta ao guia anterior. Perguntas frequentes abrem por botão. Fechar a central por ESC, botão ou fundo devolve você à ficha, preservando campos e arquivo escolhido.

Se a dúvida envolve uma falha, procure Problemas comuns antes de repetir uma gravação. A ajuda orienta; não executa mudanças na venda.

