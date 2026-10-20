/**
 * Contas fixas mensais. A regra não é somada: cada competência é um título
 * DIVERSO normal. IDs determinísticos e planos persistidos evitam duplicar
 * meses após falha/reabertura. Todos os chamadores já possuem a trava do app.
 */

/** Auditoria: Mês civil estrito; nunca interpreta competência como instante UTC. */
function competenciaValida_(mes) { return typeof mes === 'string' && dataIsoValida_(mes + '-01'); }
/** Auditoria: Índice inteiro para comparar/avançar meses sem depender do tamanho de fevereiro. */
function indiceMesRecorrencia_(mes) { if (!competenciaValida_(mes)) throw new Error('Informe um mês válido.'); return Number(mes.slice(0,4))*12+Number(mes.slice(5,7))-1; }
/** Auditoria: Preserva o domínio de datas do aplicativo ao avançar a competência. */
function avancarMesRecorrencia_(mes, quantidade) {
  const n=indiceMesRecorrencia_(mes)+quantidade, ano=Math.floor(n/12),m=n%12+1;
  const r=String(ano).padStart(4,'0')+'-'+String(m).padStart(2,'0');
  if (!competenciaValida_(r)) throw new Error('Competência fora do intervalo permitido.'); return r;
}
/** Auditoria: Dia 31 não deriva para março; no mês seguinte volta ao dia contratado. */
function vencimentoRecorrencia_(mes,dia) {
  if (!competenciaValida_(mes) || !Number.isInteger(dia) || dia<1 || dia>31) throw new Error('Confira o dia mensal de vencimento (1 a 31).');
  const ultimo=new Date(Date.UTC(Number(mes.slice(0,4)),Number(mes.slice(5,7)),0)).getUTCDate();
  return mes+'-'+String(Math.min(dia,ultimo)).padStart(2,'0');
}
/** Auditoria: Contrato exclusivamente mensal de outra conta; início já informa um vencimento real. */
function validarRegraRecorrencia_(entrada,primeiro,tipo) {
  if (tipo!=='DIVERSO' || !entrada || typeof entrada!=='object' || Array.isArray(entrada)) throw new Error('Somente outra conta pode repetir mensalmente.');
  const dia=entrada.diaVencimento,ultimo=String(entrada.ultimaCompetencia || '');
  if (!dataIsoValida_(primeiro) || vencimentoRecorrencia_(primeiro.slice(0,7),dia)!==primeiro) throw new Error('O primeiro vencimento deve corresponder ao dia mensal (ou ao último dia do mês).');
  if (ultimo && (!competenciaValida_(ultimo) || ultimo<primeiro.slice(0,7))) throw new Error('O último mês não pode ser anterior ao primeiro vencimento.');
  if (Math.abs(indiceMesRecorrencia_(primeiro.slice(0,7))-indiceMesRecorrencia_(hoje_().slice(0,7)))>120) throw new Error('O início da recorrência deve ficar até dez anos antes ou depois do mês atual.');
  return {diaVencimento:dia,ultimaCompetencia:ultimo};
}
/** Auditoria: ID deriva da regra e do mês; pagamento/cancelamento não libera a competência para gerar outra. */
function idTituloRecorrente_(id,mes) { return 'rec_'+sha256_(id+'|'+mes); }
/** Auditoria: Plano inicial guarda a regra completa sem bytes; ID é decidido antes dos efeitos. */
function novaRecorrencia_(pedido,opID) {
  const agora=new Date().toISOString();
  return {RecorrenciaID:uuid_(),Beneficiario:pedido.beneficiario,CategoriaDespesa:pedido.categoriaDespesa,DescricaoBoleto:pedido.descricaoBoleto,
    Valor:pedido.valorCentavos/100,DiaVencimento:pedido.recorrencia.diaVencimento,PrimeiroVencimento:pedido.vencimento,UltimaCompetencia:pedido.recorrencia.ultimaCompetencia,
    CriadoEm:agora,AtualizadoEm:agora,Versao:1,OperacaoID:opID};
}
/** Auditoria: A retomada aceita somente a regra original, inclusive seus metadados. */
function aplicarCriacaoRecorrencia_(ss,op,regra) {
  const t=tabela_(ss,'ContasRecorrentes'),r=localizar_(t,'RecorrenciaID',regra.RecorrenciaID);
  if (!r) inserir_(t,desserializarLinha_('ContasRecorrentes',regra,ss));
  else if (JSON.stringify(serializarLinha_('ContasRecorrentes',r,ss))!==JSON.stringify(regra)) throw new Error('A recorrência mudou durante o cadastro. Preserve e revise o pedido.');
  checkpoint_(ss,op,{EtapaAtual:'RECORRENCIA'});
}
/** Auditoria: Valida regras salvas antes de planejar qualquer competência; erros manuais não viram valor zero. */
function conferirRecorrencia_(r,ss) {
  const primeiro=paraDataIso_(r.PrimeiroVencimento,ss.getSpreadsheetTimeZone()),ultimo=String(r.UltimaCompetencia || '');
  if (!r.RecorrenciaID || !String(r.Beneficiario || '').trim() || !Object.prototype.hasOwnProperty.call(CATEGORIAS_DESPESA,r.CategoriaDespesa) ||
      !Number.isSafeInteger(Number(r.Versao)) || Number(r.Versao)<1 || !dataIsoValida_(primeiro) ||
      vencimentoRecorrencia_(primeiro.slice(0,7),Number(r.DiaVencimento))!==primeiro || ultimo && (!competenciaValida_(ultimo) || ultimo<primeiro.slice(0,7))) throw new Error('Conta recorrente inválida. Confira o cadastro na base.');
  if (decimalInteiro_(r.Valor,100,'valor mensal')<=0) throw new Error('Valor mensal inválido na recorrência.');
  return {primeiro:primeiro,ultimo:ultimo};
}
/** Auditoria: Vínculo mensal usa dois campos juntos e não admite ligação a fornecedor/compra. */
function conferirVinculoRecorrencia_(r) {
  const id=String(r.RecorrenciaID || ''),mes=String(r.Competencia || '');
  if (!id && !mes) return;
  if (!id || !competenciaValida_(mes) || tipoBoleto_(r)!=='DIVERSO' || r.BoletoID!==idTituloRecorrente_(id,mes)) throw new Error('Vínculo mensal inválido no boleto. Preserve e confira RecorrenciaID/Competencia.');
}
/** Auditoria: Título mensal sem boleto é uma obrigação manual, com valor nominal e pagamento independentes. */
function novoTituloRecorrente_(r,mes,ss,opID) {
  const agora=new Date().toISOString();
  return {BoletoID:idTituloRecorrente_(r.RecorrenciaID,mes),TipoBoleto:'DIVERSO',Beneficiario:r.Beneficiario,CategoriaDespesa:r.CategoriaDespesa,DescricaoBoleto:r.DescricaoBoleto,
    RecorrenciaID:r.RecorrenciaID,Competencia:mes,Valor:decimalInteiro_(r.Valor,100,'valor mensal')/100,Vencimento:vencimentoRecorrencia_(mes,Number(r.DiaVencimento)),
    Pago:'NÃO',Cancelado:'NÃO',Observacoes:'',CriadoEm:agora,AtualizadoEm:agora,Versao:1,OperacaoID:opID};
}
/**
 * Auditoria: Gera até 24 faltantes por chamada antes dos totais; uma falha deixa
 * um pedido retomável, nunca uma segunda cobrança. Pendências existentes
 * suspendem geração para preservar os hashes de pedidos comerciais/financeiros.
 */
