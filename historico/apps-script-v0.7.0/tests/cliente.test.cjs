/** Auditoria: Contrato de UI/IDs/respostas incertas em DOM mínimo; não valida layout visual nem permissões reais. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
/** Auditoria: Carrega o cliente com DOM/RPC simulados e permite controlar respostas/armazenamento. */
function client(handler,options={}){
 const elements=new Map(),storage=new Map(Object.entries(options.saved||{})),requests=[];
 /** Auditoria: Cria elemento mínimo instrumentado para seleções, foco, eventos e atributos. */
 function element(id){if(elements.has(id))return elements.get(id);const classes=new Set();const el={id,value:'',textContent:'',innerHTML:'',hidden:false,disabled:false,attrs:{},style:{},dataset:{},listeners:{},classList:{add:n=>classes.add(n),remove:n=>classes.delete(n),contains:n=>classes.has(n),toggle(n,v){const b=v??!classes.has(n);b?classes.add(n):classes.delete(n);return b;}},
  addEventListener(n,f){this.listeners[n]=f;},setAttribute(n,v){this.attrs[n]=v;},getAttribute(n){return this.attrs[n]||'';},removeAttribute(n){delete this.attrs[n];},focus(){doc.activeElement=this;},querySelector(){return element('fakeFocus');},querySelectorAll(){return [];},scrollIntoView(){},reset(){},contains(){return true;}};elements.set(id,el);return el;}
 const nav=['Licitacoes','Empenhos','Compras','Envios','NotasFiscais','Boletos','Recebimentos'].map(t=>{const b=element('nav'+t);b.dataset.pagina=t;b.attrs['aria-controls']=t==='Boletos'?'painelBoletos':t==='Recebimentos'?'painelFinanceiro':'painelOperacional';if(t==='Boletos')b.attrs['aria-current']='page';return b;});
 const doc={getElementById:element,querySelectorAll(s){return s==='#navEtapas [data-pagina]'?nav:[];},addEventListener(){},body:{classList:element('body').classList,contains(){return true;}},activeElement:null};
 element('aba-apagar').attrs['aria-controls']='painel-apagar';element('aba-pagos').attrs['aria-controls']='painel-pagos';
 /** Auditoria: Simula handlers de google.script.run com resolução/rejeição assíncronas. */
 function runner(ok=()=>{},bad=()=>{}){return new Proxy({},{get(_,name){if(name==='withSuccessHandler')return fn=>runner(fn,bad);if(name==='withFailureHandler')return fn=>runner(ok,fn);return data=>{requests.push({name,data});Promise.resolve().then(()=>handler(name,data)).then(ok,bad);};}});}
 const ctx={document:doc,console,setTimeout(fn,ms){return 1;},clearTimeout(){},window:{crypto:require('node:crypto').webcrypto,addEventListener(){},matchMedia:()=>({matches:!!options.mobile})},crypto:require('node:crypto').webcrypto,Uint8Array,localStorage:{getItem:k=>{if(options.storageError)throw Error('Armazenamento bloqueado');return storage.get(k)||null;},setItem:(k,v)=>{if(options.storageError)throw Error('Armazenamento bloqueado');storage.set(k,v);},removeItem:k=>storage.delete(k)},google:{script:{run:runner()}}};
 let code=fs.readFileSync(__dirname+'/../appsscript/Script.html','utf8').replace(/^<script>/,'').replace(/<\/script>\s*$/,'');
 code=code.replace('  $("btnNovo").disabled = true;\n  carregar();','globalThis.ui={aplicarNavegacao,sincronizarNavegacao,aplicarDados,renderTudo,renderPendencias,soma,cardHtml,linkArquivoHtml,preencherFornecedores,fornecedorEscolhido,fornecedorExistente,salvarPagamento,enviarPedido,guardarPedido,liberarPedido,carregar,grupos,textoBusca,setBoleto(b){boletoAtual=b;},getEstado(){return estado;},getPedido(){return pedidoIncerto;}};');
 vm.createContext(ctx);vm.runInContext(code,ctx);return {ui:ctx.ui,e:element,requests,storage,doc,nav};
}
/** Auditoria: Fornece DTO sintético com estados financeiros distintos e sem dados reais. */
function data(extra={}){return {hoje:'2026-10-08',preparacao:{pronta:true},fornecedores:[{id:'id-a',nome:'Friopeças',ativo:true},{id:'id-b',nome:' FRIOPECAS ',ativo:true}],boletos:[
 {id:'b1',versao:1,revisao:'x',fornecedor:'Friopeças',valor:0.1,vencimento:'2026-10-01',pago:false,arquivo:'https://example.com/b'},
 {id:'b2',versao:1,revisao:'y',fornecedor:'Friopeças',valor:0.2,vencimento:'2026-10-31',pago:false,arquivo:'javascript:alert(1)'},
 {id:'b3',valor:10,vencimento:'2026-11-01',pago:false},{id:'b4',valor:900,vencimento:'2026-09-01',pago:true},
 {id:'b5',valor:500,vencimento:'2026-09-01',pago:false,cancelado:true}],...extra};}
