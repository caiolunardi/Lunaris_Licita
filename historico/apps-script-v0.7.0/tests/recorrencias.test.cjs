/** Auditoria: Competências reais, totais, recuperação e Drive, com serviços sintéticos. Nenhum e-mail real é enviado. */
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {ambiente}=require('./servicos-simulados.cjs');
/** Fixa referência civil para testar virada de mês/ano e vencimentos de fevereiro. */
function base(){const e=ambiente({cells:[['Fornecedor','Valor','Vencimento','Pago','Arquivo','Pago em']]});e.prepare();e.api.hoje_=()=> '2026-10-20';return e;}
/** Intenção mensal com arquivo opcional, sem fornecedor/compra. */
function mensal(e,extra={}){return e.input(undefined,{tipoBoleto:'DIVERSO',beneficiario:'Internet da loja',categoriaDespesa:'INTERNET',fornecedor:'',fornecedorID:'',arquivo:null,valorCentavos:12990,vencimento:'2026-10-31',recorrencia:{diaVencimento:31,ultimaCompetencia:''},...extra});}
/** Lista de regras e títulos confirmados após a geração automática. */
function atual(e){return e.api.obterDados();}
/** Mudança recuperável enviada com a revisão observada pelo usuário. */
function mudar(e,regra,extra={}){return {operacaoID:crypto.randomUUID(),recorrenciaID:regra.id,revisao:regra.revisao,acao:'VALOR',valorCentavos:15000,ultimaCompetencia:'',...extra};}
/** Interrupção única, incluindo falha após a gravação ter acontecido. */
function falha(e,pred){let atingiu=false;e.fail=(...a)=>{if(!atingiu && pred(...a)){atingiu=true;throw Error('Interrupção sintética');}};return ()=>{assert.ok(atingiu);e.fail=null;};}