function sincronizarRecorrencias_(ss,hoje,ate) {
  const t=tabela_(ss,'ContasRecorrentes'),todas=linhas_(t),regras=todas.filter(r=>r.RecorrenciaID),vistos=new Set();
  if(todas.some(r=>!r.RecorrenciaID && t.campos.some(c=>r[c]!=='')) || t.aba.getLastRow()>1 && t.aba.getRange(2,1,t.aba.getLastRow()-1,t.campos.length).getFormulas().some(l=>l.some(Boolean)))throw new Error('Conta recorrente sem ID ou com fórmula. Preserve e confira a base.');
  const boletos=linhas_(tabela_(ss,'Boletos')).filter(registroBoleto_),porID=new Map(),porMes=new Set();
  regras.forEach(r=>{if(vistos.has(r.RecorrenciaID))throw new Error('ID de recorrência duplicado.');vistos.add(r.RecorrenciaID);conferirRecorrencia_(r,ss);});
  boletos.forEach(r=>{
    if (porID.has(r.BoletoID)) throw new Error('ID de boleto duplicado.'); porID.set(r.BoletoID,r);
    conferirVinculoRecorrencia_(r);
    if (r.RecorrenciaID) {
      const k=r.RecorrenciaID+'|'+r.Competencia;
      if (!vistos.has(r.RecorrenciaID) || porMes.has(k)) throw new Error('Competência duplicada ou recorrência ausente.'); porMes.add(k);
      const regra=regras.find(x=>x.RecorrenciaID===r.RecorrenciaID),inicio=paraDataIso_(regra.PrimeiroVencimento,ss.getSpreadsheetTimeZone()).slice(0,7);
      if(r.Competencia<inicio || paraDataIso_(r.Vencimento,ss.getSpreadsheetTimeZone())!==vencimentoRecorrencia_(r.Competencia,Number(regra.DiaVencimento)) || regra.UltimaCompetencia && r.Competencia>regra.UltimaCompetencia && normalizar_(r.Cancelado)!=='SIM')throw new Error('Vencimento ou término incoerente no lançamento mensal. Confira a base.');
    }
  });
  if (!regras.length) return;
  const ops=linhas_(tabela_(ss,'Operacoes'));
  if (ops.some(o=>o.OperacaoID && !['CONCLUIDA','RECUSADA'].includes(o.Estado))) return;
  let horizonte=avancarMesRecorrencia_(hoje.slice(0,7),11);
  if(ate){const mes=String(ate).slice(0,7);if(!competenciaValida_(mes) || indiceMesRecorrencia_(mes)-indiceMesRecorrencia_(hoje.slice(0,7))>120)throw new Error('Para projetar contas recorrentes, escolha um período até dez anos à frente.');if(mes>horizonte)horizonte=mes;}
  const faltantes=[];
  regras.forEach(r=>{
    const x=conferirRecorrencia_(r,ss),primeiro=x.primeiro.slice(0,7);
    let fim=horizonte; if (primeiro>fim) fim=primeiro; if (x.ultimo && x.ultimo<fim) fim=x.ultimo;
    // Limite contra edição externa que faria varrer milhares de anos/consumir tempo indefinidamente.
    if (indiceMesRecorrencia_(fim)-indiceMesRecorrencia_(primeiro)>240) throw new Error('Recorrência com mais de vinte anos de competências. Confira a base.');
    for (let mes=primeiro;mes<=fim;mes=avancarMesRecorrencia_(mes,1)) {
      const id=idTituloRecorrente_(r.RecorrenciaID,mes);
      if (!porID.has(id)) {
        if (mes===primeiro) throw new Error('O primeiro lançamento da recorrência foi removido. Restaure o registro original.');
        faltantes.push({regra:r,mes:mes,id:id});
      }
    }
  });
  faltantes.slice(0,24).forEach(f=>{
    const opID='gerar_'+sha256_(f.id),antiga=obterOperacao_(ss,opID);
    if (antiga) throw new Error('Uma competência já processada foi removida. Preserve o diário e restaure o título original.');
    const base=dadosFluxo_(ss),titulo=novoTituloRecorrente_(f.regra,f.mes,ss,opID),alteracao=alteracaoFinanceira_(ss,'Boletos','BoletoID',null,titulo);
    const p=planoFinanceiro_(ss,base,'ContasRecorrentes',f.regra.RecorrenciaID,'','Conta mensal gerada — '+f.mes,[alteracao]);
    const op=registrarOperacao_(ss,opID,'GERAR_CONTA_RECORRENTE',sha256_(JSON.stringify([f.regra.RecorrenciaID,f.mes])),String(Session.getEffectiveUser().getEmail()).toLowerCase(),p);
    const resposta=executarOperacao_(ss,op,null);
    if (resposta.estado!=='CONCLUIDA') throw new Error('A geração mensal ficou em conferência. Consulte e retome o pedido '+opID+'.');
  });
  if (faltantes.length>24) throw new Error('Foram preparados 24 compromissos recorrentes. Clique em Atualizar lista novamente para concluir antes de conferir os totais.');
}
/** Auditoria: Revisão da regra inclui títulos vinculados; outra baixa/anexo impede editar uma ficha desatualizada. */
function revisaoRecorrencia_(r,ss,boletos) {
  return sha256_(JSON.stringify([serializarLinha_('ContasRecorrentes',r,ss),boletos.filter(b=>b.RecorrenciaID===r.RecorrenciaID).map(b=>revisaoBoleto_(b,ss)).sort()]));
}
/** Auditoria: Lista legível para gestão, derivada da regra e dos títulos reais, sem somar a regra aos indicadores. */
function apresentarRecorrencias_(ss) {
  const bs=linhas_(tabela_(ss,'Boletos')).filter(registroBoleto_);
  return linhas_(tabela_(ss,'ContasRecorrentes')).filter(r=>r.RecorrenciaID).map(r=>{
    const x=conferirRecorrencia_(r,ss),vinculados=bs.filter(b=>b.RecorrenciaID===r.RecorrenciaID),abertos=vinculados.filter(b=>normalizar_(b.Pago)!=='SIM' && normalizar_(b.Cancelado)!=='SIM').map(b=>paraDataIso_(b.Vencimento,ss.getSpreadsheetTimeZone())).filter(Boolean).sort();
    return {id:r.RecorrenciaID,revisao:revisaoRecorrencia_(r,ss,bs),beneficiario:String(r.Beneficiario),categoria:rotuloCategoriaDespesa_(r.CategoriaDespesa),descricao:String(r.DescricaoBoleto || ''),valorCentavos:decimalInteiro_(r.Valor,100,'valor mensal'),dia:Number(r.DiaVencimento),primeiro:x.primeiro,ultimo:x.ultimo,
      encerrada:!!x.ultimo && x.ultimo<hoje_().slice(0,7),proximo:abertos.find(d=>d>=hoje_()) || '',abertos:abertos.length};
  }).sort((a,b)=>a.beneficiario.localeCompare(b.beneficiario,'pt-BR'));
}
/**
 * Auditoria: Altera valor a partir do próximo mês ou registra último mês.
 * Títulos pagos são preservados; encerrar antes deles é recusado. Comprovante
 * futuro não pago exige conferência. Plano antes/depois permite retomada segura.
 */