/** Auditoria: Avança a fila de Promises para conferir respostas conhecidas/incertas no teste. */
async function flush(){for(let i=0;i<15;i++)await Promise.resolve();}
test('total mensal exclui futuros, pagos e cancelados; cálculo em centavos',()=>{const c=client(()=>{});c.ui.aplicarDados(data());assert.equal(c.ui.soma(c.ui.grupos().vencidos.concat(c.ui.grupos().esteMes)),.3);assert.equal(c.e('contadorApagar').textContent,3);assert.match(c.e('totalMes').textContent,/0,30/);});
test('cards usam ID e escapam HTML; URLs perigosas não geram links',()=>{const c=client(()=>{});c.ui.aplicarDados(data());const html=c.ui.cardHtml({...data().boletos[0],fornecedor:'<img onerror=alert(1)>'});assert.match(html,/data-id="b1"/);assert.ok(!html.includes('data-linha'));assert.match(html,/&lt;img/);assert.equal(c.ui.linkArquivoHtml(data().boletos[1],true),'');});
test('fornecedor com nome equivalente continua selecionável por ID',()=>{const c=client(()=>{});c.ui.aplicarDados(data());c.ui.preencherFornecedores();assert.match(c.e('selFornecedor').innerHTML,/value="id-a"/);assert.match(c.e('selFornecedor').innerHTML,/value="id-b"/);c.e('selFornecedor').value='id-b';assert.equal(c.ui.fornecedorEscolhido(),' FRIOPECAS ');assert.equal(c.ui.fornecedorExistente('friopecas'),'');});
test('pagamento manda ID, versão, revisão, data e valor efetivos; recarga falha preserva sucesso',async()=>{
 const c=client((name,p)=>{if(name==='marcarComoPago')return {estado:'CONCLUIDA',operacaoID:p.operacaoID,resultado:{mensagem:'Pagamento registrado'}};if(name==='obterDados')throw Error('Leitura falhou');});
 c.ui.aplicarDados(data());c.ui.setBoleto(data().boletos[0]);c.e('dataPagamento').value='2026-10-01';c.e('valorPagamento').value='1,20';c.e('comprovantePagamento').value='';c.ui.salvarPagamento(true);await flush();const r=c.requests.find(r=>r.name==='marcarComoPago');assert.equal(r.data.boletoID,'b1');assert.equal(r.data.versao,1);assert.equal(r.data.dataPagamento,'2026-10-01');assert.equal(r.data.valorPagoCentavos,120);assert.ok(!('linha' in r.data));assert.match(c.e('avisoGeral').innerHTML,/A operação foi concluída/);assert.equal(c.ui.getPedido(),null);
});
test('resposta perdida é consultada pelo mesmo ID, sem outro cadastro',async()=>{
 let opid;const c=client((name,p)=>{if(name==='cadastrarBoleto'){opid=p.operacaoID;throw Error('Resposta perdida');}if(name==='consultarOperacao'){assert.equal(p,opid);return {estado:'CONCLUIDA',operacaoID:p,resultado:{mensagem:'Boleto cadastrado'}};}return data();});c.ui.aplicarDados(data());let done=0;c.ui.enviarPedido('cadastrarBoleto',{operacaoID:'pedido-a',fornecedor:'X'},()=>done++,()=>assert.fail('falha indevida'));await flush();assert.equal(done,1);assert.equal(c.requests.filter(x=>x.name==='cadastrarBoleto').length,1);assert.equal(c.ui.getPedido(),null);
});
test('pendência conhecida ou resultado desconhecido impede nova intenção e preserva o ID',async()=>{
 for(const mode of ['pending','unknown']){const c=client((name,p)=>{if(mode==='unknown')throw Error('Sem conexão');return {estado:'PENDENTE_REVISAO',operacaoID:p.operacaoID,erro:'Arquivo não chegou'};});c.ui.aplicarDados(data());c.ui.enviarPedido('cadastrarBoleto',{operacaoID:'pedido-pendente'},()=>assert.fail('sucesso falso'),()=>{});await flush();assert.equal(c.ui.getPedido(),'pedido-pendente');assert.equal(c.storage.get('lunaris-pedido-v1'),'pedido-pendente');assert.equal(c.e('btnNovo').disabled,true);assert.match(c.e('pendencias').innerHTML,/pedido-pendente/);}
});
test('pedido inexistente confirmado libera correção do formulário sem sucesso falso',async()=>{const c=client((n,p)=>{if(n==='cadastrarBoleto')throw Error('Dados inválidos');return {estado:'INEXISTENTE',operacaoID:p};});c.ui.aplicarDados(data());let error='';c.ui.enviarPedido('cadastrarBoleto',{operacaoID:'pedido-recusado'},()=>assert.fail('sucesso falso'),m=>error=m);await flush();assert.equal(c.ui.getPedido(),null);assert.match(error,/ainda não está registrado/);});
test('preparação incompleta bloqueia o formulário',()=>{const c=client(()=>{});c.ui.aplicarDados({preparacao:{pronta:false,estado:'PRECISA_REVISAO',conflitos:['Cabeçalho ocupado']}});assert.equal(c.e('btnNovo').disabled,true);assert.match(c.e('painel-apagar').innerHTML,/Cabeçalho ocupado/);});

