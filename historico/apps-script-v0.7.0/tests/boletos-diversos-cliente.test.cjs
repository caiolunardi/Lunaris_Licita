/** Auditoria: HTML/cliente reais em parser DOM; foco e temporizadores são adaptados, sem motor visual. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const {parseHTML}=require('linkedom'),app=__dirname+'/../appsscript/';
/** Dados sintéticos distinguem nominal, tipo, categoria, pago e cancelado. */
function dados(){
 return {hoje:'2026-10-13',preparacao:{pronta:true},fornecedores:[{id:'f1',nome:'Fornecedor sintético',ativo:true}],categoriasDespesa:[{valor:'ENERGIA',rotulo:'Energia'},{valor:'INTERNET',rotulo:'Internet'},{valor:'ALUGUEL',rotulo:'Aluguel'}],boletos:[
  {id:'s1',fornecedor:'Fornecedor sintético',favorecido:'Fornecedor sintético',tipoBoleto:'FORNECEDOR',valor:100,vencimento:'2026-10-05',pago:false,arquivo:'https://example.com/b'},
  {id:'s2',fornecedor:'Fornecedor futuro',tipoBoleto:'FORNECEDOR',valor:200,vencimento:'2026-11-05',pago:false},
  {id:'e1',fornecedor:'',beneficiario:'Enel',favorecido:'Enel',tipoBoleto:'DIVERSO',categoriaDespesa:'ENERGIA',categoriaRotulo:'Energia',descricaoBoleto:'Loja — outubro',valor:300,vencimento:'2026-10-20',pago:false},
  {id:'a1',fornecedor:'',beneficiario:'Proprietário sintético',tipoBoleto:'DIVERSO',categoriaDespesa:'ALUGUEL',categoriaRotulo:'Aluguel',descricaoBoleto:'Sala comercial',valor:2000,vencimento:'2026-10-10',pago:true,pagoEm:'2026-10-09'},
  {id:'c1',beneficiario:'Enel',tipoBoleto:'DIVERSO',categoriaDespesa:'ENERGIA',categoriaRotulo:'Energia',valor:800,vencimento:'2026-10-20',pago:false,cancelado:true}
 ]};
}
/** Monta a interface real e instrumenta o estado privado, preservando os handlers de produção. */
function cliente(data=dados()){
 let html=fs.readFileSync(app+'Index.html','utf8').replace(/<\?!= include_\('([^']+)'\) \?>/g,(_,n)=>fs.readFileSync(app+n+'.html','utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
 const {document,window:dom}=parseHTML(html),window={crypto:crypto.webcrypto,addEventListener(){},matchMedia:()=>({matches:false})},calls=[];
 let active=document.body;Object.defineProperty(document,'activeElement',{configurable:true,get:()=>active});
 dom.HTMLElement.prototype.focus=function(){active=this;};dom.HTMLElement.prototype.scrollIntoView=function(){};
 Object.defineProperty(dom.HTMLSelectElement.prototype,'value',{configurable:true,get(){const options=Array.from(this.querySelectorAll('option')),selected=options.find(o=>o.hasAttribute('selected'))||options[0];return selected?selected.getAttribute('value')||'':'';},set(v){this.querySelectorAll('option').forEach(o=>o.toggleAttribute('selected',o.getAttribute('value')===String(v)));}});
 const defaults=new Map(Array.from(document.querySelectorAll('input,select,textarea')).map(n=>[n,n.value]));
 dom.HTMLElement.prototype.reset=function(){this.querySelectorAll('input,select,textarea').forEach(n=>{n.value=defaults.get(n)||'';});};
 const ctx={window,document,console,Uint8Array,crypto:crypto.webcrypto,setTimeout(fn){fn();return 1;},clearTimeout(){},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},google:{script:{get run(){calls.push('RPC');throw Error('Filtro local não deve usar RPC');}}}};
 let code=fs.readFileSync(app+'Script.html','utf8').replace(/^<script>/,'').replace(/<\/script>\s*$/,'');
 code=code.replace('  $("btnNovo").disabled = true;\n  carregar();','globalThis.ui={aplicarDados,renderTudo,grupos,boletosFiltrados,cardHtml,textoBusca,cad,alterarTipoCadastroBoleto,pedidoCadastroBoleto,boletoDuplicado,validarCadastro,limparCadastro,cadastroPreenchido,preencherFornecedores,abrirDetalhe,montarDetalhe,pedirSairObservacoes,escolherComprovanteBoleto,mostrarComprovanteEscolhido};');
 vm.createContext(ctx);vm.runInContext(code,ctx);ctx.ui.aplicarDados(data);
 /** Dispara a interação real de input/change usada pela tela. */
 function evento(id,type,extra={}){const e=new dom.Event(type,{bubbles:true,cancelable:true});Object.assign(e,extra);document.getElementById(id).dispatchEvent(e);return e;}
 return {$:id=>document.getElementById(id),ui:ctx.ui,calls,evento,window,document};
}
/** Configura um rascunho com anexo local, sem chamar serviços Google. */
function preencherOutraConta(c){c.$('selTipoBoleto').value='DIVERSO';c.evento('selTipoBoleto','change');c.$('inpBeneficiario').value='Enel';c.$('selCategoriaDespesa').value='ENERGIA';c.$('inpDescricaoBoleto').value='Energia de outubro';c.$('inpVencimento').value='2026-10-20';c.ui.cad.centavos=30000;c.ui.cad.arquivo={file:{name:'conta.pdf',size:4},tipo:'application/pdf'};}

