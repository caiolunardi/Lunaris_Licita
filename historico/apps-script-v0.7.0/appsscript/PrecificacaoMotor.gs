/**
 * Contrato de cálculo 1. Fonte única do motor: a cópia HTML é gerada por tools/gerar-motor-precos.cjs.
 * Razões inteiras BigInt no cálculo; somente números seguros atravessam JSON/RPC e Sheets.
 * Use BigInt(valor): o editor Apps Script recusou literais com sufixo n (erro reportado na 0.4.0).
 */
const PRECOS_CONTRATO = 1;
const PRECOS_TAXA_ESCALA = 1000000;

/** Auditoria: Converte decimal sem ponto flutuante; moeda aceita notação brasileira e até duas casas. */
function decimalPreco_(valor, casas, rotulo, opcional) {
  if (valor === '' || valor == null) {
    if (opcional) return 0;
    throw new Error('Preencha ' + rotulo + '.');
  }
  const numerico = typeof valor === 'number';
  let texto = String(valor).trim();
  if (casas === 2) texto = texto.replace(/^R\$\s*/, '');
  if (!numerico && texto.includes(',')) {
    if (!/^\d+(?:,\d+)?$/.test(texto) && !/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(texto)) throw new Error('Confira ' + rotulo + '.');
    texto = texto.replace(/\./g, '').replace(',', '.');
  } else if (!numerico && casas === 2 && /^\d{1,3}(?:\.\d{3})+$/.test(texto)) texto = texto.replace(/\./g, '');
  if (!/^\d+(?:\.\d+)?$/.test(texto)) throw new Error('Confira ' + rotulo + ': informe um número maior ou igual a zero.');
  const partes = texto.split('.'), fracao = partes[1] || '';
  if (fracao.length > casas) throw new Error(rotulo + ': use até ' + casas + ' casas decimais.');
  const inteiro = BigInt(partes[0]) * (BigInt(10) ** BigInt(casas)) + BigInt((fracao + '0'.repeat(casas)).slice(0, casas) || '0');
  return numeroSeguroPreco_(inteiro);
}

