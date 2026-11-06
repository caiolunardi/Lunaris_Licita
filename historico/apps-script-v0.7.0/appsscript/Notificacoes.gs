/**
 * Lembretes internos de boletos. Uma mensagem por destinatário/horário contém os
 * três grupos. O relógio funciona no Google, sem sessão de navegador aberta.
 * Configuração JSON é escrita numa única célula; o diário de e-mails é separado
 * do diário financeiro para não alterar revisões, hashes ou recuperação de vendas.
 */
const NOTIFICACOES = Object.freeze({
  CHAVE: 'NotificacoesBoletos', ABA: 'NotificacoesEnvios',
  HANDLER: 'processarNotificacoesBoletos_', PROXIMOS_PADRAO: 5, PROXIMOS_MAXIMO: 50, JANELA_MINUTOS: 30,
  CAMPOS: Object.freeze(['EnvioID','DataReferencia','Horario','Destinatario','Estado','CriadoEm','EnviadoEm','QuantidadeBoletos','TotalCentavos','HashResumo','Remetente','Erro'])
});

/** Auditoria: Relógio do servidor, isolado para validar janelas sem enviar mensagens reais. */
function agoraNotificacao_() { return new Date(); }

/** Auditoria: Padrão sem destinatário e pausado; preparar a base nunca instala acionador ou envia e-mail. */
function padraoNotificacoes_() {
  return {versao:1,ativo:false,diasSemana:[0,1,2,3,4,5,6],horarios:['08:00','13:00','18:00'],destinatarios:[],quantidadeProximos:NOTIFICACOES.PROXIMOS_PADRAO,
    remetente:'',gatilhoID:'',projetoID:'',planilhaID:CONFIG.PLANILHA_ID,vigenteDesde:'',atualizadoEm:'',atualizadoPor:''};
}
/** Auditoria: Confere contrato próprio da aba técnica; não integra fontes/hashes do financeiro. */
function tabelaNotificacoes_(ss) {
  const aba=ss.getSheetByName(NOTIFICACOES.ABA);
  if(!aba)throw new Error('Prepare a área de notificações.');
  const titulos=aba.getRange(1,1,1,NOTIFICACOES.CAMPOS.length).getValues()[0],cols={};
  NOTIFICACOES.CAMPOS.forEach((c,i)=>{if(titulos[i]!==c)throw new Error('Cabeçalho incompatível em NotificacoesEnvios: '+c);cols[c]=i+1;});
  return {aba:aba,campos:NOTIFICACOES.CAMPOS,cols:cols};
}
/** Auditoria: Acrescenta somente a configuração ausente e a aba técnica; não altera registros comerciais nem esquema 3. */
function prepararNotificacoes_(ss) {
  const cfg=tabela_(ss,'Configuracoes');
  let aba=ss.getSheetByName(NOTIFICACOES.ABA);
  if(!aba){
    aba=ss.insertSheet(NOTIFICACOES.ABA);
    aba.getRange(1,1,1,NOTIFICACOES.CAMPOS.length).setValues([Array.from(NOTIFICACOES.CAMPOS)]);
    aba.setFrozenRows(1);aba.getRange(1,1,1,NOTIFICACOES.CAMPOS.length).setFontWeight('bold');
    aba.getRange(2,6,Math.max(1,aba.getMaxRows()-1),2).setNumberFormat('dd/mm/yyyy hh:mm:ss');
  }
  tabelaNotificacoes_(ss);
  configDefinirSeAusente_(cfg,NOTIFICACOES.CHAVE,JSON.stringify(padraoNotificacoes_()));
}
/** Auditoria: Normaliza destinatários explícitos, sem pesquisar contatos ou inferir endereços. */
function destinatariosNotificacoes_(valor) {
  const lista=Array.isArray(valor)?valor:String(valor || '').split(/[\s,;]+/);
  const emails=Array.from(new Set(lista.map(v=>String(v).trim().toLowerCase()).filter(Boolean)));
  if(emails.length>50)throw new Error('Use até 50 destinatários. A cota diária também precisa comportar os envios.');
  emails.forEach(e=>{
    if(e.length>254 || !/^[^\s@<>,;:"()\\]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(e) || /^\.|\.\.|\.@/.test(e))throw new Error('Endereço de e-mail inválido: '+e);
  });
  return emails;
}
/** Auditoria: Ausência em configuração 0.6.0 usa cinco; valor explícito inválido nunca vira padrão silenciosamente. */
function quantidadeProximosNotificacoes_(valor) {
  const n=valor===undefined?NOTIFICACOES.PROXIMOS_PADRAO:valor;
  if(!Number.isInteger(n) || n<1 || n>NOTIFICACOES.PROXIMOS_MAXIMO)throw new Error('Escolha entre 1 e '+NOTIFICACOES.PROXIMOS_MAXIMO+' próximos boletos.');
  return n;
}
/** Auditoria: Frequência decorre dos horários; quantidade de boletos futuros é uma preferência independente. */
function validarPreferenciasNotificacoes_(dados) {
  if(!dados || typeof dados.ativo!=='boolean')throw new Error('Confira se os lembretes estão ativos ou pausados.');
  if(!Array.isArray(dados.diasSemana) || dados.diasSemana.some(d=>!Number.isInteger(d)||d<0||d>6))throw new Error('Selecione dias da semana válidos.');
  const dias=Array.from(new Set(dados.diasSemana)).sort();
  if(!dias.length)throw new Error('Selecione pelo menos um dia da semana.');
  if(!Array.isArray(dados.horarios) || !dados.horarios.length || dados.horarios.length>24 || dados.horarios.some(h=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(h))))throw new Error('Informe entre 1 e 24 horários válidos.');
  const horarios=Array.from(new Set(dados.horarios)).sort();
  if(horarios.length!==dados.horarios.length)throw new Error('Cada envio precisa ter um horário diferente.');
  const destinatarios=destinatariosNotificacoes_(dados.destinatarios);
  if(dados.ativo && !destinatarios.length)throw new Error('Informe pelo menos um destinatário para ativar.');
  return {ativo:dados.ativo,diasSemana:dias,horarios:horarios,destinatarios:destinatarios,quantidadeProximos:quantidadeProximosNotificacoes_(dados.quantidadeProximos)};
}
/** Auditoria: Valida versão e conteúdo persistidos; JSON corrompido não é substituído silenciosamente. */
function lerNotificacoes_(ss) {
  const bruto=configLer_(tabela_(ss,'Configuracoes'),NOTIFICACOES.CHAVE);
  let cfg;try{cfg=JSON.parse(bruto);}catch(e){throw new Error('Configuração de notificações inválida. Revise a célula NotificacoesBoletos.');}
  if(!cfg || cfg.versao!==1)throw new Error('Versão de notificações incompatível.');
  validarPreferenciasNotificacoes_(cfg);
  // Compatibilidade aditiva: leitura não grava nem reinicia a vigência/relógio de uma configuração antiga.
  cfg.quantidadeProximos=quantidadeProximosNotificacoes_(cfg.quantidadeProximos);
  return {cfg:cfg,revisao:sha256_(bruto)};
}
/** Auditoria: Considera apenas acionadores deste módulo pertencentes à conta atual. */
function gatilhosNotificacoes_() { return ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()===NOTIFICACOES.HANDLER); }
/** Auditoria: Exibe somente os últimos registros; datas são serializadas antes de google.script.run. */
function respostaNotificacoes_(ss,ator) {
  const x=lerNotificacoes_(ss),c=x.cfg,t=tabelaNotificacoes_(ss),ultima=t.aba.getLastRow(),inicio=Math.max(2,ultima-19);
  const recentes=ultima<2?[]:t.aba.getRange(inicio,1,ultima-inicio+1,t.campos.length).getValues().map(v=>{
    const o={};t.campos.forEach((k,i)=>{o[k]=v[i] instanceof Date?v[i].toISOString():String(v[i]==null?'':v[i]);});return o;
  }).reverse();
  const dono=!c.remetente || c.remetente===ator;
  const instalado=c.ativo && c.planilhaID===CONFIG.PLANILHA_ID && c.projetoID===ScriptApp.getScriptId() &&
    (dono?gatilhosNotificacoes_().some(t=>String(t.getUniqueId())===String(c.gatilhoID)):!!c.gatilhoID);
  return {configuracao:c,revisao:x.revisao,historico:recentes,podeEditar:!c.ativo || dono,instalado:!!instalado,
    contaAtual:ator,fuso:CONFIG.TIMEZONE,limiteProximosMaximo:NOTIFICACOES.PROXIMOS_MAXIMO};
}
/** Auditoria: Endpoint autenticado; cria apenas a estrutura auxiliar ausente, sem enviar ou instalar relógio. */
function obterConfiguracaoNotificacoes() {
  const ator=autorizar_();return comTrava_(()=>{const ss=abrirBase_();exigirBasePronta_(ss);prepararNotificacoes_(ss);return respostaNotificacoes_(ss,ator);});
}
/**
 * Auditoria: Salva preferências com revisão otimista e instala um único relógio.
 * A conta instaladora é o remetente; outra pessoa não pode assumir um agendamento
 * ativo. Pausar persiste antes de remover relógios. Salvar nunca envia e-mail.
 */
