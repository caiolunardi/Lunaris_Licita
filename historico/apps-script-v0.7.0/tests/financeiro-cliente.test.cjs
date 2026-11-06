/** Contrato da interface em DOM simulado: textos, rascunhos, revisões e bloqueios. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
/** Snapshot sintético com centavos distintos para detectar troca entre crédito e retenção. */
function snapshot(){
 return {hoje:'2026-10-08',fuso:'America/Sao_Paulo',periodo:{inicio:'2026-10-01',fim:'2026-10-31'},antecedenciaDias:5,consolidados:true,problemas:[],pendencias:[],boletos:[],alertas:[],
  contas:[{id:'conta1',titulo:'NF 001 · parcela 1',orgao:'Órgão <teste>',versao:3,revisao:'revisao-original',ativa:true,erro:'',encerrada:false,provisoria:false,brutoCentavos:500000,retencaoPrevistaCentavos:20000,creditadoCentavos:100000,retidoCentavos:0,saldoCentavos:400000,vencimento:'2026-10-10',prazo:'PROXIMA',situacao:'PARCIAL',movimentos:[{RecebimentoID:'cred1',TipoMovimento:'RECEBIMENTO',DataCredito:'2026-10-01',ValorRecebido:1000,RetencaoConfirmada:0,ComprovanteURL:'javascript:alert(1)',estornado:false}],historico:[]}],
  processos:[{id:'lic1',titulo:'001/2026',orgao:'Órgão',versao:2,revisao:'rev-processo',encerradaEm:'',podeEncerrar:true,motivos:[],fornecedorAbertoCentavos:300000,financeiro:{creditadoCentavos:100000,retidoCentavos:0,saldoCentavos:400000}}],
  resumosNF:[],resumosEmpenho:[],painel:{aReceberCentavos:400000,aPagarCentavos:300000,aPagarFornecedoresCentavos:300000,aPagarDiversosCentavos:0,pagosFornecedoresPeriodoCentavos:0,pagosDiversosPeriodoCentavos:0,creditosPeriodoCentavos:100000,retencoesPeriodoCentavos:0,pagosPeriodoCentavos:0,comprasCustoCentavos:300000,pagamentosDesconhecidos:1}};
}
/** Elementos mínimos e respostas controladas; não é prova de layout ou acessibilidade real. */
function cliente(d=snapshot(),handler){
 const els=new Map(),calls=[];let pedido=null,fechou=0,foco='';
 const decode=s=>String(s).replace(/&(amp|lt|gt|quot|#39);/g,(_,x)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"}[x]));
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 /** Parseia somente controles do formulário; preserva valor digitado até uma renderização nova. */
 function element(id){
  if(els.has(id))return els.get(id);let html='';
  const n={id,value:'',textContent:'',dataset:{},hidden:false,disabled:false,listeners:{},files:[],attrs:{},setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k]??null;},focus(){foco=id;},click(){},closest(){return this;},
   addEventListener(k,f){(this.listeners[k]||=[]).push(f);},emit(k,e={}){for(const f of this.listeners[k]||[])f(e);},
   querySelectorAll(s){
    if(s==='[data-fin-campo]'){
     const a=[];for(const m of html.matchAll(/<input\b([^>]*)>|<textarea\b([^>]*)>([\s\S]*?)<\/textarea>/g)){
      const attrs=m[1]||m[2],fid=attrs.match(/id="([^"]+)"/)?.[1],campo=attrs.match(/data-fin-campo="([^"]+)"/)?.[1];if(!fid||!campo)continue;
      const z=element(fid);z.dataset.finCampo=campo;if(!z.lido){z.value=decode(attrs.match(/value="([^"]*)"/)?.[1]||m[3]||'');z.lido=true;}a.push(z);
     }return a;
    }
    if(s==='input,select,textarea,button')return Array.from(els.values()).filter(e=>e.id.startsWith('finCampo-')||['finSalvar','finVoltar','finConferirPedido'].includes(e.id));
    return [];
   },querySelector(s){if(s==='input,textarea')return this.querySelectorAll('[data-fin-campo]')[0]||null;return null;}
  };
  Object.defineProperty(n,'innerHTML',{get:()=>html,set:v=>{html=v;for(const m of html.matchAll(/\bid="([^"]+)"/g)){if(els.has(m[1]))els.get(m[1]).lido=false;}}});els.set(id,n);return n;
 }
 const L={esc,getEstado:()=>({carregado:false}),getPedido:()=>pedido,novoID:()=> 'operacao_1234567890',toast(){},abrirModal(){},fecharModal(){fechou++;},lerBase64:async()=> 'YWJj',
  rpc:async(name,p)=>{calls.push({name,p});return handler ? handler(name,p) : d;},enviarPedido(name,p,ok,bad){calls.push({name,p,ok,bad});}};
 const ctx={document:{getElementById:element},window:{Lunaris:L},console,Date,Intl};vm.createContext(ctx);
 let code=fs.readFileSync(__dirname+'/../appsscript/FinanceiroCliente.html','utf8').replace(/^<script>/,'').replace(/<\/script>\s*$/,'');
 code=code.replace(' window.Financeiro={',' globalThis.ui={estado,mostrarAcao,abrirProcesso,valores,render,renderFicha,filtrarContas,impedido,sair};\n window.Financeiro={');vm.runInContext(code,ctx);
 element('finFiltro').value='ABERTAS';
 return {F:ctx.window.Financeiro,ui:ctx.ui,e:element,calls,setPedido(p){pedido=p;},get fechou(){return fechou;},get foco(){return foco;}};
}
/** Converte os campos recém-renderizados para nós antes de digitar no teste. */
function lerCampos(c){c.e('finCampos').querySelectorAll('[data-fin-campo]');}
test('contas usam saldo em centavos, contexto legível e não geram link javascript',async()=>{
 const c=cliente();await c.F.carregar();assert.match(c.e('finLista').innerHTML,/4\.000,00/);assert.match(c.e('finLista').innerHTML,/Órgão &lt;teste&gt;/);c.F.abrirConta('conta1');
 assert.ok(!c.e('finMovimentos').innerHTML.includes('href="javascript'));assert.match(c.e('finResumoFicha').innerHTML,/estimativa que não quita/);
});
test('novo crédito não copia retenção prevista nem preenche saldo como dinheiro recebido',async()=>{
 const c=cliente();await c.F.carregar();c.F.abrirConta('conta1');c.ui.mostrarAcao('RECEBIMENTO');lerCampos(c);
 assert.equal(c.e('finCampo-ValorRecebido').value,'');assert.equal(c.e('finCampo-RetencaoConfirmada').value,'');assert.equal(c.e('finCampo-DataCredito').value,'2026-10-08');assert.match(c.e('finAjudaAcao').textContent,/não podem ultrapassar/);assert.equal(c.e('finSalvar').textContent,'Registrar crédito');
});
test('submit envia somente intenção, parcela e revisão; pendência bloqueia outro pedido',async()=>{
 const c=cliente();await c.F.carregar();c.F.abrirConta('conta1');c.ui.mostrarAcao('RECEBIMENTO');lerCampos(c);c.e('finCampo-ValorRecebido').value='200';c.e('finCampo-RetencaoConfirmada').value='10';
 c.e('finFormulario').emit('submit',{preventDefault(){}});const p=c.calls.find(x=>x.name==='registrarRecebimento').p;assert.equal(p.contaID,'conta1');assert.equal(p.versao,3);assert.equal(p.revisao,'revisao-original');assert.equal(p.registro.ValorRecebido,'200');assert.ok(!('saldo' in p));assert.equal(c.e('finFechar').disabled,true);
 c.setPedido('incerto');c.e('finFormulario').emit('submit',{preventDefault(){}});assert.equal(c.calls.filter(x=>x.name==='registrarRecebimento').length,1);
});
test('erro e recarga preservam formulário; sucesso fecha sem repetir intenção financeira',async()=>{
 const c=cliente();await c.F.carregar();c.F.abrirConta('conta1');c.ui.mostrarAcao('COBRANCA');lerCampos(c);c.e('finCampo-Texto').value='Contato já digitado';
 await c.F.carregar();assert.equal(c.e('finCampo-Texto').value,'Contato já digitado');c.e('finFormulario').emit('submit',{preventDefault(){}});const r=c.calls.find(x=>x.name==='registrarCobranca');r.bad('Confira a anotação');assert.equal(c.e('finCampo-Texto').value,'Contato já digitado');assert.match(c.e('finErro').innerHTML,/preenchimento continua/);r.ok();assert.equal(c.fechou,1);
});
test('estorno exige motivo e manda apenas original, sem aceitar valores editáveis',async()=>{
 const c=cliente();await c.F.carregar();c.F.abrirConta('conta1');c.ui.mostrarAcao('ESTORNO','cred1');assert.match(c.e('finAjudaAcao').textContent,/registro inteiro/);assert.match(c.e('finAjudaAcao').textContent,/não devolve dinheiro/);lerCampos(c);c.e('finCampo-Motivo').value='Valor incorreto';c.e('finFormulario').emit('submit',{preventDefault(){}});
 const p=c.calls.find(x=>x.name==='estornarRecebimento').p;assert.equal(p.recebimentoID,'cred1');assert.equal(p.motivo,'Valor incorreto');assert.ok(!('registro' in p));assert.ok(!('ValorRecebido' in p));
});
test('ajuste de prazo aceita sem previsão e cobrança é explicitamente interna',async()=>{
 const c=cliente();await c.F.carregar();c.F.abrirConta('conta1');c.ui.mostrarAcao('VENCIMENTO');lerCampos(c);assert.match(c.e('finAjudaAcao').textContent,/deixe vazia/);c.e('finCampo-Vencimento').value='';c.e('finCampo-Motivo').value='Aguardando data';c.e('finFormulario').emit('submit',{preventDefault(){}});
 assert.equal(c.calls.find(x=>x.name==='ajustarVencimentoConta').p.vencimento,'');c.calls.find(x=>x.name==='ajustarVencimentoConta').bad('Simulação');c.ui.mostrarAcao('COBRANCA');assert.match(c.e('finAjudaAcao').textContent,/nenhum e-mail/);
});
test('fechar ou voltar pede descarte explícito de alterações; foco vai para essa ação',async()=>{
 const c=cliente();await c.F.carregar();c.F.abrirConta('conta1');c.ui.mostrarAcao('COBRANCA');c.e('finFormulario').emit('input');c.ui.sair(false);assert.equal(c.fechou,0);assert.match(c.e('finErro').innerHTML,/Descartar e fechar/);assert.equal(c.foco,'finDescartar');c.e('finDescartar').emit('click');assert.equal(c.fechou,1);
});
test('painel distingue períodos e pagamentos desconhecidos; pendência suspende totais/ações',async()=>{
 const d=snapshot(),c=cliente(d);await c.F.carregar();assert.match(c.e('geralIndicadores').innerHTML,/Saldo a receber — atual/);assert.match(c.e('geralIndicadores').innerHTML,/Dinheiro creditado — período/);assert.match(c.e('geralIndicadores').innerHTML,/nominal não foi tratado/);
 d.pendencias=[{operacaoID:'pendente'}];d.consolidados=false;d.painel=null;d.contas[0].provisoria=true;await c.F.carregar();assert.match(c.e('finAviso').innerHTML,/totais estão suspensos/);assert.match(c.e('geralIndicadores').innerHTML,/Totais em conferência/);c.F.abrirConta('conta1');c.ui.mostrarAcao('RECEBIMENTO');assert.equal(c.e('finEdicao').hidden,true);
});
test('filtros diferenciam saldo, vencidas, liquidadas e canceladas',async()=>{
 const d=snapshot();d.contas.push({...d.contas[0],id:'quitada',saldoCentavos:0,situacao:'QUITADA',prazo:'LIQUIDADA'});d.contas.push({...d.contas[0],id:'cancelada',ativa:false,situacao:'CANCELADA',prazo:'CANCELADA'});const c=cliente(d);await c.F.carregar();
 assert.equal(c.ui.filtrarContas().length,1);c.e('finFiltro').value='QUITADA';assert.equal(c.ui.filtrarContas()[0].id,'quitada');c.e('finFiltro').value='VENCIDA';assert.equal(c.ui.filtrarContas().length,0);c.e('finFiltro').value='TODAS';assert.equal(c.ui.filtrarContas().length,3);
});
test('encerrar/reabrir mostra fornecedor separado e manda justificativa/revisão do processo',async()=>{
 const c=cliente();await c.F.carregar();c.ui.abrirProcesso('lic1');assert.match(c.e('finAjudaAcao').textContent,/fornecedor permanecem/);lerCampos(c);c.e('finCampo-Motivo').value='Tudo conferido';c.e('finFormulario').emit('submit',{preventDefault(){}});
 const p=c.calls.find(x=>x.name==='alterarEncerramentoVenda').p;assert.equal(p.encerrar,true);assert.equal(p.revisao,'rev-processo');assert.equal(p.motivo,'Tudo conferido');
});
test('falha de leitura impede gravar no snapshot antigo; resposta antiga de carga é descartada',async()=>{
 let falhar=false;const d=snapshot(),c=cliente(d,async()=>{if(falhar)throw Error('Sem conexão');return d;});await c.F.carregar();falhar=true;await c.F.carregar();c.F.abrirConta('conta1');c.ui.mostrarAcao('RECEBIMENTO');assert.equal(c.e('finEdicao').hidden,true);assert.match(c.e('finAviso').innerHTML,/desatualizados/);
 let resolver;const antigo={...snapshot(),hoje:'2026-10-07'},novo={...snapshot(),hoje:'2026-10-08'};let n=0;const c2=cliente(novo,()=>++n===1 ? new Promise(r=>{resolver=r;}) : novo);
 const a=c2.F.carregar();await c2.F.carregar();resolver(antigo);await a;assert.equal(c2.ui.estado.dados.hoje,'2026-10-08');
});

// Auditoria: a mesma ficha financeira aponta para recebimentos ou encerramento conforme sua ação real.
test('ajuda contextual financeira acompanha parcela e encerramento sem gravar',async()=>{
 const c=cliente();await c.F.carregar();c.ui.abrirProcesso('lic1');assert.equal(c.e('finAjudaFicha').getAttribute('data-gradip-help-open'),'ajuda-encerramento');
 c.F.abrirConta('conta1');assert.equal(c.e('finAjudaFicha').getAttribute('data-gradip-help-open'),'ajuda-recebimentos');assert.equal(c.calls.length,1);
});