test('avulsa DIVERSO dispensa arquivo; fornecedor continua obrigatório; sem acesso desnecessário ao Drive',()=>{
 const e=base();e.folderError=true;const p=mensal(e,{recorrencia:null});assert.equal(e.api.cadastrarBoleto(p).estado,'CONCLUIDA');assert.equal(atual(e).boletos.length,1);assert.equal(e.files.length,0);assert.equal(atual(e).boletos[0].arquivo,'');
 assert.throws(()=>e.api.cadastrarBoleto(e.input(undefined,{arquivo:null})),/arquivo/);
});
test('criação mensal repete sem duplicar; regra não soma e o arquivo opcional é só do primeiro mês',()=>{
 const e=base(),p=mensal(e,{arquivo:e.input().arquivo});assert.equal(e.api.cadastrarBoleto(p).estado,'CONCLUIDA');assert.equal(e.api.cadastrarBoleto(p).estado,'CONCLUIDA');const d=atual(e);
 assert.equal(d.recorrencias.length,1);assert.equal(d.boletos.length,12);assert.equal(e.rows('Fornecedores').length,2);assert.equal(e.files.length,1);assert.equal(d.boletos.filter(b=>b.arquivo).length,1);assert.ok(d.boletos.every(b=>b.recorrenciaID===d.recorrencias[0].id));
 assert.equal(new Set(d.boletos.map(b=>b.competencia)).size,12);const writes=e.writes;atual(e);assert.equal(e.writes,writes);
 assert.equal(e.api.obterFinanceiro().painel.compromissosPeriodoCentavos,12990);assert.equal(e.api.obterFinanceiro().painel.recorrentesPeriodoCentavos,12990);assert.equal(e.api.obterFinanceiro().painel.aPagarCentavos,12*12990);
});
test('dias 29 a 31 usam fim do mês sem deriva; fevereiro bissexto e dezembro/janeiro são civis',()=>{
 const e=base();assert.equal(e.api.vencimentoRecorrencia_('2027-02',31),'2027-02-28');assert.equal(e.api.vencimentoRecorrencia_('2028-02',31),'2028-02-29');assert.equal(e.api.vencimentoRecorrencia_('2028-03',31),'2028-03-31');
 assert.equal(e.api.avancarMesRecorrencia_('2026-12',1),'2027-01');e.api.cadastrarBoleto(mensal(e));assert.equal(atual(e).boletos.find(b=>b.competencia==='2027-02').vencimento,'2027-02-28');
});
test('regra recusa fornecedor, dia inválido, primeiro incompatível, término anterior e valor zero',()=>{
 const e=base();for(const extra of [{recorrencia:{diaVencimento:0}},{recorrencia:{diaVencimento:31,ultimaCompetencia:'2026-09'}},{vencimento:'2026-10-30'},{valorCentavos:0},{tipoBoleto:'FORNECEDOR',fornecedor:'Fornecedor',beneficiario:'',categoriaDespesa:'',arquivo:e.input().arquivo}])assert.throws(()=>e.api.cadastrarBoleto(mensal(e,extra)));
 assert.equal(e.rows('Operacoes').length,0);assert.equal(e.files.length,0);assert.equal(e.rows('ContasRecorrentes').length,0);
});
test('último mês é inclusivo; começo distante gera o primeiro mês e alcança os outros na sua época',()=>{
 const e=base();e.api.cadastrarBoleto(mensal(e,{recorrencia:{diaVencimento:31,ultimaCompetencia:'2026-12'}}));assert.equal(atual(e).boletos.length,3);
 const f=base();f.api.cadastrarBoleto(mensal(f,{vencimento:'2028-10-31'}));assert.equal(atual(f).boletos.length,1);f.api.hoje_=()=> '2028-10-02';assert.equal(atual(f).boletos.length,12);
});
test('virada do mês expande janela sem recriar pago/cancelado; resumo e compromissos mostram só cada título',()=>{
 const e=base();e.api.cadastrarBoleto(mensal(e));let d=atual(e),b=d.boletos[0];assert.equal(e.api.marcarComoPago(e.payInput(b,{valorPagoCentavos:12990})).estado,'CONCLUIDA');
 e.api.hoje_=()=> '2026-11-01';d=atual(e);assert.equal(d.boletos.length,13);assert.equal(d.boletos.filter(b=>b.pago).length,1);assert.equal(e.api.obterFinanceiro().painel.abertosPeriodoCentavos,12990);
 const resumo=e.api.resumoNotificacoes_(e.ss,new Date('2026-11-01T15:00:00Z'),5);assert.equal(resumo.quantidade,5);assert.equal(resumo.grupos[0].itens.length,0);assert.equal(resumo.totalCentavos,5*12990);
});
test('sem app aberto o relógio existente prepara o mês antes de enviar o lembrete',()=>{
 const e=base();e.api.cadastrarBoleto(mensal(e));atual(e);e.api.agoraNotificacao_=()=>new Date('2026-11-02T13:59:00Z');
 const c=e.api.obterConfiguracaoNotificacoes();e.api.salvarConfiguracaoNotificacoes({revisao:c.revisao,ativo:true,diasSemana:[0,1,2,3,4,5,6],horarios:['11:00'],destinatarios:['caixa@example.com'],quantidadeProximos:5});
 e.identity='';e.api.agoraNotificacao_=()=>new Date('2026-11-02T14:02:00Z');e.api.processarNotificacoesBoletos_({triggerUid:e.triggers[0].id});assert.equal(e.emails.length,1);assert.match(e.emails[0].body,/Internet da loja/);assert.equal(e.rows('Boletos').length,13);assert.equal(e.triggers.length,1);
});
test('falha após inserir regra retoma cadastro original, sem duplicar regra/título ou perder observações',()=>{
 const e=base(),p=mensal(e,{observacoes:'0019\ntexto'}),fim=falha(e,(fase,n)=>fase==='after-write'&&n==='ContasRecorrentes');assert.equal(e.api.cadastrarBoleto(p).estado,'PENDENTE_REVISAO');fim();
 assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'CONCLUIDA');assert.equal(atual(e).recorrencias.length,1);assert.equal(atual(e).boletos.length,12);assert.equal(atual(e).boletos[0].observacoes,'0019\ntexto');assert.ok(atual(e).boletos.slice(1).every(b=>b.observacoes===''));
});
test('falha após gerar competência deixa diário; retomada preserva ID e não duplica',()=>{
 const e=base();e.api.cadastrarBoleto(mensal(e));const fim=falha(e,(fase,n)=>fase==='after-write'&&n==='Boletos');assert.throws(()=>atual(e),/conferência/);fim();const op=e.rows('Operacoes').find(o=>o.Tipo==='GERAR_CONTA_RECORRENTE');
 assert.equal(e.api.retomarOperacao(op.OperacaoID).estado,'CONCLUIDA');assert.equal(atual(e).boletos.length,12);assert.equal(new Set(atual(e).boletos.map(b=>b.id)).size,12);
});
test('alterar valor preserva mês atual e pagos; futuro e próxima expansão usam novo valor sem plano excessivo',()=>{
 const e=base();e.api.cadastrarBoleto(mensal(e,{observacoes:'0019'.repeat(1000)}));atual(e);e.rows('Boletos').slice(1).forEach(r=>e.api.atualizarCampos_(e.table('Boletos'),r._linha,{Observacoes:'x'.repeat(4000)}));let d=atual(e);const pago=d.boletos.find(b=>b.competencia==='2026-12');e.api.marcarComoPago(e.payInput(pago,{valorPagoCentavos:12990}));d=atual(e);const p=mudar(e,d.recorrencias[0]);assert.equal(e.api.alterarContaRecorrente(p).estado,'CONCLUIDA');assert.equal(e.api.alterarContaRecorrente(p).estado,'CONCLUIDA');d=atual(e);
 assert.equal(d.boletos.find(b=>b.competencia==='2026-10').valor,129.9);assert.equal(d.boletos.find(b=>b.competencia==='2026-12').valor,129.9);assert.equal(d.boletos.find(b=>b.competencia==='2026-11').valor,150);assert.equal(d.recorrencias[0].valorCentavos,15000);
 assert.ok(e.rows('Operacoes').find(o=>o.Tipo==='ALTERAR_CONTA_RECORRENTE').PlanoJSON.length<15000);e.api.hoje_=()=> '2026-11-01';assert.equal(atual(e).boletos.find(b=>b.competencia==='2027-10').valor,150);
 assert.throws(()=>e.api.alterarContaRecorrente({...p,operacaoID:crypto.randomUUID()}),/mudou/);
});
test('encerrar preserva mês atual e passados; cancela futuros no histórico e não recria meses depois',()=>{
 const e=base();e.api.cadastrarBoleto(mensal(e));const d=atual(e);assert.equal(e.api.alterarContaRecorrente(mudar(e,d.recorrencias[0],{acao:'ENCERRAR',ultimaCompetencia:'2026-11'})).estado,'CONCLUIDA');
 assert.equal(atual(e).boletos.filter(b=>!b.cancelado).length,2);assert.equal(atual(e).boletos.filter(b=>b.cancelado).length,10);e.api.hoje_=()=> '2027-03-01';assert.equal(atual(e).boletos.length,12);assert.equal(atual(e).recorrencias[0].encerrada,true);
 assert.throws(()=>e.api.alterarContaRecorrente(mudar(e,atual(e).recorrencias[0])),/terminou/);
});
test('futuro pago impede encerrar antes dele; comprovante sem baixa impede mudar/cancelar esse futuro',()=>{
 const e=base();e.api.cadastrarBoleto(mensal(e));let d=atual(e);const futuro=d.boletos.find(b=>b.competencia==='2026-12');e.api.marcarComoPago(e.payInput(futuro,{valorPagoCentavos:12990}));d=atual(e);assert.throws(()=>e.api.alterarContaRecorrente(mudar(e,d.recorrencias[0],{acao:'ENCERRAR',ultimaCompetencia:'2026-10'})),/paga/);
 const t=e.table('Boletos'),r=e.rows('Boletos').find(b=>b.Competencia==='2026-11');e.api.atualizarCampos_(t,r._linha,{ComprovantePagamentoURL:'https://example.com/prova'});d=atual(e);assert.throws(()=>e.api.alterarContaRecorrente(mudar(e,d.recorrencias[0])),/comprovante/);
});
test('interrupção no lote de alteração retoma antes/depois; intervenção externa preservada e bloqueia',()=>{
 for(const externo of [false,true]){const e=base();e.api.cadastrarBoleto(mensal(e));const d=atual(e),p=mudar(e,d.recorrencias[0]),fim=falha(e,(fase,n,r)=>fase==='after-write'&&n==='Boletos'&&r===3);assert.equal(e.api.alterarContaRecorrente(p).estado,'PENDENTE_REVISAO');fim();
 if(externo){e.api.atualizarCampos_(e.table('Boletos'),3,{Observacoes:'Intervenção externa'});assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(e.rows('Boletos')[1].Observacoes,'Intervenção externa');}
 else{assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'CONCLUIDA');assert.equal(atual(e).recorrencias[0].valorCentavos,15000);}
 }
});
test('conta sem arquivo recebe comprovante na pasta configurada, identificado pelo mês/BoletoID; baixa não duplica',()=>{
 const e=base();e.api.cadastrarBoleto(mensal(e));const d=atual(e),b=d.boletos.find(b=>b.competencia==='2026-11');const p={operacaoID:crypto.randomUUID(),boletoID:b.id,versao:b.versao,revisao:b.revisao,substituir:false,arquivo:e.input().arquivo};
 assert.equal(e.api.anexarComprovanteBoleto(p).estado,'CONCLUIDA');assert.equal(e.files.length,1);assert.equal(e.files[0].parentID,e.run('CONFIG.PASTA_BOLETOS_ID'));assert.match(e.files[0].name,/2026-11-30/);assert.ok(e.files[0].name.includes(b.id));assert.equal(atual(e).boletos.find(x=>x.id===b.id).pago,false);
 assert.equal(e.api.anexarComprovanteBoleto(p).estado,'CONCLUIDA');assert.equal(e.files.length,1);
});
test('competência removida/duplicada não reaparece como cobrança nova; regra adulterada é bloqueada',()=>{
 const e=base();e.api.cadastrarBoleto(mensal(e));atual(e);const t=e.table('Boletos'),r=e.rows('Boletos').find(b=>b.Competencia==='2026-12');t.aba.deleteRow(r._linha);assert.throws(()=>atual(e),/removida/);
 const f=base();f.api.cadastrarBoleto(mensal(f));atual(f);const b=f.rows('Boletos')[0];f.api.inserir_(f.table('Boletos'),b);assert.throws(()=>atual(f),/duplicado/);
});
test('pendência financeira impede geração de novos meses; totais ficam suspensos',()=>{
 const e=base();e.api.cadastrarBoleto(mensal(e));let d=atual(e),b=d.boletos[0];const fim=falha(e,(fase,n,r,c)=>fase==='after-write'&&n==='Boletos'&&c===e.table('Boletos').cols.Pago);const p=e.payInput(b,{valorPagoCentavos:12990});assert.equal(e.api.marcarComoPago(p).estado,'PENDENTE_REVISAO');fim();e.api.hoje_=()=> '2026-11-01';assert.equal(atual(e).boletos.length,12);assert.equal(e.api.obterFinanceiro().consolidados,false);assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'CONCLUIDA');assert.equal(atual(e).boletos.length,13);
});
test('preparação 3 para 4 acrescenta somente X:Y e regra; preserva dados/configuração e bloqueia ocupação/pedidos antigos',()=>{
 const e=base(),aba=e.ss.getSheetByName('Boletos');e.api.configDefinir_(e.table('Configuracoes'),'VersaoEsquema','3');e.ss.sheets=e.ss.sheets.filter(s=>s.name!=='ContasRecorrentes');aba.cells=aba.cells.map(r=>r.slice(0,23));const anterior=JSON.stringify(aba.cells),cfg=e.api.configLer_(e.table('Configuracoes'),'NotificacoesBoletos');assert.equal(e.prepare().pronta,true);assert.equal(JSON.stringify(aba.cells.map(r=>r.slice(0,23))),anterior);assert.equal(e.api.configLer_(e.table('Configuracoes'),'NotificacoesBoletos'),cfg);assert.equal(e.table('Boletos').cols.RecorrenciaID,24);assert.equal(e.table('Boletos').cols.Competencia,25);
 const f=base();f.api.configDefinir_(f.table('Configuracoes'),'VersaoEsquema','3');f.ss.getSheetByName('Boletos').cells[0][23]='Meu dado';const writes=f.writes;assert.equal(f.prepare().estado,'PRECISA_REVISAO');assert.equal(f.writes,writes);
});
test('todas as novas entradas exigem autenticação antes de ler/gravar',()=>{
 const e=base();e.identity='';const writes=e.writes;assert.throws(()=>e.api.alterarContaRecorrente({}),/não autorizado/);assert.equal(e.writes,writes);
});

