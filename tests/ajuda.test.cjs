/** Auditoria: Central em DOM LinkeDOM com HTML real; foco/layout são simulados, sem motor visual. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
const app=__dirname+'/../appsscript/';
/** Monta os includes locais completos; o HTML de produção, não um conteúdo duplicado, alimenta os testes. */
function markup(){
 return fs.readFileSync(app+'Index.html','utf8').replace(/<\?!= include_\('([^']+)'\) \?>/g,(_,name)=>fs.readFileSync(app+name+'.html','utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
}
/** Fornece DOM real de parser; adaptadores explicitamente simulam foco/visibilidade, sem alegar layout. */
function client(withApp=false){
 const {document,window:domWindow}=parseHTML(markup());const window={addEventListener(){}};let active=document.body;const calls=[],storageCalls=[];
 Object.defineProperty(document,'activeElement',{get:()=>active,configurable:true});
 domWindow.HTMLElement.prototype.focus=function(){active=this;};
 domWindow.HTMLElement.prototype.getClientRects=function(){return [{simulated:true}];};
 Object.defineProperty(domWindow.HTMLElement.prototype,'tabIndex',{configurable:true,get(){
  return this.hasAttribute('tabindex')?Number(this.getAttribute('tabindex')):['BUTTON','INPUT','SELECT','TEXTAREA'].includes(this.tagName)||this.tagName==='A'&&this.hasAttribute('href')?0:-1;
 },set(v){this.setAttribute('tabindex',String(v));}});
 const ctx={window,document,console,crypto:require('node:crypto').webcrypto,Uint8Array,setTimeout:()=>1,clearTimeout(){},
  localStorage:{getItem:k=>{storageCalls.push(k);return null;},setItem:k=>storageCalls.push(k),removeItem:k=>storageCalls.push(k)},
  google:{script:{get run(){calls.push('RPC');throw Error('Ajuda não deve acessar RPC');}}}};
 window.matchMedia=()=>({matches:false});vm.createContext(ctx);
 const code=fs.readFileSync(app+'LunarisAjudaUI.html','utf8').replace(/^<script>/,'').replace(/<\/script>\s*$/,'');vm.runInContext(code,ctx);
 if(withApp){let source=fs.readFileSync(app+'Script.html','utf8').replace(/^<script>/,'').replace(/<\/script>\s*$/,'');
  source=source.replace('  $("btnNovo").disabled = true;\n  carregar();','  $("btnNovo").disabled = true;');vm.runInContext(source,ctx);
 }
 /** Despacha evento DOM com teclado/click sem inventar handlers da implementação. */
 function event(el,type,options={}){const e=new domWindow.Event(type,{bubbles:true,cancelable:true});Object.assign(e,options);el.dispatchEvent(e);return e;}
 return {document,window,help:window.LunarisAjuda,calls,storageCalls,event,$:id=>document.getElementById(id),click:el=>event(el,'click'),search(value){document.getElementById('ajudaBusca').value=value;event(document.getElementById('ajudaBusca'),'input');}};
}
/** Lê as unidades visíveis filtradas, considerando também a seção ancestral. */
function visibleItems(c){return Array.from(c.document.querySelectorAll('[data-gradip-help-search-item]')).filter(n=>!n.hidden&&!n.closest('[data-gradip-help-section]').hidden);}