function alterarContaRecorrente(dados) {
  const ator=autorizar_(),id=idPedido_(dados && dados.operacaoID),pedido={recorrenciaID:String(dados.recorrenciaID || ''),revisao:String(dados.revisao || ''),acao:String(dados.acao || ''),valorCentavos:dados.valorCentavos,ultimaCompetencia:String(dados.ultimaCompetencia || '')};
  const hash=sha256_(JSON.stringify(pedido));
  return comTrava_(()=>{
    const ss=abrirBase_();exigirBasePronta_(ss);const antiga=obterOperacao_(ss,id);
    if (antiga) {conferirOperacao_(antiga,ator,hash);return executarOperacao_(ss,antiga,null);}
    exigirSemPendenciasFluxo_(ss,id);
    const base=dadosFluxo_(ss),r=localizar_(tabela_(ss,'ContasRecorrentes'),'RecorrenciaID',pedido.recorrenciaID);
    if (!r || revisaoRecorrencia_(r,ss,base.Boletos)!==pedido.revisao) throw new Error('A recorrência mudou. Atualize a lista e reabra a ficha.');
    conferirRecorrencia_(r,ss);
    const agora=new Date().toISOString(),depois=serializarLinha_('ContasRecorrentes',r,ss),alteracoes=[],mesAtual=hoje_().slice(0,7),proximo=avancarMesRecorrencia_(mesAtual,1);
    if (r.UltimaCompetencia && String(r.UltimaCompetencia)<mesAtual) throw new Error('Esta recorrência já terminou. Cadastre uma nova conta para recomeçar.');
    if (pedido.acao==='VALOR') {
      if (!Number.isSafeInteger(pedido.valorCentavos) || pedido.valorCentavos<=0 || pedido.valorCentavos>99999999999) throw new Error('Informe o novo valor mensal.');
      if (r.UltimaCompetencia && String(r.UltimaCompetencia)<proximo) throw new Error('A recorrência não possui meses futuros.');
      depois.Valor=pedido.valorCentavos/100;
    } else if (pedido.acao==='ENCERRAR') {
      if (!competenciaValida_(pedido.ultimaCompetencia) || pedido.ultimaCompetencia<mesAtual || pedido.ultimaCompetencia<String(depois.PrimeiroVencimento).slice(0,7)) throw new Error('O último mês deve ser igual ou posterior ao mês atual e ao início.');
      if (r.UltimaCompetencia && pedido.ultimaCompetencia>String(r.UltimaCompetencia)) throw new Error('Para ampliar uma recorrência encerrada, cadastre uma nova conta.');
      depois.UltimaCompetencia=pedido.ultimaCompetencia;
    } else throw new Error('Ação da recorrência inválida.');
    base.Boletos.filter(b=>b.RecorrenciaID===r.RecorrenciaID && (pedido.acao==='VALOR' ? b.Competencia>=proximo : b.Competencia>pedido.ultimaCompetencia)).forEach(b=>{
      conferirClassificacaoBoleto_(b);
      if (normalizar_(b.Pago)==='SIM') {if(pedido.acao==='ENCERRAR')throw new Error('Há competência paga após o último mês escolhido. Confira os pagamentos antes de encerrar.');return;}
      if (normalizar_(b.Cancelado)==='SIM') return;
      if (b.ComprovantePagamentoURL) throw new Error('Há conta futura com comprovante e sem pagamento registrado. Confira esse lançamento antes de alterar a recorrência.');
      const d=serializarLinha_('Boletos',b,ss);
      if (pedido.acao==='VALOR') d.Valor=depois.Valor; else { d.Cancelado='SIM';d.MotivoCancelamento='Recorrência encerrada após '+pedido.ultimaCompetencia; }
      d.AtualizadoEm=agora;d.Versao=Number(b.Versao)+1;d.OperacaoID=id;
      alteracoes.push(alteracaoFinanceira_(ss,'Boletos','BoletoID',b,d));
    });
    depois.AtualizadoEm=agora;depois.Versao=Number(r.Versao)+1;depois.OperacaoID=id;
    alteracoes.push(alteracaoFinanceira_(ss,'ContasRecorrentes','RecorrenciaID',r,depois));
    const resumo=pedido.acao==='VALOR' ? 'Valor mensal alterado a partir de '+proximo : 'Recorrência encerrada após '+pedido.ultimaCompetencia;
    const p=planoFinanceiro_(ss,base,'ContasRecorrentes',r.RecorrenciaID,'',resumo,alteracoes);
    compactarPlanoRecorrencia_(p);
    return executarOperacao_(ss,registrarOperacao_(ss,id,'ALTERAR_CONTA_RECORRENTE',hash,ator,p),null);
  });
}
/** Auditoria: Sem boleto original somente DIVERSO usa a pasta configurada, validada a cada envio/retomada. */
function localComprovanteConta_(ss,url,tipo) {
  if (url) return pastaDoArquivoBoleto_(url);
  if (tipo!=='DIVERSO') throw new Error('Boleto do fornecedor sem arquivo original.');
  const id=pastaBoletos_(ss),pasta=DriveApp.getFolderById(id);pasta.getName();
  if (pasta.isTrashed()) throw new Error('A pasta configurada está na lixeira.');
  return {arquivoID:'',pastaID:id,pasta:pasta};
}