test('atraso grande gera lotes de 24, exige nova atualização e nunca devolve total parcial',()=>{
 const e=base();e.api.cadastrarBoleto(mensal(e,{vencimento:'2024-10-31'}));assert.throws(()=>atual(e),/24 compromissos/);assert.equal(e.rows('Boletos').length,25);assert.equal(e.rows('Operacoes').filter(o=>o.Estado!=='CONCLUIDA').length,0);
 assert.equal(atual(e).boletos.length,36);assert.equal(e.api.obterFinanceiro().painel.compromissosPeriodoCentavos,12990);assert.equal(new Set(e.rows('Boletos').map(b=>b.BoletoID)).size,36);
});
test('regra vazia/com fórmula, vínculo ausente e dia mensal adulterado bloqueiam antes de novas cobranças',()=>{
 for(const adulterar of [
  e=>e.api.atualizarCampos_(e.table('ContasRecorrentes'),2,{RecorrenciaID:''}),
  e=>e.api.atualizarCampos_(e.table('Boletos'),2,{Vencimento:'2026-10-30'}),
  e=>e.api.atualizarCampos_(e.table('Boletos'),2,{RecorrenciaID:'outra-regra'})
 ]){const e=base();e.api.cadastrarBoleto(mensal(e));adulterar(e);assert.throws(()=>atual(e));assert.equal(e.rows('Boletos').length,1);}
});
test('migração 3 com pedido pendente não cria a nova tabela nem cabeçalhos',()=>{
 const e=base(),p=mensal(e),fim=falha(e,(fase,n)=>fase==='after-write'&&n==='Boletos');assert.equal(e.api.cadastrarBoleto(p).estado,'PENDENTE_REVISAO');fim();e.api.configDefinir_(e.table('Configuracoes'),'VersaoEsquema','3');
 e.ss.sheets=e.ss.sheets.filter(s=>s.name!=='ContasRecorrentes');const b=e.ss.getSheetByName('Boletos');b.cells=b.cells.map(r=>r.slice(0,23));const before=JSON.stringify(b.cells),writes=e.writes;
 const r=e.api.prepararBase();assert.equal(r.estado,'PRECISA_REVISAO');assert.match(r.conflitos.join(' '),/pedido pendente/);assert.equal(e.writes,writes);assert.equal(JSON.stringify(b.cells),before);assert.equal(e.ss.getSheetByName('ContasRecorrentes'),null);
});
test('comprovante sem boleto conserva pasta planejada e bloqueia troca de configuração antes da retomada',()=>{
 const e=base();e.api.cadastrarBoleto(mensal(e));const b=atual(e).boletos[0],p=e.payInput(b,{valorPagoCentavos:12990,arquivoComprovante:e.input().arquivo}),fim=falha(e,fase=>fase==='after-file');assert.equal(e.api.marcarComoPago(p).estado,'PENDENTE_REVISAO');fim();
 e.api.configDefinir_(e.table('Configuracoes'),'PastaBoletosID','outra-pasta');assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(e.files.length,1);assert.equal(e.rows('Boletos')[0].Pago,'NÃO');
 e.api.configDefinir_(e.table('Configuracoes'),'PastaBoletosID',e.run('CONFIG.PASTA_BOLETOS_ID'));assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'CONCLUIDA');assert.equal(e.files.length,1);
});