test('tela padrão reúne os tipos e soma apenas abertos do mês/vencidos',()=>{
 const c=cliente();assert.equal(c.$('contadorApagar').textContent,'3');assert.match(c.$('painel-apagar').innerHTML,/Fornecedor sintético/);assert.match(c.$('painel-apagar').innerHTML,/Enel/);assert.match(c.$('totalMes').textContent,/400,00/);
 assert.match(c.$('listaPagos').innerHTML,/Proprietário sintético/);assert.deepEqual(c.calls,[]);
});
test('tipo e categoria filtram listas/total e Mostrar todos restaura o conjunto',()=>{
 const c=cliente();c.$('filtroBoletosTipo').value='DIVERSO';c.evento('filtroBoletosTipo','change');assert.match(c.$('totalMes').textContent,/300,00/);assert.equal(c.$('contadorApagar').textContent,'1');assert.match(c.$('rotuloTotalMes').textContent,/filtro aplicado/);
 c.$('filtroBoletosCategoria').value='ENERGIA';c.evento('filtroBoletosCategoria','change');assert.equal(c.$('contadorPagos').textContent,'0');
 c.evento('limparFiltrosBoletos','click');assert.equal(c.$('filtroBoletosTipo').value,'');assert.match(c.$('totalMes').textContent,/400,00/);assert.deepEqual(c.calls,[]);
});
test('selecionar fornecedores limpa/desabilita categoria das outras contas',()=>{
 const c=cliente();c.$('filtroBoletosCategoria').value='ENERGIA';c.$('filtroBoletosTipo').value='FORNECEDOR';c.evento('filtroBoletosTipo','change');
 assert.equal(c.$('filtroBoletosCategoria').value,'');assert.equal(c.$('filtroBoletosCategoria').disabled,true);assert.match(c.$('totalMes').textContent,/100,00/);assert.ok(!c.$('painel-apagar').innerHTML.includes('Enel'));
});
test('busca compartilhada por descrição/categoria/acento atualiza A pagar e Pagos',()=>{
 const c=cliente();c.$('buscaPagos').value='ENERGÍA';c.evento('buscaPagos','input');assert.equal(c.$('contadorApagar').textContent,'1');assert.match(c.$('totalMes').textContent,/300,00/);assert.equal(c.$('contadorPagos').textContent,'0');
 c.$('buscaPagos').value='sala comercial';c.evento('buscaPagos','input');assert.equal(c.$('contadorApagar').textContent,'0');assert.equal(c.$('contadorPagos').textContent,'1');assert.match(c.$('listaPagos').innerHTML,/Proprietário/);
});
test('filtro vazio não afirma que todas as contas foram pagas',()=>{
 const c=cliente();c.$('buscaPagos').value='palavra inexistente';c.evento('buscaPagos','input');assert.match(c.$('painel-apagar').innerHTML,/neste filtro/);assert.ok(!c.$('painel-apagar').innerHTML.includes('🎉'));assert.match(c.$('rotuloTotalMes').textContent,/filtro aplicado/);
});
test('alternar tipo preserva campos e anexo, enquanto o payload exclui vínculos ocultos',()=>{
 const c=cliente();c.ui.preencherFornecedores();c.$('selFornecedor').value='f1';c.$('selCompraBoleto').innerHTML='<option value="c1">Compra</option>';c.$('selCompraBoleto').value='c1';preencherOutraConta(c);
 assert.equal(c.$('campoFornecedor').hidden,true);assert.equal(c.$('campoCompraBoleto').hidden,true);assert.equal(c.$('camposOutraConta').hidden,false);
 let p=c.ui.pedidoCadastroBoleto('YWJj',c.ui.cad.arquivo,'2026-10-20');assert.equal(p.tipoBoleto,'DIVERSO');assert.equal(p.beneficiario,'Enel');assert.equal(p.categoriaDespesa,'ENERGIA');assert.equal(p.fornecedor,'');assert.equal(p.fornecedorID,'');assert.equal(p.compraID,'');
 c.$('selTipoBoleto').value='FORNECEDOR';c.evento('selTipoBoleto','change');assert.equal(c.$('inpBeneficiario').value,'Enel');assert.equal(c.ui.cad.arquivo.file.name,'conta.pdf');
 p=c.ui.pedidoCadastroBoleto('YWJj',c.ui.cad.arquivo,'2026-10-20');assert.equal(p.fornecedorID,'f1');assert.equal(p.beneficiario,'');assert.equal(p.categoriaDespesa,'');assert.equal(p.compraID,'c1');
});
test('validação exige beneficiário/categoria de outra conta sem exigir fornecedor',()=>{
 const c=cliente();preencherOutraConta(c);assert.equal(c.ui.validarCadastro(),true);c.$('inpBeneficiario').value='';c.$('selCategoriaDespesa').value='';assert.equal(c.ui.validarCadastro(),false);
 assert.equal(c.$('campoBeneficiario').classList.contains('comErro'),true);assert.equal(c.$('campoCategoriaDespesa').classList.contains('comErro'),true);assert.equal(c.$('campoFornecedor').classList.contains('comErro'),false);
});
test('possível duplicado respeita tipo/categoria e ignora cancelados',()=>{
 const d=dados();d.boletos=d.boletos.filter(b=>b.id!=='e1');d.boletos.push({id:'s3',tipoBoleto:'FORNECEDOR',fornecedor:'Enel',valor:300,vencimento:'2026-10-20'});
 const c=cliente(d);preencherOutraConta(c);assert.equal(c.ui.boletoDuplicado('Enel',30000,'2026-10-20'),false);
 c.ui.aplicarDados({...d,boletos:[...d.boletos,{id:'e2',tipoBoleto:'DIVERSO',beneficiario:'Enel',categoriaDespesa:'ENERGIA',valor:300,vencimento:'2026-10-20'}]});assert.equal(c.ui.boletoDuplicado('Enel',30000,'2026-10-20'),true);
});
test('cartão escapa beneficiário/descrição e mostra classificação compreensível',()=>{
 const c=cliente(),html=c.ui.cardHtml({id:'x',tipoBoleto:'DIVERSO',beneficiario:'<img onerror=alert(1)>',categoriaRotulo:'Energia',descricaoBoleto:'<script>bad</script>',valor:100,vencimento:'2026-10-20'});
 assert.match(html,/Outra conta · Energia/);assert.match(html,/&lt;img/);assert.match(html,/&lt;script/);assert.ok(!html.includes('<script>'));assert.match(html,/data-id="x"/);
});
test('recarga mantém categoria/beneficiário/descrição e limpar cadastro faz descarte explícito',()=>{
 const c=cliente();preencherOutraConta(c);c.ui.aplicarDados(dados());assert.equal(c.$('selCategoriaDespesa').value,'ENERGIA');assert.equal(c.$('inpBeneficiario').value,'Enel');assert.equal(c.ui.cad.arquivo.file.name,'conta.pdf');assert.equal(c.ui.cadastroPreenchido(),true);
 c.ui.limparCadastro();assert.equal(c.$('selTipoBoleto').value,'FORNECEDOR');assert.equal(c.$('inpBeneficiario').value,'');assert.equal(c.$('inpDescricaoBoleto').value,'');assert.equal(c.ui.cad.arquivo,null);
});