test('preferência de navegação é restaurada; celular não muda a escolha por abas',()=>{
 for(const mobile of [false,true]){const c=client(()=>{}, {mobile,saved:{'lunaris-navegacao-v1':'abas'}});assert.equal(c.e('body').classList.contains('navegacaoAbas'),true);assert.equal(c.e('btnMenu').hidden,true);assert.equal(c.e('btnNavegacao').textContent,'Usar menu lateral');assert.equal(c.e('navBoletos').attrs['aria-selected'],'true');}
 const c=client(()=>{}, {saved:{'lunaris-navegacao-v1':'invalido'}});assert.equal(c.e('body').classList.contains('navegacaoAbas'),false);assert.equal(c.e('btnNavegacao').textContent,'Usar abas');
});
test('troca de visual preserva formulário, arquivo, busca, etapa e pedido; não acessa servidor',()=>{
 const c=client(()=>{});c.e('novoFornecedor').value='Fornecedor em digitação';c.e('inpArquivo').file={name:'boleto.pdf'};c.e('buscaPagos').value='Outubro';c.e('modalCadastro').hidden=false;c.e('painelBoletos').innerHTML='conteúdo preservado';c.ui.guardarPedido('pedido-incerto');
 for(let i=0;i<2;i++)c.e('btnNavegacao').listeners.click();
 assert.equal(c.e('novoFornecedor').value,'Fornecedor em digitação');assert.equal(c.e('inpArquivo').file.name,'boleto.pdf');assert.equal(c.e('buscaPagos').value,'Outubro');assert.equal(c.e('modalCadastro').hidden,false);assert.equal(c.e('painelBoletos').innerHTML,'conteúdo preservado');assert.equal(c.e('navBoletos').attrs['aria-current'],'page');assert.equal(c.ui.getPedido(),'pedido-incerto');assert.equal(c.requests.length,0);assert.equal(c.storage.get('lunaris-navegacao-v1'),'sidebar');
});
test('abas permitem foco por setas/Home/End; a mudança de foco não abre outra etapa',()=>{
 const c=client(()=>{}, {saved:{'lunaris-navegacao-v1':'abas'}});let prevented=0;
 c.e('navEtapas').listeners.keydown({target:c.e('navBoletos'),key:'ArrowRight',preventDefault(){prevented++;}});assert.equal(c.doc.activeElement.id,'navRecebimentos');
 c.e('navEtapas').listeners.keydown({target:c.e('navLicitacoes'),key:'End',preventDefault(){prevented++;}});assert.equal(c.doc.activeElement.id,'navRecebimentos');assert.equal(c.e('navBoletos').attrs['aria-current'],'page');assert.equal(c.requests.length,0);assert.equal(prevented,2);
 c.e('navBoletos').removeAttribute('aria-current');c.e('navRecebimentos').setAttribute('aria-current','page');c.ui.sincronizarNavegacao();assert.equal(c.e('painelFinanceiro').attrs['aria-labelledby'],'navRecebimentos');assert.equal(c.e('navRecebimentos').attrs['aria-selected'],'true');
});
test('armazenamento local bloqueado mantém a troca nesta visita e informa a limitação',()=>{
 const c=client(()=>{}, {storageError:true});c.e('btnNavegacao').listeners.click();assert.equal(c.e('body').classList.contains('navegacaoAbas'),true);assert.match(c.e('estadoNavegacao').textContent,/só nesta visita/);assert.equal(c.requests.length,0);
});
test('cadastros fora das abas mantêm entrada de teclado no processo e rótulo do painel',()=>{
 const c=client(()=>{}, {saved:{'lunaris-navegacao-v1':'abas'}});c.nav.forEach(b=>b.removeAttribute('aria-current'));c.ui.sincronizarNavegacao();assert.equal(c.e('navLicitacoes').tabIndex,0);assert.equal(c.e('painelOperacional').attrs['aria-labelledby'],'tituloOperacional');assert.ok(!c.e('painelOperacional').attrs.role);
});