test('período futuro solicitado amplia projeção antes de calcular, sem zerar os meses ainda não preparados',()=>{
 const e=base();e.api.cadastrarBoleto(mensal(e));assert.equal(atual(e).boletos.length,12);
 const f=e.api.obterFinanceiro({inicio:'2027-10-01',fim:'2027-12-31'});assert.equal(f.painel.compromissosPeriodoCentavos,3*12990);assert.equal(f.painel.recorrentesPeriodoCentavos,3*12990);assert.equal(atual(e).boletos.length,15);
 assert.throws(()=>e.api.obterFinanceiro({inicio:'2040-01-01',fim:'2040-12-31'}),/dez anos/);
});

test('pagamento pendente protege a competência mesmo se valor/data forem preservados',()=>{
 const e=base();e.api.cadastrarBoleto(mensal(e));const b=atual(e).boletos[0],p=e.payInput(b,{valorPagoCentavos:12990}),fim=falha(e,(fase,n,r,c,rows)=>fase==='after-write'&&n==='Operacoes'&&c===e.table('Operacoes').cols.Estado&&rows[0][0]==='EM_ANDAMENTO');
 assert.equal(e.api.marcarComoPago(p).estado,'PENDENTE_REVISAO');fim();e.api.atualizarCampos_(e.table('Boletos'),2,{RecorrenciaID:'',Competencia:''});const r=e.api.retomarOperacao(p.operacaoID);assert.equal(r.estado,'PENDENTE_REVISAO');assert.match(r.erro,/vínculo mensal/);assert.equal(e.rows('Boletos')[0].Pago,'NÃO');
 e.api.atualizarCampos_(e.table('Boletos'),2,{RecorrenciaID:b.recorrenciaID,Competencia:b.competencia});assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'CONCLUIDA');
});
