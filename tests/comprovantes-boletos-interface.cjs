/** Auditoria: comprovantes na interface real do Chromium com backend sintético; não acessa banco/Drive reais. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{ambiente}=require('./servicos-simulados.cjs');
/** Seleciona bytes identificáveis pelo picker verdadeiro, sem enviar documentos reais. */
async function selecionar(page,nome='prova.pdf',conteudo='%PDF-1.4 prova'){await page.locator('#arquivoComprovanteBoleto').setInputFiles({name:nome,mimeType:nome.endsWith('.jpg')?'image/jpeg':'application/pdf',buffer:Buffer.from(conteudo)});}
/** DragEvent/DataTransfer/File reais do Chromium; verifica realce e prevenção de navegação sem chamar seleção interna. */
async function soltar(page,files,alvo='#escolherComprovanteBoleto'){
 return page.evaluate(({files,alvo})=>{
  const area=document.querySelector(alvo),dt=new DataTransfer();files.forEach(f=>dt.items.add(new File([f.conteudo],f.nome,{type:f.tipo})));
  area.dispatchEvent(new DragEvent('dragenter',{bubbles:true,cancelable:true,dataTransfer:dt}));
  area.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));
  const destacado=area.classList.contains('arrastando'),evento=new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt});area.dispatchEvent(evento);
  return {destacado,limpo:!area.classList.contains('arrastando'),prevenido:evento.defaultPrevented};
 },{files,alvo});
}
/** Aguarda DTO atualizado da interface, distinto da conclusão do backend. */
async function atualizado(page,id,predicado){await page.waitForFunction(({id,predicado})=>{const b=Lunaris.getEstado().boletos.find(b=>b.id===id);return b&&(!predicado||b.comprovante);},{id,predicado});}
/** Percorre upload isolado, quitação conjunta, substituição, recuperação e layout por cinco larguras. */
async function main(){
 const e=ambiente();e.prepare();const bs=e.api.obterDados().boletos.filter(b=>b.fornecedor==='Friopeças'),[b1,b2]=bs;
 e.legacyFiles[0].parentID='pasta-do-boleto-1';e.legacyFiles[1].parentID='pasta-do-boleto-2';
 let html=fs.readFileSync(path.join(__dirname,'../appsscript/Index.html'),'utf8').replace(/<\?!= include_\('([^']+)'\) \?>/g,(_,n)=>fs.readFileSync(path.join(__dirname,'../appsscript',n+'.html'),'utf8'));
 const server=http.createServer((req,res)=>{res.setHeader('content-type','text/html;charset=utf-8');res.end(html);});await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.LUNARIS_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];page.on('pageerror',err=>errors.push(err.stack||err.message));let perderResposta=false;
  await page.exposeFunction('__callApp',async(name,dados)=>{const r=e.api[name](dados);if(name==='anexarComprovanteBoleto'&&perderResposta){perderResposta=false;throw Error('Resposta sintética perdida');}return r;});
  await page.addInitScript(()=>{
   /** Ponte assíncrona conserva success/failure handlers como no Web App do Google. */
   function runner(ok,bad){return new Proxy({},{get(_,n){if(n==='withSuccessHandler')return fn=>runner(fn,bad);if(n==='withFailureHandler')return fn=>runner(ok,fn);return d=>window.__callApp(n,d).then(ok,bad);}});}
   window.google={script:{run:runner(()=>{},()=>{})}};
  });
  await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>!document.getElementById('btnNovo').disabled);
  await page.locator('.cardBoleto[data-id="'+b1.id+'"]').click();await page.getByRole('button',{name:'Anexar comprovante',exact:true}).click();
  await page.locator('#arquivoComprovanteBoleto').setInputFiles({name:'invalido.xml',mimeType:'application/xml',buffer:Buffer.from('<xml>')});assert.equal(await page.getByRole('button',{name:'Salvar comprovante',exact:true}).isDisabled(),true);
  const pdf={nome:'prova.pdf',tipo:'application/pdf',conteudo:'%PDF-1.4 prova'};
  const urlAntes=page.url();const fora=await soltar(page,[pdf],'#tituloDetalhe');assert.equal(fora.prevenido,true);assert.equal(page.url(),urlAntes);assert.ok((await page.locator('#nomeComprovanteEscolhido').textContent()).includes('Nenhum'));
  await soltar(page,[pdf,pdf]);assert.ok((await page.locator('#erroComprovanteBoleto').textContent()).includes('apenas um'));assert.equal(await page.getByRole('button',{name:'Salvar comprovante',exact:true}).isDisabled(),true);
  const drop=await soltar(page,[pdf]);assert.deepEqual(drop,{destacado:true,limpo:true,prevenido:true});
  await page.locator('#modalDetalhe [data-gradip-help-open]').click();await page.keyboard.press('Escape');assert.ok((await page.locator('#nomeComprovanteEscolhido').textContent()).includes('prova.pdf'));
  await page.keyboard.press('Escape');assert.equal(await page.locator('#modalDetalhe').isVisible(),true);await page.locator('#fecharDetalhe').click();await page.getByRole('button',{name:'Continuar preenchendo',exact:true}).click();assert.ok((await page.locator('#nomeComprovanteEscolhido').textContent()).includes('prova.pdf'));
  perderResposta=true;await page.getByRole('button',{name:'Salvar comprovante',exact:true}).click();await page.waitForFunction(()=>document.getElementById('modalDetalhe').hidden);await atualizado(page,b1.id,true);
  assert.deepEqual(Buffer.from(e.files[0].bytes),Buffer.from(pdf.conteudo));const link1=e.files[0].getUrl();assert.equal(e.files[0].parentID,'pasta-do-boleto-1');assert.ok(e.files[0].name.includes(b1.id));assert.equal(e.api.obterDados().boletos.find(b=>b.id===b1.id).pago,false);
  await page.locator('.cardBoleto[data-id="'+b1.id+'"]').click();assert.equal(await page.getByRole('link',{name:'Abrir comprovante',exact:true}).getAttribute('href'),link1);
  await page.getByRole('button',{name:'Marcar como pago',exact:false}).click();assert.equal(await page.locator('#arquivoComprovanteBoleto').count(),0);await page.locator('#dataPagamento').fill('2026-10-01');await page.getByRole('button',{name:'Sim, confirmar pagamento'}).click();await page.waitForFunction(()=>document.getElementById('modalDetalhe').hidden);await page.waitForFunction(id=>Lunaris.getEstado().boletos.find(b=>b.id===id).pago,b1.id);
  await page.locator('#aba-pagos').click();await page.locator('.cardBoleto[data-id="'+b1.id+'"]').click();await page.getByRole('button',{name:'Substituir comprovante',exact:true}).click();await selecionar(page,'nova.jpg','imagem sintética');await page.getByRole('button',{name:'Substituir comprovante',exact:true}).click();await page.waitForFunction(()=>document.getElementById('modalDetalhe').hidden);
  await page.waitForFunction(({id,old})=>Lunaris.getEstado().boletos.find(b=>b.id===id).comprovante!==old,{id:b1.id,old:link1});
  assert.equal(e.files.length,2);assert.equal(e.files[1].parentID,'pasta-do-boleto-1');assert.ok(e.files.some(f=>f.getUrl()===link1&&!f.trashed));
  await page.locator('.cardBoleto[data-id="'+b1.id+'"]').click();await page.getByRole('button',{name:'Desfazer pagamento',exact:true}).click();await page.getByRole('button',{name:'Sim, desfazer pagamento'}).click();await page.waitForFunction(()=>document.getElementById('modalDetalhe').hidden);await page.waitForFunction(id=>!Lunaris.getEstado().boletos.find(b=>b.id===id).pago,b1.id);assert.equal(e.api.obterDados().boletos.find(b=>b.id===b1.id).comprovante,e.files[1].getUrl());
  // Pedido combinado interrompido antes do arquivo: baixa permanece aberta; reenvio recupera o mesmo ID.
  await page.locator('#aba-apagar').click();await page.locator('.cardBoleto[data-id="'+b2.id+'"]').click();await page.getByRole('button',{name:'Marcar como pago',exact:false}).click();await page.locator('#dataPagamento').fill('2026-10-02');await page.locator('#valorPagamento').fill('3.505,00');await soltar(page,[pdf]);assert.equal(await page.locator('#dataPagamento').inputValue(),'2026-10-02');assert.equal(await page.locator('#valorPagamento').inputValue(),'3.505,00');
  let falhou=false;e.fail=(p)=>{if(!falhou&&p==='before-file'){falhou=true;throw Error('Falha de upload sintética');}};
  await page.getByRole('button',{name:'Sim, confirmar pagamento'}).click();await page.waitForFunction(()=>document.getElementById('corpoDetalhe').textContent.includes('Pedido '));e.fail=null;
  assert.equal(await page.locator('#dataPagamento').inputValue(),'2026-10-02');assert.equal(await page.locator('#valorPagamento').inputValue(),'3.505,00');assert.equal(e.api.obterDados().boletos.find(b=>b.id===b2.id).pago,false);
  await page.locator('#fecharDetalhe').click();await page.locator('#pendencias [data-arquivo]').click();await page.locator('#arquivoRecuperacao').setInputFiles({name:'prova.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 prova')});
  await page.waitForFunction(id=>Lunaris.getEstado().boletos.find(b=>b.id===id).pago,b2.id);assert.equal(e.files.length,3);assert.equal(e.files[2].parentID,'pasta-do-boleto-2');assert.ok(e.files[2].name.includes(b2.id));assert.equal(e.api.obterDados().boletos.find(b=>b.id===b2.id).valorPago,3505);
  const dir=process.env.LUNARIS_SCREENSHOTS;if(dir)fs.mkdirSync(dir,{recursive:true});if(dir)await page.locator('#toast').waitFor({state:'hidden'});
  for(const width of [360,390,480,768,1280])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>GradipTheme.setPreference(t),theme);
   await page.locator('.cardBoleto[data-id="'+b1.id+'"]').click();await page.getByRole('button',{name:'Substituir comprovante',exact:true}).click();await selecionar(page);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width+' '+theme);
   assert.ok(await page.locator('#modalDetalhe .modalPainel').evaluate(el=>el.scrollWidth<=el.clientWidth));
   assert.ok(await page.getByRole('button',{name:'Substituir comprovante',exact:true}).evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}));
   if(dir&&[390,1280].includes(width))await page.screenshot({path:path.join(dir,'comprovante-'+width+'-'+theme+'.png')});
   await page.getByRole('button',{name:'Cancelar',exact:true}).click();await page.getByRole('button',{name:'Descartar arquivo',exact:true}).click();await page.locator('#fecharDetalhe').click();
  }
  assert.deepEqual(errors,[]);console.log('Chromium: arrastar/soltar nos dois modos, realce/múltiplos/fora da área/bytes, comprovante/ID/pasta, anexo isolado/pagamento, substituição/arquivo anterior, ajuda/descarte, resposta perdida/reenvio e cinco larguras/temas aprovados.');
 }finally{if(browser)await browser.close();server.close();}
}
main().catch(err=>{console.error(err);process.exitCode=1;});
