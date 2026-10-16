/** Auditoria: e-mails, relógios, falhas e base sintéticos; nenhum teste chama Google ou destinatários reais. */
const test=require('node:test'),assert=require('node:assert/strict');
const {ambiente,Sheet}=require('./servicos-simulados.cjs');
/** Fixa somente o relógio do módulo; datas comerciais conservam os serviços existentes. */
function agora(e,iso){e.api.agoraNotificacao_=()=>new Date(iso);}
/** Monta fixture com limites de data, duas obrigações idênticas e os dois tipos de boleto. */
function fixture(){
 const cells=[['Fornecedor','Valor','Vencimento','Pago','Arquivo','Pago em'],
  ['Vencido & <teste>',10,'2026-10-14','NÃO','https://example.com/boleto?a=1&b=2',''],
  ['Hoje',20,'2026-10-15','NÃO','',''],['Dia cinco',30,'2026-10-20','NÃO','',''],
  ['Fora',40,'2026-10-21','NÃO','',''],['Pago',50,'2026-10-14','SIM','','2026-10-14'],
  ['Repetido',5,'2026-10-14','NÃO','',''],['Repetido',5,'2026-10-14','NÃO','','']];
 const e=ambiente({cells});assert.equal(e.prepare().pronta,true);agora(e,'2026-10-15T10:00:00Z');
 return e;
}
/** Configura pelo endpoint público, com a revisão realmente retornada pela leitura. */
function salvar(e,extra={}){const d=e.api.obterConfiguracaoNotificacoes();return e.api.salvarConfiguracaoNotificacoes({ativo:true,diasSemana:[4],horarios:['08:00','13:00','18:00'],destinatarios:'Pessoa@EXAMPLE.com; esposa@example.com',revisao:d.revisao,...extra});}
/** Dispara apenas o acionador efetivamente instalado, inclusive sem usuário ativo de navegador. */
function disparar(e,iso){agora(e,iso);const c=e.api.lerNotificacoes_(e.ss).cfg;return e.api.processarNotificacoesBoletos_({triggerUid:c.gatilhoID});}