test('observações entram no cadastro dos dois tipos, preservam quebras/zeros e tornam rascunho sujo',()=>{
 const c=cliente();preencherOutraConta(c);const texto='\\n001900000000\\n  lembrete  ';c.$('inpObservacoesBoleto').value=texto;
 assert.equal(c.ui.pedidoCadastroBoleto('YWJj',c.ui.cad.arquivo,'2026-10-20').observacoes,texto);
 c.$('selTipoBoleto').value='FORNECEDOR';c.evento('selTipoBoleto','change');assert.equal(c.$('inpObservacoesBoleto').value,texto);
 c.ui.limparCadastro();c.$('inpObservacoesBoleto').value='Anotação';assert.equal(c.ui.cadastroPreenchido(),true);c.ui.limparCadastro();assert.equal(c.$('inpObservacoesBoleto').value,'');
});
test('busca acha notas dos boletos abertos e pagos sem alterar o total nominal',()=>{
 const d=dados();d.boletos[0].observacoes='Código 001900000000';d.boletos[3].observacoes='Código 001900000000';
 const c=cliente(d);c.$('buscaPagos').value='001900000000';c.evento('buscaPagos','input');assert.equal(c.$('contadorApagar').textContent,'1');assert.equal(c.$('contadorPagos').textContent,'1');assert.match(c.$('totalMes').textContent,/100,00/);assert.deepEqual(c.calls,[]);
});
test('detalhes escapam notas e editor conserva texto exato; descarte exige confirmação',()=>{
 const c=cliente(),b={id:'x',fornecedor:'Fornecedor',valor:10,vencimento:'2026-10-20',observacoes:'\\n0019\\n<script>bad</script>'};
 c.ui.abrirDetalhe(b);assert.ok(!c.$('corpoDetalhe').querySelector('script'));assert.equal(c.$('corpoDetalhe').querySelector('.observacoesBoletoTexto').textContent,b.observacoes);
 c.$('rodapeDetalhe').querySelector('[data-acao="editarObservacoes"]').click();assert.equal(c.$('editObservacoesBoleto').value,b.observacoes);
 assert.equal(c.$('rodapeDetalhe').querySelector('[data-acao="salvarObservacoes"]').disabled,true);
 c.$('editObservacoesBoleto').value='Alterada';c.evento('editObservacoesBoleto','input');assert.equal(c.$('rodapeDetalhe').querySelector('[data-acao="salvarObservacoes"]').disabled,false);
 c.evento('fecharDetalhe','click');assert.equal(c.$('modalDetalhe').hidden,false);assert.match(c.$('corpoDetalhe').textContent,/Descartar/);assert.equal(c.$('editObservacoesBoleto').value,'Alterada');
 c.$('rodapeDetalhe').querySelector('[data-acao="continuarObservacoes"]').click();assert.equal(c.$('editObservacoesBoleto').value,'Alterada');
 c.$('rodapeDetalhe').querySelector('[data-acao="cancelarObservacoes"]').click();c.$('rodapeDetalhe').querySelector('[data-acao="descartarObservacoes"]').click();
 assert.equal(c.$('modalDetalhe').hidden,false);assert.equal(c.$('corpoDetalhe').querySelector('.observacoesBoletoTexto').textContent,b.observacoes);assert.deepEqual(c.calls,[]);
});