/** Auditoria: Não deixa inteiros de cálculo inseguros ou BigInt escaparem do motor. */
function numeroSeguroPreco_(valor) {
  if (valor > BigInt(Number.MAX_SAFE_INTEGER) || valor < -BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('O valor calculado ultrapassa o limite seguro. Reduza os valores.');
  return Number(valor);
}

/** Auditoria: Arredonda razões ao inteiro mais próximo, metade para cima, preservando sinal. */
function arredondarRazaoPreco_(numerador, denominador) {
  if (denominador <= BigInt(0)) throw new Error('Base de cálculo inválida.');
  if (numerador < BigInt(0)) return -arredondarRazaoPreco_(-numerador, denominador);
  return (BigInt(2) * numerador + denominador) / (BigInt(2) * denominador);
}

/** Auditoria: Obtém teto de uma razão positiva para construir limites de preço. */
function tetoRazaoPreco_(numerador, denominador) {
  return (numerador + denominador - BigInt(1)) / denominador;
}

/** Auditoria: Valida custo nominal e distingue incidência por unidade da incidência total. */
function normalizarAdicionalPreco_(entrada, rotulo) {
  entrada = entrada || {};
  const modo = entrada.modo || 'TOTAL';
  if (!['TOTAL', 'UNITARIO'].includes(modo)) throw new Error('Selecione por unidade ou total em ' + rotulo + '.');
  return { valorCentavos: decimalPreco_(entrada.valor, 2, rotulo, true), modo: modo };
}

/** Auditoria: Restringe linhas de incidência, nomes e precisão; nenhum percentual é inferido. */
function normalizarTaxasPreco_(lista, rotulo) {
  if (lista == null) return [];
  if (!Array.isArray(lista) || lista.length > 20) throw new Error('Use até 20 custos em ' + rotulo + '.');
  return lista.map(item => {
    if (!item || typeof item !== 'object') throw new Error('Custo inválido em ' + rotulo + '.');
    const nome = String(item.nome || '').trim();
    if (!nome || nome.length > 80) throw new Error('Informe o nome do custo em ' + rotulo + ', com até 80 caracteres.');
    const taxaInteira = decimalPreco_(item.percentual, 4, nome, false);
    if (taxaInteira > PRECOS_TAXA_ESCALA) throw new Error(nome + ': informe um percentual entre 0% e 100%.');
    return { nome: nome, taxaInteira: taxaInteira };
  });
}

/** Auditoria: Cria entrada canônica somente de campos permitidos, ignorando resultados enviados pelo cliente. */
function normalizarEntradaCotacaoPreco_(entrada) {
  if (!entrada || typeof entrada !== 'object') throw new Error('Informe os dados da calculadora.');
  const quantidadeMil = decimalPreco_(entrada.quantidade, 3, 'a quantidade', false);
  if (quantidadeMil <= 0) throw new Error('A quantidade precisa ser maior que zero.');
  const objetivo = entrada.objetivo || {}, tipo = String(objetivo.tipo || '');
  if (!['MINIMO', 'MARGEM', 'LUCRO_UNITARIO', 'LUCRO_TOTAL', 'TESTAR_PRECO'].includes(tipo)) throw new Error('Selecione o que deseja calcular.');
  const valorInteiro = tipo === 'MINIMO' ? 0 : decimalPreco_(objetivo.valor, tipo === 'MARGEM' ? 4 : 2, tipo === 'MARGEM' ? 'a margem desejada' : 'o valor desejado', false);
  const compra = normalizarTaxasPreco_(entrada.custosCompra, 'custos sobre compra');
  const venda = normalizarTaxasPreco_(entrada.custosVenda, 'custos sobre venda');
  const taxaVenda = venda.reduce((s, i) => s + i.taxaInteira, 0);
  if (taxaVenda >= PRECOS_TAXA_ESCALA) throw new Error('Os custos sobre venda precisam somar menos de 100%.');
  if (tipo === 'MARGEM' && taxaVenda + valorInteiro >= PRECOS_TAXA_ESCALA) throw new Error('Custos sobre venda + margem desejada precisam somar menos de 100%.');
  return { versaoCalculo: PRECOS_CONTRATO, quantidadeMil: quantidadeMil,
    custoUnitarioCentavos: decimalPreco_(entrada.custoUnitario, 2, 'o custo unitário', false),
    freteCompra: normalizarAdicionalPreco_(entrada.freteCompra, 'frete de compra'),
    freteEntrega: normalizarAdicionalPreco_(entrada.freteEntrega, 'frete de entrega'),
    outrosCustos: normalizarAdicionalPreco_(entrada.outrosCustos, 'outros custos'),
    custosCompra: compra, custosVenda: venda, objetivo: { tipo: tipo, valorInteiro: valorInteiro } };
}

/** Auditoria: Calcula total de incidências na mesma base e concilia centavos pelos maiores restos. */
function incidenciasPreco_(baseCentavos, lista) {
  const escala = BigInt(PRECOS_TAXA_ESCALA);
  const brutos = lista.map((item, indice) => {
    const produto = baseCentavos * BigInt(item.taxaInteira);
    return { indice: indice, nome: item.nome, percentual: item.taxaInteira / 10000, inteiro: produto / escala, resto: produto % escala };
  });
  const taxaInteira = lista.reduce((s, i) => s + i.taxaInteira, 0);
  const total = arredondarRazaoPreco_(baseCentavos * BigInt(taxaInteira), escala);
  let restantes = total - brutos.reduce((s, i) => s + i.inteiro, BigInt(0));
  brutos.slice().sort((a, b) => a.resto === b.resto ? a.indice - b.indice : (a.resto > b.resto ? -1 : 1)).forEach(item => {
    if (restantes > BigInt(0)) { item.inteiro += BigInt(1); restantes -= BigInt(1); }
  });
  return { total: total, taxaInteira: taxaInteira,
    detalhes: brutos.map(item => ({ nome: item.nome, percentual: item.percentual, valorCentavos: numeroSeguroPreco_(item.inteiro) })) };
}

/** Auditoria: Rateia custo por quantidade uma única vez, conforme o modo escolhido. */
function adicionalTotalPreco_(adicional, quantidadeMil) {
  return adicional.modo === 'UNITARIO' ? arredondarRazaoPreco_(BigInt(adicional.valorCentavos) * quantidadeMil, BigInt(1000)) : BigInt(adicional.valorCentavos);
}

/** Auditoria: Mede receita e lucro pelo preço unitário que será efetivamente ofertado. */
function operacaoPreco_(precoUnitario, quantidadeMil, custo, taxaVendaInteira) {
  const receita = arredondarRazaoPreco_(precoUnitario * quantidadeMil, BigInt(1000));
  const custosVenda = arredondarRazaoPreco_(receita * BigInt(taxaVendaInteira), BigInt(PRECOS_TAXA_ESCALA));
  return { receita: receita, custosVenda: custosVenda, lucro: receita - custosVenda - custo };
}

/** Auditoria: Confere a meta no total não arredondado por unidade; margem usa comparação de razões. */
function atendeMetaPreco_(operacao, objetivo, quantidadeMil) {
  if (objetivo.tipo === 'MARGEM') return (objetivo.valorInteiro === 0 || operacao.receita > BigInt(0)) && operacao.lucro * BigInt(PRECOS_TAXA_ESCALA) >= operacao.receita * BigInt(objetivo.valorInteiro);
  if (objetivo.tipo === 'LUCRO_UNITARIO') return operacao.lucro * BigInt(1000) >= BigInt(objetivo.valorInteiro) * quantidadeMil;
  if (objetivo.tipo === 'LUCRO_TOTAL') return operacao.lucro >= BigInt(objetivo.valorInteiro);
  return operacao.lucro >= BigInt(0);
}

/** Auditoria: Resolve preço em centavos com limite superior conservador e valida o resultado efetivo. */
function resolverPreco_(quantidadeMil, custo, taxaVendaInteira, objetivo) {
  const margem = objetivo.tipo === 'MARGEM' ? objetivo.valorInteiro : 0;
  const disponivel = BigInt(PRECOS_TAXA_ESCALA - taxaVendaInteira - margem);
  const lucroAlvo = objetivo.tipo === 'LUCRO_UNITARIO' ? tetoRazaoPreco_(BigInt(objetivo.valorInteiro) * quantidadeMil, BigInt(1000)) : objetivo.tipo === 'LUCRO_TOTAL' ? BigInt(objetivo.valorInteiro) : BigInt(0);
  let baixo = BigInt(0), alto = tetoRazaoPreco_((custo + lucroAlvo + BigInt(2)) * BigInt(PRECOS_TAXA_ESCALA) * BigInt(1000), quantidadeMil * disponivel);
  numeroSeguroPreco_(alto);
  if (!atendeMetaPreco_(operacaoPreco_(alto, quantidadeMil, custo, taxaVendaInteira), objetivo, quantidadeMil)) throw new Error('Não foi possível resolver o preço com segurança. Confira os valores.');
  while (baixo < alto) {
    const meio = (baixo + alto) / BigInt(2);
    if (atendeMetaPreco_(operacaoPreco_(meio, quantidadeMil, custo, taxaVendaInteira), objetivo, quantidadeMil)) alto = meio;
    else baixo = meio + BigInt(1);
  }
  if (!atendeMetaPreco_(operacaoPreco_(alto, quantidadeMil, custo, taxaVendaInteira), objetivo, quantidadeMil)) throw new Error('A meta não foi atingida. Confira os valores.');
  return alto;
}

/** Auditoria: Calcula os cinco objetivos e devolve snapshot conciliado, sem acessar serviços ou gravar. */
function calcularCotacaoPreco_(dados) {
  const entrada = normalizarEntradaCotacaoPreco_(dados), q = BigInt(entrada.quantidadeMil);
  const compraTotal = arredondarRazaoPreco_(q * BigInt(entrada.custoUnitarioCentavos), BigInt(1000));
  const compra = incidenciasPreco_(compraTotal, entrada.custosCompra);
  const freteCompra = adicionalTotalPreco_(entrada.freteCompra, q), freteEntrega = adicionalTotalPreco_(entrada.freteEntrega, q), outrosCustos = adicionalTotalPreco_(entrada.outrosCustos, q);
  const custo = compraTotal + compra.total + freteCompra + freteEntrega + outrosCustos;
  numeroSeguroPreco_(custo);
  const taxaVenda = entrada.custosVenda.reduce((s, i) => s + i.taxaInteira, 0);
  const minimo = resolverPreco_(q, custo, taxaVenda, { tipo: 'MINIMO', valorInteiro: 0 });
  const preco = entrada.objetivo.tipo === 'TESTAR_PRECO' ? BigInt(entrada.objetivo.valorInteiro) : entrada.objetivo.tipo === 'MINIMO' ? minimo : resolverPreco_(q, custo, taxaVenda, entrada.objetivo);
  const operacao = operacaoPreco_(preco, q, custo, taxaVenda), venda = incidenciasPreco_(operacao.receita, entrada.custosVenda);
  const resultado = { versaoCalculo: PRECOS_CONTRATO, quantidade: entrada.quantidadeMil / 1000,
    compraTotalCentavos: numeroSeguroPreco_(compraTotal), custosCompraTotalCentavos: numeroSeguroPreco_(compra.total),
    custosCompraDetalhes: compra.detalhes, freteCompraTotalCentavos: numeroSeguroPreco_(freteCompra),
    freteEntregaTotalCentavos: numeroSeguroPreco_(freteEntrega), outrosCustosTotalCentavos: numeroSeguroPreco_(outrosCustos),
    custoEfetivoTotalCentavos: numeroSeguroPreco_(custo), custoEfetivoUnitarioCentavos: numeroSeguroPreco_(arredondarRazaoPreco_(custo * BigInt(1000), q)),
    precoMinimoUnitarioCentavos: numeroSeguroPreco_(minimo), precoVendaUnitarioCentavos: numeroSeguroPreco_(preco),
    receitaTotalCentavos: numeroSeguroPreco_(operacao.receita), custosVendaTotalCentavos: numeroSeguroPreco_(venda.total), custosVendaDetalhes: venda.detalhes,
    lucroTotalCentavos: numeroSeguroPreco_(operacao.lucro), lucroUnitarioCentavos: numeroSeguroPreco_(arredondarRazaoPreco_(operacao.lucro * BigInt(1000), q)),
    margemPercentual: operacao.receita > BigInt(0) ? Number(operacao.lucro) / Number(operacao.receita) * 100 : null,
    lucroSobreCustoPercentual: custo > BigInt(0) ? Number(operacao.lucro) / Number(custo) * 100 : null,
    temPrejuizo: operacao.lucro < BigInt(0), distanciaMinimoUnitarioCentavos: numeroSeguroPreco_(preco - minimo) };
  return { entrada: entrada, resultado: resultado };
}