test('preparação é aditiva/retomável, não ativa envios e não muda fontes financeiras',()=>{
 const e=fixture(),b=e.api.dadosFluxo_(e.ss),hash=e.api.hashFontesFinanceiras_(e.ss,b,[]),antes=JSON.stringify(e.ss.getSheetByName('Boletos').cells);
 const c=e.api.obterConfiguracaoNotificacoes();assert.equal(c.configuracao.ativo,false);assert.deepEqual(Array.from(c.configuracao.horarios),['08:00','13:00','18:00']);assert.equal(e.triggers.length,0);assert.equal(e.emails.length,0);
 e.prepare();assert.equal(e.ss.getSheets().filter(s=>s.name==='NotificacoesEnvios').length,1);assert.equal(JSON.stringify(e.ss.getSheetByName('Boletos').cells),antes);
 e.api.inserir_(e.table('NotificacoesEnvios'),{EnvioID:'sintetico',Estado:'ENVIADO'});assert.equal(e.api.hashFontesFinanceiras_(e.ss,e.api.dadosFluxo_(e.ss),[]),hash);
});
test('valida dias, horários distintos, endereços e ativação sem destinatários',()=>{
 const e=fixture();for(const extra of [{diasSemana:[]},{diasSemana:[7]},{diasSemana:['4']},{horarios:[]},{horarios:['24:00']},{horarios:['08:00','08:00']},{destinatarios:''},{destinatarios:'a@b, injecao\r\nBcc:outro@example.com'}])assert.throws(()=>salvar(e,extra));
 assert.equal(e.triggers.length,0);assert.equal(e.emails.length,0);const r=salvar(e,{destinatarios:'A@example.com; a@EXAMPLE.com\nb@example.com'});assert.deepEqual(Array.from(r.configuracao.destinatarios),['a@example.com','b@example.com']);assert.equal(e.triggers.length,1);assert.equal(e.triggers[0].minutos,5);
});
test('resumo inclui vencidos, hoje e futuros além de cinco dias; exclui pagos/cancelados sem fundir boletos iguais',()=>{
 const e=fixture(),t=e.table('Boletos'),r=e.rows('Boletos')[2];
 e.api.atualizarCampos_(t,r._linha,{Fornecedor:'',FornecedorID:'',TipoBoleto:'DIVERSO',CategoriaDespesa:'INTERNET',Beneficiario:'Internet',DescricaoBoleto:'Mensalidade'});
 const resumo=e.api.resumoNotificacoes_(e.ss,new Date('2026-10-15T11:02:00Z'));
 assert.deepEqual(Array.from(resumo.grupos,g=>g.itens.length),[3,1,2]);assert.equal(resumo.totalCentavos,11000);assert.equal(resumo.grupos[2].itens[0].tipo,'Internet');
 const msg=e.api.mensagemNotificacoes_(resumo,'08:00',new Date('2026-10-15T11:02:00Z'));for(const s of ['Vencidos','Vencem hoje','Próximos boletos a vencer'])assert.ok(msg.body.includes(s));
 assert.match(msg.htmlBody,/Vencido &amp; &lt;teste&gt;/);assert.match(msg.htmlBody,/a=1&amp;b=2/);assert.ok(msg.body.includes('Fora'));assert.ok(!msg.body.includes('Pago |'));assert.match(msg.body,/vence em 6 dias/);
 e.api.atualizarCampos_(t,r._linha,{Cancelado:'SIM'});assert.equal(e.api.resumoNotificacoes_(e.ss,new Date('2026-10-15T11:02:00Z')).quantidade,5);
});
test('três horários repetem os três grupos mesmo sem alteração; repetição de acionador não duplica',()=>{
 const e=fixture();salvar(e);e.identity='';
 for(const iso of ['2026-10-15T11:02:00Z','2026-10-15T16:02:00Z','2026-10-15T21:02:00Z']){
  assert.equal(disparar(e,iso).enviados,2);assert.equal(disparar(e,iso).enviados,0);
 }
 assert.equal(e.emails.length,6);for(const m of e.emails){assert.ok(!m.to.includes(','));for(const s of ['Vencidos','Vencem hoje','Próximos boletos a vencer'])assert.ok(m.body.includes(s));}
 assert.equal(e.rows('NotificacoesEnvios').filter(r=>r.Estado==='ENVIADO').length,6);
});
test('pagamento entre horários sai do próximo resumo; comprovante sozinho conserva obrigação',()=>{
 const e=fixture();salvar(e);disparar(e,'2026-10-15T11:02:00Z');let b=e.api.obterDados().boletos.find(b=>b.fornecedor==='Hoje');
 assert.equal(e.api.marcarComoPago(e.payInput(b,{dataPagamento:'2026-10-15',valorPagoCentavos:2000})).estado,'CONCLUIDA');
 const r=e.rows('Boletos')[0];e.api.atualizarCampos_(e.table('Boletos'),r._linha,{ComprovantePagamentoURL:'https://example.com/comprovante'});
 disparar(e,'2026-10-15T16:02:00Z');assert.match(e.emails[0].body,/Hoje ·/);assert.ok(!e.emails[2].body.includes('Hoje ·'));assert.ok(e.emails[2].body.includes('Vencido & <teste>'));
});
test('dias da semana, horário futuro, início da ativação e janela de atraso respeitam Brasília',()=>{
 const e=fixture();salvar(e);assert.equal(disparar(e,'2026-10-15T10:59:00Z').enviados,0);assert.equal(disparar(e,'2026-10-15T11:30:00Z').enviados,0);assert.equal(disparar(e,'2026-10-16T11:02:00Z').enviados,0);
 agora(e,'2026-10-15T11:10:00Z');salvar(e,{destinatarios:'novo@example.com'});assert.equal(disparar(e,'2026-10-15T11:12:00Z').enviados,0);assert.equal(disparar(e,'2026-10-15T16:02:00Z').enviados,1);
 const c={diasSemana:[4],horarios:['00:00'],vigenteDesde:'2026-10-14T00:00:00Z'};
 assert.deepEqual(Array.from(e.api.horariosDevidosNotificacoes_(c,new Date('2026-10-15T02:59:00Z'))),[]);assert.deepEqual(Array.from(e.api.horariosDevidosNotificacoes_(c,new Date('2026-10-15T03:02:00Z'))),['00:00']);
});
test('revisão evita sobrescrita, relógio é único, pausar bloqueia evento antigo e permite troca de remetente',()=>{
 const e=fixture(),antigo=e.api.obterConfiguracaoNotificacoes();salvar(e);salvar(e);assert.equal(e.triggers.length,1);
 assert.throws(()=>e.api.salvarConfiguracaoNotificacoes({...antigo.configuracao,revisao:antigo.revisao}),/mudaram/);
 const evento={triggerUid:e.triggers[0].id};e.identity=e.effective='esposa@example.com';assert.equal(e.api.obterConfiguracaoNotificacoes().podeEditar,false);assert.throws(()=>salvar(e),/Somente/);
 e.identity=e.effective='dono@example.com';salvar(e,{ativo:false});assert.equal(e.triggers.length,0);assert.equal(e.api.processarNotificacoesBoletos_(evento).enviados,0);
 e.identity=e.effective='esposa@example.com';salvar(e);assert.equal(e.api.lerNotificacoes_(e.ss).cfg.remetente,'esposa@example.com');assert.equal(disparar(e,'2026-10-15T11:02:00Z').enviados,2);
});
test('evento, remetente, projeto e base são conferidos sem enfraquecer autenticação do webapp',()=>{
 const e=fixture();salvar(e);agora(e,'2026-10-15T11:02:00Z');assert.equal(e.api.processarNotificacoesBoletos_({triggerUid:'falso'}).enviados,0);assert.equal(e.api.processarNotificacoesBoletos_().enviados,0);
 e.effective='outro@example.com';assert.equal(disparar(e,'2026-10-15T11:02:00Z').enviados,0);e.effective='dono@example.com';e.scriptID='outra-copia';assert.equal(disparar(e,'2026-10-15T11:02:00Z').enviados,0);
 e.identity='';assert.throws(()=>e.api.obterConfiguracaoNotificacoes(),/não autorizado/);assert.equal(e.emails.length,0);
});
test('cota esgotada permite retomada na mesma janela sem repetir destinatário já enviado',()=>{
 const e=fixture();salvar(e);e.quota=1;assert.equal(disparar(e,'2026-10-15T11:02:00Z').enviados,1);assert.equal(e.rows('NotificacoesEnvios').filter(r=>r.Estado==='SEM_COTA').length,1);
 e.quota=10;assert.equal(disparar(e,'2026-10-15T11:07:00Z').enviados,1);assert.equal(new Set(e.emails.map(m=>m.to)).size,2);
});
test('falha após envio fica incerta, não repete naquele horário e continua no horário seguinte',()=>{
 const e=fixture();salvar(e,{destinatarios:'um@example.com'});let uma=true;e.fail=p=>{if(p==='after-email'&&uma){uma=false;throw Error('Resposta de envio perdida');}};
 assert.equal(disparar(e,'2026-10-15T11:02:00Z').enviados,0);assert.equal(e.emails.length,1);assert.equal(e.rows('NotificacoesEnvios')[0].Estado,'INCERTO');e.fail=null;
 assert.equal(disparar(e,'2026-10-15T11:07:00Z').enviados,0);assert.equal(disparar(e,'2026-10-15T16:02:00Z').enviados,1);assert.equal(e.emails.length,2);
});
test('falha na confirmação do diário não repete mensagem possivelmente entregue',()=>{
 const e=fixture();salvar(e,{destinatarios:'um@example.com'});e.fail=(p,n,r,c,v)=>{if(p==='before-write'&&n==='NotificacoesEnvios'&&v?.[0]?.[0]==='ENVIADO')throw Error('Falha no diário');};
 assert.throws(()=>disparar(e,'2026-10-15T11:02:00Z'),/diário/);assert.equal(e.emails.length,1);e.fail=null;assert.equal(e.rows('NotificacoesEnvios')[0].Estado,'RESERVADO');assert.equal(disparar(e,'2026-10-15T11:07:00Z').enviados,0);
});
test('operação pendente ou dado inválido bloqueia resumo, registra motivo e libera após correção',()=>{
 const e=fixture();salvar(e);e.api.inserir_(e.table('Operacoes'),{OperacaoID:'pendente',Tipo:'PAGAR_BOLETO',Estado:'PENDENTE_REVISAO'});
 assert.equal(disparar(e,'2026-10-15T11:02:00Z').enviados,0);assert.match(e.rows('NotificacoesEnvios')[0].Erro,/conferência/);
 e.api.atualizarCampos_(e.table('Operacoes'),2,{Estado:'CONCLUIDA'});const t=e.table('Boletos');e.api.atualizarCampos_(t,2,{Vencimento:'31/02/2026'});
 assert.equal(disparar(e,'2026-10-15T11:07:00Z').enviados,0);e.api.atualizarCampos_(t,2,{Vencimento:'2026-10-14'});assert.equal(disparar(e,'2026-10-15T11:12:00Z').enviados,2);
});
test('prévia não envia/instala; resumo vazio é enviado nos horários para manter frequência pedida',()=>{
 const e=ambiente({cells:[['Fornecedor','Valor','Vencimento','Pago','Arquivo','Pago em']]});e.prepare();agora(e,'2026-10-15T10:00:00Z');assert.match(e.api.visualizarResumoNotificacoes().texto,/Não há boletos em aberto cadastrados no sistema/);assert.equal(e.triggers.length,0);assert.equal(e.emails.length,0);
 salvar(e,{destinatarios:'um@example.com'});disparar(e,'2026-10-15T11:02:00Z');assert.match(e.emails[0].body,/Não há boletos em aberto/);assert.doesNotMatch(e.emails[0].body,/R\$ 0,00|Vencidos|Vencem hoje|Próximos boletos/);assert.doesNotMatch(e.emails[0].htmlBody,/<table|<h2/);
});