function salvarConfiguracaoNotificacoes(dados) {
  const ator=autorizar_(),p=validarPreferenciasNotificacoes_(dados);
  return comTrava_(()=>{
    const ss=abrirBase_();exigirBasePronta_(ss);prepararNotificacoes_(ss);
    const x=lerNotificacoes_(ss),anterior=x.cfg;
    if(dados.revisao!==x.revisao)throw new Error('As configurações mudaram. Reabra Notificações para conferir antes de salvar.');
    if(anterior.ativo && anterior.remetente!==ator)throw new Error('Somente '+anterior.remetente+' pode alterar este agendamento ativo. Peça que essa conta o pause antes de trocar o remetente.');
    // Cliente anterior sem o novo campo conserva a preferência atual, em vez de voltar para cinco.
    if(!Object.prototype.hasOwnProperty.call(dados,'quantidadeProximos'))p.quantidadeProximos=anterior.quantidadeProximos;
    const agora=agoraNotificacao_().toISOString(),projeto=ScriptApp.getScriptId();
    let gatilho=null,criado=false;
    if(p.ativo){
      // Confere consentimento de e-mail agora; não tenta pedir autorização no relógio em segundo plano.
      MailApp.getRemainingDailyQuota();
      gatilho=gatilhosNotificacoes_().find(t=>String(t.getUniqueId())===String(anterior.gatilhoID));
      if(!gatilho){gatilho=ScriptApp.newTrigger(NOTIFICACOES.HANDLER).timeBased().everyMinutes(5).create();criado=true;}
    }
    const igual=JSON.stringify(p)===JSON.stringify({ativo:anterior.ativo,diasSemana:anterior.diasSemana,horarios:anterior.horarios,destinatarios:anterior.destinatarios,quantidadeProximos:anterior.quantidadeProximos});
    const novo=Object.assign({},padraoNotificacoes_(),p,{remetente:ator,gatilhoID:gatilho?String(gatilho.getUniqueId()):'',projetoID:projeto,
      vigenteDesde:igual && anterior.vigenteDesde?anterior.vigenteDesde:agora,atualizadoEm:agora,atualizadoPor:ator});
    try{configDefinir_(tabela_(ss,'Configuracoes'),NOTIFICACOES.CHAVE,JSON.stringify(novo));}
    catch(e){if(criado)ScriptApp.deleteTrigger(gatilho);throw e;}
    // Somente relógios deste módulo/conta; nunca remove acionadores de outros recursos.
    gatilhosNotificacoes_().filter(t=>!gatilho || String(t.getUniqueId())!==String(gatilho.getUniqueId())).forEach(t=>ScriptApp.deleteTrigger(t));
    return respostaNotificacoes_(ss,ator);
  });
}
/** Auditoria: Escapa texto de planilha antes de inseri-lo no e-mail HTML. */
function escaparNotificacao_(v) { return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
/** Auditoria: Formata centavos já conferidos; soma não usa texto monetário. */
function moedaNotificacao_(centavos) { return 'R$ '+(centavos/100).toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.'); }
/** Auditoria: Mapeia dia civil a um ordinal UTC apenas para aritmética de calendário. */
function ordinalNotificacao_(iso) { const p=iso.split('-').map(Number);return Date.UTC(p[0],p[1]-1,p[2])/86400000; }
/**
 * Auditoria: Lê a base novamente em cada envio, independente de filtros da tela.
 * Pago/cancelado sai; anexo sozinho não quita. Pendências de pagamento e dados
 * sem interpretação inequívoca bloqueiam o resumo em vez de inventar totais.
 */
function resumoNotificacoes_(ss,agora,quantidadeProximos) {
  exigirBasePronta_(ss);
  sincronizarRecorrencias_(ss,Utilities.formatDate(agora,CONFIG.TIMEZONE,'yyyy-MM-dd'));
  const limite=quantidadeProximosNotificacoes_(quantidadeProximos===undefined?lerNotificacoes_(ss).cfg.quantidadeProximos:quantidadeProximos);
  const tipos=['CADASTRAR_BOLETO','PAGAR_BOLETO','DESFAZER_PAGAMENTO','SALVAR_OPERACIONAL','GERAR_CONTA_RECORRENTE','ALTERAR_CONTA_RECORRENTE'];
  if(linhas_(tabela_(ss,'Operacoes')).some(o=>o.OperacaoID && tipos.includes(o.Tipo) && !['CONCLUIDA','RECUSADA'].includes(o.Estado)))throw new Error('Há operação de boleto/fluxo em conferência. Conclua a recuperação no app.');
  const hoje=Utilities.formatDate(agora,CONFIG.TIMEZONE,'yyyy-MM-dd'),ordinal=ordinalNotificacao_(hoje),ids=new Set();
  const grupos=[{titulo:'Vencidos',itens:[],totalCentavos:0},{titulo:'Vencem hoje',itens:[],totalCentavos:0},{titulo:'Próximos boletos a vencer',itens:[],totalCentavos:0}];
  linhas_(tabela_(ss,'Boletos')).filter(registroBoleto_).forEach(r=>{
    if(!r.BoletoID || ids.has(String(r.BoletoID)))throw new Error('Há boleto sem identificação única. Confira a base.');ids.add(String(r.BoletoID));
    if(!['','SIM','NAO'].includes(normalizar_(r.Pago)) || !['','SIM','NAO'].includes(normalizar_(r.Cancelado)))throw new Error('Situação de pagamento/cancelamento inválida no boleto '+r.BoletoID);
    if(normalizar_(r.Pago)==='SIM' || normalizar_(r.Cancelado)==='SIM')return;
    conferirClassificacaoBoleto_(r);
    const data=paraDataIso_(r.Vencimento,ss.getSpreadsheetTimeZone()),valor=paraNumero_(r.Valor),centavos=Math.round(valor*100);
    if(!data || valor===null || !Number.isSafeInteger(centavos) || centavos<=0)throw new Error('Confira vencimento e valor do boleto '+r.BoletoID);
    const dias=ordinalNotificacao_(data)-ordinal;
    const grupo=grupos[dias<0?0:dias===0?1:2];
    let url='';try{url=urlSegura_(r.Arquivo);}catch(e){/* Link inválido não omite uma obrigação conhecida. */}
    grupo.itens.push({id:String(r.BoletoID),beneficiario:nomeBoleto_(r)||'Sem identificação',descricao:String(r.DescricaoBoleto || ''),
      tipo:tipoBoleto_(r)==='DIVERSO'?rotuloCategoriaDespesa_(r.CategoriaDespesa):'Fornecedor',data:data,centavos:centavos,dias:dias,url:url});
  });
  // Ordena todas as obrigações antes do recorte; vencidos/hoje não são limitados pela preferência de futuros.
  grupos.forEach(g=>g.itens.sort((a,b)=>a.data.localeCompare(b.data)||a.beneficiario.localeCompare(b.beneficiario,'pt-BR')||a.id.localeCompare(b.id)));
  const totalFuturos=grupos[2].itens.length;
  grupos[2].itens=grupos[2].itens.slice(0,limite);
  grupos.forEach(g=>{g.totalCentavos=g.itens.reduce((s,b)=>s+b.centavos,0);if(!Number.isSafeInteger(g.totalCentavos))throw new Error('Total de boletos fora do limite numérico.');});
  const total=grupos.reduce((s,g)=>s+g.totalCentavos,0);
  if(!Number.isSafeInteger(total))throw new Error('Total do resumo fora do limite numérico.');
  return {hoje:hoje,grupos:grupos,quantidadeProximos:limite,totalFuturos:totalFuturos,quantidade:grupos.reduce((s,g)=>s+g.itens.length,0),totalCentavos:total};
}
/** Auditoria: Três seções quando há obrigações; base sem abertos recebe mensagem curta, no mesmo agendamento. */
function mensagemNotificacoes_(resumo,horario,agora) {
  const esc=escaparNotificacao_,data=resumo.hoje.split('-').reverse().join('/');
  const texto=['Lunaris — resumo de boletos','Referência: '+data+' · horário programado '+horario+' (Brasília)'];
  let html='<div style="font:15px Arial,sans-serif;color:#172338;max-width:780px;margin:auto"><h1 style="font-size:23px">Lunaris · resumo de boletos</h1><p>'+esc(data)+' · envio programado '+esc(horario)+' (Brasília)</p>';
  if(!resumo.quantidade){
    texto.push('\nNão há boletos em aberto cadastrados no sistema.');
    html+='<p>Não há boletos em aberto cadastrados no sistema.</p>';
  }else resumo.grupos.forEach((g,n)=>{
    texto.push('\n'+g.titulo+' — '+g.itens.length+' boleto(s) — '+moedaNotificacao_(g.totalCentavos));
    html+='<h2 style="font-size:19px;color:'+['#b42318','#9a6700','#145e91'][n]+'">'+esc(g.titulo)+'</h2><p>'+g.itens.length+' boleto(s) · <strong>'+esc(moedaNotificacao_(g.totalCentavos))+'</strong></p>';
    if(!g.itens.length){texto.push('Nenhum boleto neste grupo.');html+='<p>Nenhum boleto neste grupo.</p>';return;}
    if(n===2){
      const recorte='Mostrando '+g.itens.length+' de '+resumo.totalFuturos+' boleto(s) futuro(s) em aberto, sem limite de data. O total considera apenas os exibidos.';
      texto.push(recorte);html+='<p style="font-size:12px">'+esc(recorte)+'</p>';
    }
    html+='<table style="width:100%;border-collapse:collapse;font-size:14px"><thead><tr><th scope="col" style="text-align:left">Conta</th><th scope="col" style="text-align:left">Vencimento</th><th scope="col" style="text-align:right">Valor</th></tr></thead><tbody>';
    g.itens.forEach(b=>{
      const venc=b.data.split('-').reverse().join('/'),prazo=b.dias<0?' · '+(-b.dias)+' dia(s) de atraso':b.dias>0?' · vence em '+b.dias+' '+(b.dias===1?'dia':'dias'):'';
      texto.push(b.beneficiario+' · '+b.tipo+(b.descricao?' · '+b.descricao:'')+' | '+venc+prazo+' | '+moedaNotificacao_(b.centavos)+(b.url?' | '+b.url:''));
      html+='<tr><td style="padding:10px 6px 10px 0;border-bottom:1px solid #dde3ec;overflow-wrap:anywhere"><strong>'+esc(b.beneficiario)+'</strong><br>'+esc(b.tipo)+(b.descricao?'<br>'+esc(b.descricao):'')+(b.url?'<br><a href="'+esc(b.url)+'">Abrir boleto</a>':'')+'</td><td style="padding:10px 4px;border-bottom:1px solid #dde3ec">'+esc(venc+prazo)+'</td><td style="padding:10px 0 10px 6px;text-align:right;border-bottom:1px solid #dde3ec">'+esc(moedaNotificacao_(b.centavos))+'</td></tr>';
    });html+='</tbody></table>';
  });
  const rodape=(resumo.quantidade?'Situação registrada no app; pagamentos feitos fora dele precisam ser marcados. ':'')+'Este resumo se repete em cada horário configurado.';
  if(resumo.quantidade){texto.push('\nTotal deste resumo: '+moedaNotificacao_(resumo.totalCentavos)+'.');html+='<p><strong>'+esc('Total deste resumo: '+moedaNotificacao_(resumo.totalCentavos))+'</strong></p>';}
  texto.push('\n'+rodape);html+='<p style="font-size:12px">'+esc(rodape)+' Atualizado em '+esc(Utilities.formatDate(agora,CONFIG.TIMEZONE,'dd/MM/yyyy HH:mm'))+'.</p></div>';
  const body=texto.join('\n');if(Utilities.newBlob(html).getBytes().length>180000 || Utilities.newBlob(body).getBytes().length>180000)throw new Error('Resumo excede o limite de tamanho de e-mail. Revise a quantidade de registros.');
  return {subject:'[Lunaris] Boletos — '+data+' — '+horario,body:body,htmlBody:html,name:'Lunaris'};
}
/** Auditoria: Prévia usa os dados atuais e devolve texto; nunca aciona MailApp.sendEmail. */
function visualizarResumoNotificacoes(dados) {
  autorizar_();
  // A prévia pode usar o limite digitado antes de salvar; não persiste preferências ou dispara e-mail.
  const limite=dados && Object.prototype.hasOwnProperty.call(dados,'quantidadeProximos')?quantidadeProximosNotificacoes_(dados.quantidadeProximos):undefined;
  return comTrava_(()=>{const ss=abrirBase_(),agora=agoraNotificacao_(),r=resumoNotificacoes_(ss,agora,limite);return {texto:mensagemNotificacoes_(r,'prévia',agora).body};});
}
/** Auditoria: Horários elegíveis seguem calendário de Brasília, não enviam antes e não recuperam dias/horários antigos. */
function horariosDevidosNotificacoes_(cfg,agora) {
  const hoje=Utilities.formatDate(agora,CONFIG.TIMEZONE,'yyyy-MM-dd'),hora=Utilities.formatDate(agora,CONFIG.TIMEZONE,'HH:mm');
  const dia=new Date(ordinalNotificacao_(hoje)*86400000).getUTCDay(),min=Number(hora.slice(0,2))*60+Number(hora.slice(3));
  if(!cfg.diasSemana.includes(dia))return [];
  return cfg.horarios.filter(h=>{
    const delta=min-(Number(h.slice(0,2))*60+Number(h.slice(3)));
    const programado=Utilities.parseDate(hoje+' '+h+':00',CONFIG.TIMEZONE,'yyyy-MM-dd HH:mm:ss');
    return delta>=0 && delta<NOTIFICACOES.JANELA_MINUTOS && programado.getTime()>=new Date(cfg.vigenteDesde).getTime();
  });
}
/** Auditoria: Identidade determinística por data/horário/destinatário impede duplicação acidental no mesmo envio. */
function chaveEnvioNotificacao_(dia,horario,email) { return dia+'|'+horario+'|'+sha256_(email); }
/**
 * Auditoria: Entrada exclusiva do acionador. Não exige usuário ativo de navegador;
 * confere usuário efetivo, triggerUid, projeto e base gravados na ativação.
 * Reserva antes de enviar: resultado incerto nunca é reenviado automaticamente
 * no mesmo horário. O horário seguinte permanece independente e intencional.
 */
function processarNotificacoesBoletos_(evento) {
  return comTrava_(()=>{
    const ss=abrirBase_(),x=lerNotificacoes_(ss),c=x.cfg,ator=String(Session.getEffectiveUser().getEmail()||'').toLowerCase();
    if(!c.ativo || !evento || String(evento.triggerUid)!==String(c.gatilhoID) || !ator || ator!==c.remetente ||
      c.projetoID!==ScriptApp.getScriptId() || c.planilhaID!==CONFIG.PLANILHA_ID)return {enviados:0};
    const agora=agoraNotificacao_(),horarios=horariosDevidosNotificacoes_(c,agora);if(!horarios.length)return {enviados:0};
    const hoje=Utilities.formatDate(agora,CONFIG.TIMEZONE,'yyyy-MM-dd'),t=tabelaNotificacoes_(ss),existentes=linhas_(t),indice={};
    existentes.forEach(r=>{if(indice[r.EnvioID])throw new Error('ID de notificação duplicado.');indice[r.EnvioID]=r;});
    let enviados=0;
    horarios.forEach(h=>{
      const pendentes=c.destinatarios.filter(email=>{const r=indice[chaveEnvioNotificacao_(hoje,h,email)];return !r || ['SEM_COTA','BLOQUEADO_DADOS'].includes(r.Estado);});
      if(!pendentes.length)return;
      let resumo,msg,erro='';try{resumo=resumoNotificacoes_(ss,agora,c.quantidadeProximos);msg=mensagemNotificacoes_(resumo,h,agora);}catch(e){erro=mensagem_(e);}
      pendentes.forEach(email=>{
        const id=chaveEnvioNotificacao_(hoje,h,email),r=indice[id];
        const campos={Estado:erro?'BLOQUEADO_DADOS':'RESERVADO',Erro:erro,QuantidadeBoletos:resumo?resumo.quantidade:'',TotalCentavos:resumo?resumo.totalCentavos:'',HashResumo:msg?sha256_(msg.body):''};
        if(!erro && MailApp.getRemainingDailyQuota()<1){campos.Estado='SEM_COTA';campos.Erro='Cota diária de destinatários esgotada.';}
        let linha;if(r){linha=r._linha;atualizarCampos_(t,linha,campos);}else{linha=inserir_(t,Object.assign({EnvioID:id,DataReferencia:hoje,Horario:h,Destinatario:email,CriadoEm:agoraNotificacao_(),Remetente:ator},campos));}
        if(campos.Estado!=='RESERVADO')return;
        try{MailApp.sendEmail(Object.assign({to:email},msg));}
        catch(e){atualizarCampos_(t,linha,{Estado:'INCERTO',Erro:mensagem_(e)});return;}
        // Falha de confirmação conserva RESERVADO e não repete um e-mail possivelmente enviado.
        atualizarCampos_(t,linha,{Estado:'ENVIADO',EnviadoEm:agoraNotificacao_(),Erro:''});enviados++;
      });
    });
    return {enviados:enviados};
  });
}