test('comprovante aparece em boletos abertos/pagos dos dois tipos e link é separado do boleto',()=>{
 for(const tipo of ['FORNECEDOR','DIVERSO'])for(const pago of [false,true]){
  const c=cliente();c.ui.abrirDetalhe({id:'x',fornecedor:'Fornecedor',beneficiario:'Enel',tipoBoleto:tipo,valor:10,pago,vencimento:'2026-10-20',arquivo:'https://example.com/boleto',comprovante:'https://example.com/comprovante'});
  assert.match(c.$('corpoDetalhe').innerHTML,/Abrir comprovante/);assert.match(c.$('corpoDetalhe').innerHTML,/Substituir comprovante/);
  assert.equal(c.$('corpoDetalhe').querySelector('a[href="https://example.com/comprovante"]').getAttribute('href'),'https://example.com/comprovante');assert.deepEqual(c.calls,[]);
 }
});
test('seleção de comprovante valida tipo/tamanho/vazio antes de RPC e aceita fallback de extensão',()=>{
 const c=cliente();c.ui.abrirDetalhe({id:'x',fornecedor:'Fornecedor',valor:10,pago:false,vencimento:'2026-10-20'});c.$('corpoDetalhe').querySelector('[data-acao-comprovante="abrir"]').click();
 for(const f of [{name:'a.xml',type:'application/xml',size:12},{name:'a.pdf',type:'application/pdf',size:0},{name:'a.pdf',type:'application/pdf',size:10*1024*1024+1}]){
  c.ui.escolherComprovanteBoleto(f);assert.ok(c.$('erroComprovanteBoleto').textContent);assert.equal(c.$('rodapeDetalhe').querySelector('[data-acao="salvarComprovante"]').disabled,true);
 }
 c.ui.escolherComprovanteBoleto({name:'meu comprovante.pdf',type:'',size:12});assert.equal(c.$('erroComprovanteBoleto').textContent,'');assert.match(c.$('nomeComprovanteEscolhido').textContent,/meu comprovante/);assert.equal(c.$('rodapeDetalhe').querySelector('[data-acao="salvarComprovante"]').disabled,false);assert.deepEqual(c.calls,[]);
});
test('selecionar/remover comprovante mantém data/valor e oculta link alternativo sem apagar rascunho',()=>{
 const c=cliente();c.ui.abrirDetalhe({id:'x',fornecedor:'Fornecedor',valor:10,pago:false,vencimento:'2026-10-20'});c.$('rodapeDetalhe').querySelector('[data-acao="pedirPagar"]').click();
 c.$('dataPagamento').value='2026-10-01';c.$('valorPagamento').value='9,50';c.$('comprovantePagamento').value='https://example.com/alternativo';
 c.ui.escolherComprovanteBoleto({name:'prova.png',type:'image/png',size:20});assert.equal(c.$('campoLinkComprovante').hidden,true);assert.equal(c.$('dataPagamento').value,'2026-10-01');assert.equal(c.$('valorPagamento').value,'9,50');
 c.$('corpoDetalhe').querySelector('[data-acao-comprovante="remover"]').click();assert.equal(c.$('campoLinkComprovante').hidden,false);assert.equal(c.$('comprovantePagamento').value,'https://example.com/alternativo');assert.deepEqual(c.calls,[]);
});
test('X/Cancelar pede descarte do arquivo; continuar preserva nome e dados do pagamento',()=>{
 const c=cliente();c.ui.abrirDetalhe({id:'x',fornecedor:'Fornecedor',valor:10,pago:false,vencimento:'2026-10-20'});c.$('rodapeDetalhe').querySelector('[data-acao="pedirPagar"]').click();
 c.$('dataPagamento').value='2026-10-01';c.$('valorPagamento').value='9,50';c.ui.escolherComprovanteBoleto({name:'prova.pdf',type:'application/pdf',size:20});
 c.evento('fecharDetalhe','click');assert.equal(c.$('modalDetalhe').hidden,false);assert.match(c.$('corpoDetalhe').textContent,/Descartar o arquivo/);
 c.$('rodapeDetalhe').querySelector('[data-acao="continuarComprovante"]').click();assert.equal(c.$('dataPagamento').value,'2026-10-01');assert.equal(c.$('valorPagamento').value,'9,50');assert.match(c.$('nomeComprovanteEscolhido').textContent,/prova.pdf/);
 c.$('rodapeDetalhe').querySelector('[data-acao="voltar"]').click();c.$('rodapeDetalhe').querySelector('[data-acao="descartarComprovante"]').click();assert.equal(c.$('modalDetalhe').hidden,false);assert.ok(!c.$('arquivoComprovanteBoleto'));assert.deepEqual(c.calls,[]);
});