test('quantidade recorta somente futuros depois de ordenar e soma somente títulos exibidos',()=>{
 const cells=[['Fornecedor','Valor','Vencimento','Pago','Arquivo','Pago em'],
  ['Último distante',1000,'2031-01-01','NÃO','',''],['Primeiro futuro',11,'2026-10-16','NÃO','',''],
  ['Mesmo vencimento B',22,'2026-10-20','NÃO','',''],['Mesmo vencimento A',33,'2026-10-20','NÃO','',''],
  ['Muito vencido',44,'2020-01-01','NÃO','',''],['Segundo vencido',55,'2026-10-14','NÃO','',''],['Hoje',66,'2026-10-15','NÃO','',''],
  ['Pago futuro',9999,'2026-10-16','SIM','',''],['Cancelado futuro',9999,'2026-10-16','NÃO','','']];
 const e=ambiente({cells});e.prepare();e.api.atualizarCampos_(e.table('Boletos'),10,{Cancelado:'SIM'});agora(e,'2026-10-15T10:00:00Z');salvar(e,{quantidadeProximos:2});
 const r=e.api.resumoNotificacoes_(e.ss,new Date('2026-10-15T15:00:00Z'));assert.deepEqual(Array.from(r.grupos,g=>g.itens.length),[2,1,2]);assert.equal(r.totalFuturos,4);
 assert.deepEqual(Array.from(r.grupos[2].itens,b=>b.beneficiario),['Primeiro futuro','Mesmo vencimento A']);assert.equal(r.grupos[2].totalCentavos,4400);assert.equal(r.totalCentavos,20900);
 const msg=e.api.mensagemNotificacoes_(r,'13:00',new Date('2026-10-15T16:00:00Z'));assert.match(msg.body,/Mostrando 2 de 4/);assert.match(msg.body,/vence em 1 dia\b/);assert.doesNotMatch(msg.body,/Último distante|Mesmo vencimento B|Pago futuro|Cancelado futuro/);
});
test('quantidade valida limites e não altera frequência; ausência em cliente antigo conserva preferência salva',()=>{
 const e=fixture();for(const n of [0,-1,51,1.5,'5',null,true])assert.throws(()=>salvar(e,{quantidadeProximos:n}),/próximos boletos/);
 const d=salvar(e,{quantidadeProximos:50});assert.equal(d.configuracao.quantidadeProximos,50);const id=e.triggers[0].id,inicio=d.configuracao.vigenteDesde;
 agora(e,'2026-10-15T10:20:00Z');const antigo=salvar(e);assert.equal(antigo.configuracao.quantidadeProximos,50);assert.equal(antigo.configuracao.vigenteDesde,inicio);assert.equal(e.triggers[0].id,id);assert.equal(e.emails.length,0);
});
test('JSON 0.6.0 sem quantidade usa cinco sem escrever, pausar ou reiniciar vigência',()=>{
 const e=fixture();const ativo=salvar(e),cfg={...ativo.configuracao};delete cfg.quantidadeProximos;e.api.configDefinir_(e.table('Configuracoes'),'NotificacoesBoletos',JSON.stringify(cfg));
 const antes=e.writes,id=e.triggers[0].id,r=e.api.obterConfiguracaoNotificacoes();assert.equal(r.configuracao.quantidadeProximos,5);assert.equal(e.writes,antes);assert.equal(e.triggers[0].id,id);assert.equal(r.configuracao.vigenteDesde,cfg.vigenteDesde);assert.equal(r.configuracao.ativo,true);
});
test('prévia usa quantidade não salva sem gravar e mantém futura distante visível',()=>{
 const e=fixture();const t=e.table('Boletos');e.api.atualizarCampos_(t,4,{Vencimento:'2027-02-01'});e.api.atualizarCampos_(t,5,{Vencimento:'2028-02-01'});
 const antes=e.api.configLer_(e.table('Configuracoes'),'NotificacoesBoletos'),escritas=e.writes;
 const um=e.api.visualizarResumoNotificacoes({quantidadeProximos:1}).texto,dois=e.api.visualizarResumoNotificacoes({quantidadeProximos:2}).texto;
 assert.match(um,/01\/02\/2027/);assert.doesNotMatch(um,/01\/02\/2028/);assert.match(dois,/01\/02\/2028/);assert.equal(e.api.configLer_(e.table('Configuracoes'),'NotificacoesBoletos'),antes);assert.equal(e.writes,escritas);assert.equal(e.emails.length,0);assert.equal(e.triggers.length,0);
});
test('futuros do mesmo vencimento mantêm IDs distintos e limite pode mostrar menos que o disponível',()=>{
 const e=fixture(),t=e.table('Boletos'),linhas=e.rows('Boletos');linhas.forEach(r=>e.api.atualizarCampos_(t,r._linha,{Pago:'NÃO',Vencimento:'2030-01-01'}));
 const r=e.api.resumoNotificacoes_(e.ss,new Date('2026-10-15T15:00:00Z'),1);assert.equal(r.totalFuturos,7);assert.equal(r.quantidade,1);assert.equal(new Set(r.grupos[2].itens.map(b=>b.id)).size,1);
 const todos=e.api.resumoNotificacoes_(e.ss,new Date('2026-10-15T15:00:00Z'),50);assert.equal(todos.quantidade,7);assert.equal(todos.grupos[2].itens.filter(b=>b.beneficiario==='Repetido').length,2);assert.equal(new Set(todos.grupos[2].itens.map(b=>b.id)).size,7);
});
test('próximo dia reclassifica hoje/vencidos sem duplicar futuro e três horários usam quantidade salva',()=>{
 const e=fixture();salvar(e,{quantidadeProximos:1,destinatarios:'um@example.com'});for(const iso of ['2026-10-15T11:02:00Z','2026-10-15T16:02:00Z','2026-10-15T21:02:00Z'])disparar(e,iso);
 assert.equal(e.emails.length,3);for(const m of e.emails){assert.match(m.body,/Mostrando 1 de 2/);assert.doesNotMatch(m.body,/Fora ·/);}
 const amanha=e.api.resumoNotificacoes_(e.ss,new Date('2026-10-16T15:00:00Z'),1);assert.equal(amanha.grupos[0].itens.filter(b=>b.beneficiario==='Hoje').length,1);assert.equal(amanha.grupos[1].itens.length,0);assert.equal(amanha.grupos[2].itens.length,1);assert.equal(amanha.grupos[2].itens[0].dias,4);
});
test('conflito de aba técnica e JSON corrompido não são sobrescritos',()=>{
 const e=ambiente();e.ss.sheets.push(new Sheet(e,'NotificacoesEnvios',[['Não apagar'],['Conteúdo existente']]));const r=e.prepare();assert.equal(r.pronta,false);assert.match(r.erro,/Cabeçalho incompatível/);assert.equal(e.ss.getSheetByName('NotificacoesEnvios').cells[1][0],'Conteúdo existente');
 const f=fixture();f.api.configDefinir_(f.table('Configuracoes'),'NotificacoesBoletos','{');assert.throws(()=>f.api.obterConfiguracaoNotificacoes(),/inválida/);
});