/** Auditoria: Guarda somente diferenças e digest dos campos preservados; notas longas não duplicam o plano por mês. */
function compactarPlanoRecorrencia_(p) {
  p.compacto=true;
  p.alteracoes=p.alteracoes.map(a=>{
    const campos=definicao_(a.tabela).campos,alterados=campos.filter(c=>JSON.stringify(a.antes[c] == null ? '' : a.antes[c])!==JSON.stringify(a.depois[c] == null ? '' : a.depois[c]));
    const antes={},depois={};alterados.forEach(c=>{antes[c]=a.antes[c];depois[c]=a.depois[c];});
    return {tabela:a.tabela,chave:a.chave,id:a.id,baseLinha:sha256_(JSON.stringify(campos.filter(c=>!alterados.includes(c)).map(c=>[c,a.antes[c] == null ? '' : a.antes[c]]))),antes:antes,depois:depois};
  });
}
/** Auditoria: Reconstrói antes/depois somente se todos os campos preservados ainda são os originais; pré-confere o lote inteiro. */
function aplicarAlteracaoRecorrencia_(ss,op,p) {
  if(!p.compacto)throw new Error('Plano de recorrência incompatível.');
  const expandido=Object.assign({},p,{alteracoes:p.alteracoes.map(a=>{
    const r=localizar_(tabela_(ss,a.tabela),a.chave,a.id);if(!r)throw new Error('Lançamento mensal removido durante o pedido.');
    const atual=serializarLinha_(a.tabela,r,ss),campos=Object.keys(a.depois),preservados=definicao_(a.tabela).campos.filter(c=>!campos.includes(c));
    if(sha256_(JSON.stringify(preservados.map(c=>[c,atual[c] == null ? '' : atual[c]])))!==a.baseLinha)throw new Error('Campos preservados mudaram no lançamento mensal. Revise a pendência.');
    return Object.assign({},a,{antes:Object.assign({},atual,a.antes),depois:Object.assign({},atual,a.depois)});
  })});
  aplicarPlanoFinanceiro_(ss,op,expandido);
}
