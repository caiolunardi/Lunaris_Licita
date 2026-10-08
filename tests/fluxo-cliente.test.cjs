/** Executa o cliente operacional em DOM simulado. Não substitui navegador/Google. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {ambiente}=require('./servicos-simulados.cjs');
function cliente(dados){
 const els=new Map(),calls=[],l={carregado:false,boletos:[]},esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let pedido=null,fechou=0;
 const decode=s=>s.replace(/&(amp|lt|gt|quot|#39);/g,(_,x)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"}[x]));
 function node(id){if(els.has(id))return els.get(id);let html='';const n={id,value:'',textContent:'',dataset:{},hidden:false,disabled:false,listeners:{},attrs:{},focus(){},click(){},addEventListener(k,f){(this.listeners[k]||=[]).push(f);},emit(k,e={}){for(const f of this.listeners[k]||[])f(e);},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},querySelectorAll(s){
  if(s==='[data-item]' || s==='[data-parcela]'){const key=s.includes('item') ? 'item':'parcela',parts=html.split(new RegExp('<div class="opsItem" data-'+key+'="(\\d+)">'));let a=[];for(let j=1;j<parts.length;j+=2){const z=node(id+'-'+key+'-'+parts[j]);z.dataset[key]=parts[j];z.innerHTML=parts[j+1];a.push(z);}return a;}
  if(s==='[data-campo]'){let a=[];for(const m of html.matchAll(/<(input|textarea|select)\b([^>]*)>([\s\S]*?)(?:<\/textarea>|<\/select>)|<input\b([^>]*)>/g)){
   const attrs=m[2]||m[4]||'',fid=attrs.match(/id="([^"]+)"/)?.[1],campo=attrs.match(/data-campo="([^"]+)"/)?.[1];if(!fid||!campo)continue;
   const z=node(fid);z.dataset.campo=decode(campo);if(!z._lido){z.value=decode(attrs.match(/value="([^"]*)"/)?.[1] || (m[1]==='textarea' ? m[3] : m[3]?.match(/value="([^"]*)" selected/)?.[1]) || '');z.dataset.original=decode(attrs.match(/data-original="([^"]*)"/)?.[1] || '');z.dataset.exibido=decode(attrs.match(/data-exibido="([^"]*)"/)?.[1] || '');z._lido=true;}a.push(z);
  }return a;}
  return [];
 },querySelector(s){return this.querySelectorAll(s)[0]||null;},closest(){return null;}};
 Object.defineProperty(n,'innerHTML',{get:()=>html,set:v=>{html=v;for(const el of els.values())if(el.id!==id)el._lido=false;}});els.set(id,n);return n;}
 const L={esc,rpc:async(name,p)=>{calls.push({name,p});return dados;},getEstado:()=>l,getPedido:()=>pedido,toast(){},novoID:()=> 'pedido_123456789000',abrirModal(){},fecharModal(){fechou++;},enviarPedido(name,p,ok,bad){calls.push({name,p,ok,bad});},lerBase64:async()=> 'YWJj'};
 const ctx={document:{getElementById:node,querySelectorAll:()=>[]},window:{Lunaris:L},console,Intl,Date};vm.createContext(ctx);
 let code=fs.readFileSync(__dirname+'/../appsscript/Fluxo.html','utf8').replace(/^<script>/,'').replace(/<\/script>\s*$/,'');code=code.replace(' window.Fluxo={',' globalThis.ui={estado,fontes,campoHtml,coletar,prepararSnapshot,somaItens,renderLista,comparacaoItem};\n window.Fluxo={');vm.runInContext(code,ctx);
 return {ui:ctx.ui,F:ctx.window.Fluxo,e:node,calls,setPedido(p){pedido=p;},get fechou(){return fechou;}};
}
function dados(){const e=ambiente();e.prepare();return e.api.obterFluxoOperacional();}
test('sidebar troca painéis e abre formulários das cinco etapas e cadastros',async()=>{
 const c=cliente(dados());await c.F.carregar();for(const t of ['Licitacoes','Empenhos','Compras','Envios','NotasFiscais','Orgaos','Fornecedores']){c.F.pagina(t);assert.equal(c.e('painelBoletos').hidden,true);assert.equal(c.e('painelOperacional').hidden,false);c.F.abrir(t);assert.match(c.e('opsCampos').innerHTML,/data-campo/);assert.equal(c.ui.estado.editor.tipo,t);}c.F.pagina('Boletos');assert.equal(c.e('painelOperacional').hidden,true);assert.equal(c.e('barraInferior').hidden,false);
});
test('fontes de itens respeitam licitação ganha, empenho e compra confirmada',async()=>{
 const d=dados();d.tabelas.ItensLicitacao=[{ItemLicitacaoID:'g',LicitacaoID:'l',Resultado:'GANHO'},{ItemLicitacaoID:'p',LicitacaoID:'l',Resultado:'PERDIDO'},{ItemLicitacaoID:'g2',LicitacaoID:'l2',Resultado:'GANHO'}];d.tabelas.ItensEmpenho=[{ItemEmpenhoID:'e1',EmpenhoID:'e'},{ItemEmpenhoID:'e2',EmpenhoID:'outro'}];d.tabelas.Compras=[{CompraID:'c',EmpenhoID:'e',Situacao:'CONFIRMADA'},{CompraID:'c2',EmpenhoID:'e',Situacao:'RASCUNHO'}];d.tabelas.ItensCompra=[{ItemCompraID:'i',CompraID:'c'},{ItemCompraID:'i2',CompraID:'c2'}];const c=cliente(d);await c.F.carregar();
 assert.deepEqual(Array.from(c.ui.fontes({referencia:'ItensLicitacao'},{LicitacaoID:'l'}),i=>i.ItemLicitacaoID),['g']);assert.deepEqual(Array.from(c.ui.fontes({referencia:'ItensEmpenho'},{EmpenhoID:'e'}),i=>i.ItemEmpenhoID),['e1']);assert.deepEqual(Array.from(c.ui.fontes({referencia:'ItensCompra'},{EmpenhoID:'e'}),i=>i.ItemCompraID),['i']);
});
test('snapshot considera saldo confirmado, mantém produto e mostra especificação comprometida',async()=>{
 const d=dados();d.tabelas.ItensEmpenho=[{ItemEmpenhoID:'e1',EmpenhoID:'e',Descricao:'Ar <img>',Unidade:'UN',Marca:'A',Modelo:'B',Especificacao:'220V',Quantidade:6,ValorUnitario:1000}];d.tabelas.Compras=[{CompraID:'c1',EmpenhoID:'e',Situacao:'CONFIRMADA'}];d.tabelas.ItensCompra=[{ItemCompraID:'i1',CompraID:'c1',ItemEmpenhoID:'e1',Quantidade:2}];const c=cliente(d);await c.F.carregar();c.F.abrir('Compras',null,{EmpenhoID:'e'});c.ui.estado.editor.itens=[{ItemEmpenhoID:'e1'}];c.ui.prepararSnapshot(0,'ItemEmpenhoID');const item=c.ui.estado.editor.itens[0];assert.equal(item.Quantidade,4);assert.equal(item.Especificacao,'220V');assert.equal(item.ProdutoComprado,'Ar <img>');assert.match(c.e('opsItens').innerHTML,/Comprometido no empenho/);assert.match(c.e('opsItens').innerHTML,/&lt;img&gt;/);
});
test('formulário envia revisão e identidade original; pendência impede outra gravação',async()=>{
 const d=dados();const a={id:'org1',versao:2,revisao:'rev123',registro:{OrgaoID:'org1',Nome:'Órgão'},itens:[],parcelas:[]};d.registros.Orgaos=[a];const c=cliente(d);await c.F.carregar();c.F.abrir('Orgaos','org1');c.e('opsCampos').querySelectorAll('[data-campo]');c.e('registro-Nome').value='Órgão atualizado';c.e('opsFormulario').emit('submit',{preventDefault(){}});const r=c.calls.find(x=>x.name==='salvarRegistroOperacional');assert.equal(r.p.id,'org1');assert.equal(r.p.versao,2);assert.equal(r.p.revisao,'rev123');assert.equal(r.p.registro.Nome,'Órgão atualizado');c.setPedido('pendente');c.e('opsFormulario').emit('submit',{preventDefault(){}});assert.equal(c.calls.filter(x=>x.name==='salvarRegistroOperacional').length,1);
});
test('links HTTPS e horário são seguros; original UTC conserva o instante até edição',async()=>{
 const c=cliente(dados());await c.F.carregar();c.F.abrir('NotasFiscais');const f={nome:'ArquivoPDFURL',rotulo:'PDF',tipo:'url',documento:true};assert.ok(!c.ui.campoHtml(f,'javascript:alert(1)','registro-',{}).includes('href="javascript'));const h=c.ui.campoHtml({nome:'LimitePropostaEm',rotulo:'Prazo',tipo:'instante'},'2026-10-08T15:00:00.000Z','registro-',{});assert.match(h,/value="2026-10-08T12:00"/);assert.match(h,/data-original="2026-10-08T15:00:00.000Z"/);
});
test('nova ficha explica rascunho para upload e total usa arredondamento por item',async()=>{
 const c=cliente(dados());await c.F.carregar();c.F.abrir('Empenhos');assert.match(c.e('opsCampos').innerHTML,/salve um rascunho/);assert.match(c.e('opsCampos').innerHTML,/data-anexar="ArquivoURL" disabled/);assert.equal(c.ui.somaItens('Compras',[{Quantidade:'0.333',ValorUnitario:'10.00'},{Quantidade:'0.333',ValorUnitario:'10.00'}]),666);
});