test('arrastar comprovante destaca a área e soltar valida/guarda o arquivo sem RPC',()=>{
 const c=cliente();c.ui.abrirDetalhe({id:'x',fornecedor:'Fornecedor',valor:10,pago:false,vencimento:'2026-10-20'});c.$('corpoDetalhe').querySelector('[data-acao-comprovante="abrir"]').click();
 const area=c.$('escolherComprovanteBoleto'),f={name:'arrastado.pdf',type:'application/pdf',size:18};
 assert.equal(c.evento('rotuloEscolhaComprovante','dragenter',{dataTransfer:{files:[f]}}).defaultPrevented,true);assert.equal(area.classList.contains('arrastando'),true);
 c.evento('rotuloEscolhaComprovante','dragleave',{relatedTarget:area.querySelector('.secundario')});assert.equal(area.classList.contains('arrastando'),true);
 c.evento('rotuloEscolhaComprovante','drop',{dataTransfer:{files:[f]}});assert.equal(area.classList.contains('arrastando'),false);assert.match(c.$('nomeComprovanteEscolhido').textContent,/arrastado.pdf/);assert.equal(c.$('rodapeDetalhe').querySelector('[data-acao="salvarComprovante"]').disabled,false);assert.deepEqual(c.calls,[]);
});
test('drop de tipo/tamanho/vazio/múltiplos arquivos é recusado; fora da área não seleciona comprovante',()=>{
 const c=cliente();c.ui.abrirDetalhe({id:'x',fornecedor:'Fornecedor',valor:10,pago:false,vencimento:'2026-10-20'});c.$('corpoDetalhe').querySelector('[data-acao-comprovante="abrir"]').click();
 const f={name:'valido.pdf',type:'application/pdf',size:12};
 for(const files of [[{...f,type:'application/xml',name:'a.xml'}],[{...f,size:0}],[{...f,size:10*1024*1024+1}],[f,f]]){
  c.evento('escolherComprovanteBoleto','drop',{dataTransfer:{files}});assert.ok(c.$('erroComprovanteBoleto').textContent);assert.equal(c.$('rodapeDetalhe').querySelector('[data-acao="salvarComprovante"]').disabled,true);
 }
 c.evento('escolherComprovanteBoleto','drop',{dataTransfer:{files:[]}});assert.match(c.$('nomeComprovanteEscolhido').textContent,/Nenhum/);
 c.evento('corpoDetalhe','drop',{dataTransfer:{files:[f]}});assert.match(c.$('nomeComprovanteEscolhido').textContent,/Nenhum/);assert.deepEqual(c.calls,[]);
});
test('drop na confirmação de pagamento preserva data/valor e continua funcionando após remontagem',()=>{
 const c=cliente();c.ui.abrirDetalhe({id:'x',fornecedor:'Fornecedor',valor:10,pago:false,vencimento:'2026-10-20'});c.$('rodapeDetalhe').querySelector('[data-acao="pedirPagar"]').click();
 c.$('dataPagamento').value='2026-10-01';c.$('valorPagamento').value='9,50';
 c.evento('escolherComprovanteBoleto','drop',{dataTransfer:{files:[{name:'primeiro.png',type:'image/png',size:12}]}});assert.equal(c.$('dataPagamento').value,'2026-10-01');assert.equal(c.$('valorPagamento').value,'9,50');assert.equal(c.$('campoLinkComprovante').hidden,true);
 c.evento('fecharDetalhe','click');c.$('rodapeDetalhe').querySelector('[data-acao="continuarComprovante"]').click();
 c.evento('escolherComprovanteBoleto','drop',{dataTransfer:{files:[{name:'segundo.pdf',type:'application/pdf',size:18}]}});assert.match(c.$('nomeComprovanteEscolhido').textContent,/segundo.pdf/);assert.equal(c.$('dataPagamento').value,'2026-10-01');assert.deepEqual(c.calls,[]);
});