test('conteúdo real cobre sete etapas, problemas e FAQ; todos os destinos e painéis existem',()=>{
 const c=client();assert.equal(c.document.querySelectorAll('[data-gradip-help-section]').length,14);
 c.document.querySelectorAll('[data-gradip-help-target],[data-gradip-help-open]').forEach(n=>{const id=n.getAttribute('data-gradip-help-target')||n.getAttribute('data-gradip-help-open');if(id)assert.ok(c.$(id),id);});
 c.document.querySelectorAll('[data-gradip-help-faq-toggle]').forEach(n=>{assert.equal(n.tagName,'BUTTON');assert.ok(c.$(n.getAttribute('aria-controls')));assert.equal(n.getAttribute('aria-expanded'),'false');});
 assert.equal(c.document.querySelectorAll('#btnAjuda').length,1);
});
test('abertura global e fechamento restauram foco e valor exato do overflow',()=>{
 const c=client(),b=c.$('btnAjuda');c.document.body.style.overflow='clip';b.focus();c.click(b);
 assert.equal(c.help.isOpen(),true);assert.ok(c.document.activeElement===c.$('ajudaBusca'));assert.equal(c.document.body.style.overflow,'hidden');
 c.click(c.$('fecharAjuda'));assert.equal(c.help.isOpen(),false);assert.equal(c.document.body.style.overflow,'clip');assert.ok(c.document.activeElement===b);
});
test('gatilho contextual abre diretamente o guia e focaliza seu título',()=>{
 const c=client(),b=c.document.querySelector('[data-gradip-help-open="ajuda-recebimentos"]');c.$('painelFinanceiro').hidden=false;b.focus();c.click(b);
 assert.equal(c.$('ajuda-recebimentos').hidden,false);assert.equal(c.$('ajuda-inicio').hidden,true);assert.ok(c.document.activeElement===c.$('ajuda-recebimentos').querySelector('h3'));
 c.help.close();assert.ok(c.document.activeElement===b);
});
test('todas as áreas têm mapa de guia único, inclusive cadastros e Visão geral',()=>{
 const c=client();for(const page of ['Licitacoes','Empenhos','Compras','Envios','NotasFiscais','Boletos','Recebimentos','VisaoGeral','Orgaos','Fornecedores']){
  const id=c.help.sectionFor(page);assert.ok(c.$(id),page);assert.notEqual(id,'ajuda-inicio');
 }assert.equal(c.help.sectionFor('Desconhecida'),'ajuda-inicio');
});
test('navegação remove filtro que escondia o assunto solicitado',()=>{
 const c=client();c.help.open();c.search('xyznenhumresultado');c.click(c.document.querySelector('.lunarisAjudaNav [data-gradip-help-target="ajuda-envios"]'));
 assert.equal(c.$('ajudaBusca').value,'');assert.equal(c.$('ajuda-envios').hidden,false);assert.equal(c.$('ajuda-problemas').hidden,true);assert.ok(visibleItems(c).length);
});
test('busca ignora acentos e caixa e encontra termos em qualquer ordem',()=>{
 const c=client();c.help.open();c.search('NÔTÁ FISCÁL');assert.ok(visibleItems(c).length);const count=visibleItems(c).length;c.search('fiscal NOTA');assert.equal(visibleItems(c).length,count);
 assert.match(c.$('ajudaBuscaStatus').textContent,new RegExp('^'+count+' orienta'));assert.equal(c.$('ajudaBuscaStatus').getAttribute('aria-live'),'polite');
});
test('sinônimo apenas em metadados e texto visível são ambos pesquisáveis',()=>{
 const c=client();c.help.open();c.search('voltagem');assert.ok(visibleItems(c).some(n=>n.textContent.includes('recusou')));
 c.search('duas remessas');assert.ok(visibleItems(c).some(n=>n.textContent.includes('Posso entregar em duas remessas?')));
});
test('zero resultados mostra orientação e limpeza restaura o guia anterior',()=>{
 const c=client();c.help.open('ajuda-compras');c.search('xyznenhumresultado');
 assert.equal(c.document.querySelector('[data-gradip-help-no-results]').hidden,false);assert.equal(visibleItems(c).length,0);assert.match(c.$('ajudaBuscaStatus').textContent,/^0 /);
 c.help.clearSearch();assert.equal(c.$('ajuda-compras').hidden,false);assert.equal(c.$('ajuda-inicio').hidden,true);assert.equal(c.$('ajudaBusca').value,'');
});
test('FAQ abre/fecha por botão com ARIA e não fecha outras respostas',()=>{
 const c=client();c.help.open('ajuda-faq');const [a,b]=c.document.querySelectorAll('[data-gradip-help-faq-toggle]');
 c.click(a);c.click(b);assert.equal(a.getAttribute('aria-expanded'),'true');assert.equal(c.$(a.getAttribute('aria-controls')).hidden,false);
 c.click(a);assert.equal(a.getAttribute('aria-expanded'),'false');assert.equal(c.$(a.getAttribute('aria-controls')).hidden,true);assert.equal(b.getAttribute('aria-expanded'),'true');
});
test('resposta encontrada pela busca é expandida e limpeza restaura o estado anterior',()=>{
 const c=client();c.help.open('ajuda-faq');const b=c.document.querySelector('[aria-controls="ajuda-faq-estorno-periodo"]');assert.equal(b.getAttribute('aria-expanded'),'false');
 c.search('retifica');assert.equal(b.getAttribute('aria-expanded'),'true');assert.equal(c.$('ajuda-faq-estorno-periodo').hidden,false);
 c.help.clearSearch();assert.equal(b.getAttribute('aria-expanded'),'false');assert.equal(c.$('ajuda-faq-estorno-periodo').hidden,true);
});
test('Tab e Shift+Tab ficam dentro da central e título não tabulável recebe um controle',()=>{
 const c=client();c.help.open('ajuda-recebimentos');const dialog=c.document.querySelector('[data-gradip-help-dialog]');
 const list=Array.from(dialog.querySelectorAll('button,input,[tabindex]')).filter(n=>n.tabIndex>=0&&!n.closest('[hidden]'));
 const first=list[0],last=list[list.length-1];last.focus();let e=c.event(last,'keydown',{key:'Tab',shiftKey:false});assert.equal(e.defaultPrevented,true);assert.ok(c.document.activeElement===first);
 first.focus();e=c.event(first,'keydown',{key:'Tab',shiftKey:true});assert.equal(e.defaultPrevented,true);assert.ok(c.document.activeElement===last);
 c.$('ajuda-recebimentos').querySelector('h3').focus();e=c.event(c.document.activeElement,'keydown',{key:'Tab',shiftKey:false});assert.equal(e.defaultPrevented,true);assert.ok(c.document.activeElement===first);
});
test('ESC fecha só ajuda e mantém modal comercial, formulário e controlador originais',()=>{
 const c=client(true),source=c.$('opsAjudaFicha'),modal=c.$('modalOperacional');source.focus();c.window.Lunaris.abrirModal(modal,{travado:true});
 c.$('opsCampos').innerHTML='<input id="rascunho" value="220V">';c.$('rascunho').value='220V editado';const file={name:'original.pdf'};c.$('opsArquivo').files=[file];
 source.focus();c.click(source);c.event(c.$('ajudaBusca'),'keydown',{key:'Escape'});
 assert.equal(c.help.isOpen(),false);assert.equal(modal.hidden,false);assert.equal(c.$('rascunho').value,'220V editado');assert.ok(c.$('opsArquivo').files[0]===file);assert.ok(c.document.activeElement===source);
 c.event(source,'keydown',{key:'Escape'});assert.equal(modal.hidden,false);c.window.Lunaris.fecharModal();assert.equal(modal.hidden,true);
});
test('ajuda sobre confirmação de boleto não executa nem descarta pagamento',()=>{
 const c=client(true),modal=c.$('modalDetalhe');c.window.Lunaris.abrirModal(modal);c.$('corpoDetalhe').innerHTML='<input id="dataTeste" value="2026-10-01">';
 c.help.open('ajuda-boletos');c.search('pagamento');c.help.close();assert.equal(modal.hidden,false);assert.equal(c.$('dataTeste').value,'2026-10-01');assert.deepEqual(c.calls,[]);
 c.window.Lunaris.fecharModal();assert.equal(modal.hidden,true);
});
test('inert e aria-hidden são restaurados exatamente, inclusive atributos já presentes',()=>{
 const c=client(),main=c.$('conteudo'),header=c.$('headerSistema');main.setAttribute('inert','anterior');main.setAttribute('aria-hidden','false');header.setAttribute('aria-hidden','true');
 c.help.open();assert.equal(main.getAttribute('aria-hidden'),'true');assert.equal(header.hasAttribute('inert'),true);c.help.close();
 assert.equal(main.getAttribute('inert'),'anterior');assert.equal(main.getAttribute('aria-hidden'),'false');assert.equal(header.hasAttribute('inert'),false);assert.equal(header.getAttribute('aria-hidden'),'true');
});
test('abrir de novo não perde origem/overflow; clique no fundo fecha só a central',()=>{
 const c=client(),b=c.$('btnAjuda');b.focus();c.document.body.style.overflow='scroll';c.help.open();c.help.open('ajuda-faq');c.click(c.$('modalAjuda'));
 assert.ok(c.document.activeElement===b);assert.equal(c.document.body.style.overflow,'scroll');assert.equal(c.help.isOpen(),false);
});
test('ajuda não usa RPC nem armazenamento e não expõe identificadores de produção',()=>{
 const c=client();c.help.open();c.search('credito');c.help.clearSearch();c.help.close();assert.deepEqual(c.calls,[]);assert.deepEqual(c.storageCalls,[]);
 const content=c.$('modalAjuda').textContent;assert.ok(!/1S4cBL|1ZLkl8|google\.script\.run|PLANILHA_ID|Apps Script|https:\/\/script\.google/.test(content));
});
test('HTML estático usa seções sem IDs duplicados e nenhum exemplo do template GRADIP',()=>{
 const c=client();const ids=Array.from(c.document.querySelectorAll('[id]')).map(n=>n.id);assert.equal(ids.length,new Set(ids).size);
 assert.ok(!c.$('modalAjuda').textContent.includes('EXEMPLO —'));assert.ok(!/<details/.test(fs.readFileSync(app+'LunarisAjuda.html','utf8')));
});
test('estilos usam tokens existentes e incluem alvos de toque e movimento reduzido',()=>{
 const css=fs.readFileSync(app+'LunarisAjudaEstilos.html','utf8'),tokens=fs.readFileSync(app+'GradipTema.html','utf8');
 for(const m of css.matchAll(/var\((--gradip-[\w-]+)/g))assert.ok(tokens.includes(m[1]+':'),m[1]);
 assert.match(css,/min-height:44px/);assert.match(css,/prefers-reduced-motion/);assert.match(css,/max-width:768px/);assert.match(css,/focus-visible/);
});

