/** Auditoria: comportamento real em Chromium com serviços e valores sintéticos; não grava na base real. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),http=require('node:http');
const {chromium}=require('playwright'),{ambiente}=require('./servicos-simulados.cjs');
/** Exercita modal, cálculo, histórico, resposta perdida, teclado, temas e dispositivo móvel. */
async function main(){
 const e=ambiente();e.prepare();let html=fs.readFileSync(path.join(__dirname,'../appsscript/Index.html'),'utf8');
 html=html.replace(/<\?!= include_\('([^']+)'\) \?>/g,(_,n)=>fs.readFileSync(path.join(__dirname,'../appsscript',n+'.html'),'utf8'));
 const server=http.createServer((req,res)=>{res.setHeader('content-type','text/html;charset=utf-8');res.end(html);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.LUNARIS_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[],calls=[];
  page.on('pageerror',err=>errors.push(err.message));let perderResposta=false,consultaIndisponivel=false,liberarConsultaLenta,avisarConsultaLenta;
  const consultaLentaComecou=new Promise(resolve=>avisarConsultaLenta=resolve);
  await page.exposeFunction('__callApp',async(nome,dados)=>{
   calls.push({nome,dados});if(nome==='consultarOperacao'&&consultaIndisponivel)throw Error('Consulta indisponível');
   if(nome==='listarCotacoesPrecos'&&dados.busca==='atrasada')await new Promise(resolve=>{liberarConsultaLenta=resolve;avisarConsultaLenta();});
   const r=e.api[nome](dados);
   if(nome==='salvarCotacaoPreco'&&perderResposta){perderResposta=false;throw Error('Resposta perdida');}
   return r;
  });
  await page.addInitScript(()=>{
   /** Ponte assíncrona mantém encadeamento e handlers reais de google.script.run. */
   function runner(ok,bad){return new Proxy({},{get(_,n){if(n==='withSuccessHandler')return f=>runner(f,bad);if(n==='withFailureHandler')return f=>runner(ok,f);return dados=>window.__callApp(n,dados).then(ok,bad);}});}
   window.google={script:{run:runner(()=>{},()=>{})}};
  });
  await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>!document.getElementById('btnNovo').disabled);
  const overlay=page.locator('#modalCalculadora');
  await page.locator('#btnCalculadora').click();assert.equal(await overlay.isVisible(),true);
  assert.equal(await page.locator('#conteudo').getAttribute('inert'),'');
  await page.mouse.click(2,2);await page.keyboard.press('Escape');assert.equal(await overlay.isVisible(),true);
  await page.locator('#calcQuantidade').fill('10');await page.locator('#calcCusto').fill('100,00');
  await page.locator('#calcFreteCompra').fill('50');await page.locator('#calcOutros').fill('2');await page.locator('#calcModoOutros').selectOption('UNITARIO');
  await page.locator('#calcTaxasCompra .calcTaxaValor').fill('5');await page.locator('#calcTaxasVenda .calcTaxaValor').fill('10');await page.locator('#calcMeta').fill('20');
  assert.equal((await page.locator('#calcResultado [data-calc-preco]').textContent()).replace(/\s/g,''),'R$160,00');
  assert.equal((await page.locator('#calcResultado [data-calc-lucro]').textContent()).replace(/\s/g,''),'R$320,00');
  await page.locator('#calcObjetivo').selectOption('LUCRO_UNITARIO');await page.locator('#calcMeta').fill('5');
  assert.equal((await page.locator('#calcResultado [data-calc-preco]').textContent()).replace(/\s/g,''),'R$130,00');
  await page.locator('#calcObjetivo').selectOption('LUCRO_TOTAL');await page.locator('#calcMeta').fill('25');
  assert.equal((await page.locator('#calcResultado [data-calc-preco]').textContent()).replace(/\s/g,''),'R$127,23');
  await page.locator('#calcObjetivo').selectOption('MINIMO');assert.equal(await page.locator('#calcCampoMeta').isVisible(),false);
  await page.locator('#calcObjetivo').selectOption('MARGEM');await page.locator('#calcMeta').fill('20');
  const antesSimular=calls.filter(c=>c.nome==='salvarCotacaoPreco').length;assert.equal(antesSimular,0);
  // Ajuda sobreposta e Escape fecham apenas a ajuda; cálculo e rolagem permanecem.
  await page.locator('#modalCalculadora [data-gradip-help-open]').click();assert.equal(await page.locator('#ajuda-calculadora').isVisible(),true);
  await page.keyboard.press('Escape');assert.equal(await overlay.isVisible(),true);assert.equal(await overlay.getAttribute('inert'),null);
  await page.locator('#calcNome').fill('Ar-condicionado 12.000 BTU');await page.locator('#calcFornecedor').fill('Friopeças');await page.locator('#calcReferencia').fill('Pregão Águas 2026');
  // Ciclo de foco deve incluir X e não alcançar o fundo.
  await page.locator('#modalCalculadora [data-gradip-help-open]').focus();await page.keyboard.press('Shift+Tab');assert.equal(await page.locator('#calcSalvar').evaluate(el=>el===document.activeElement),true);
  await page.keyboard.press('Tab');assert.equal(await page.locator('#modalCalculadora [data-gradip-help-open]').evaluate(el=>el===document.activeElement),true);
  await page.locator('#calcSalvar').click();await page.waitForFunction(()=>document.getElementById('calcSalvarFeedback').textContent.includes('Cotação salva'));
  assert.equal(await overlay.isVisible(),true);assert.equal(e.rows('CotacoesPrecos').length,1);assert.equal(await page.locator('#calcSalvar').isDisabled(),true);
  const original=JSON.stringify(e.rows('CotacoesPrecos')[0]);
  await page.locator('#calcTabHistorico').click();await page.waitForSelector('[data-calc-consultar]');
  await page.locator('#calcBusca').fill('friopecas aguas');await page.locator('#calcBuscaForm button[type="submit"]').click();
  await page.waitForFunction(()=>document.getElementById('calcBuscaStatus').textContent==='1 cotação(ões) encontrada(s).');
  // Uma busca anterior que termina depois não pode apagar os resultados da consulta mais recente.
  await page.locator('#calcBusca').fill('atrasada');await page.locator('#calcBuscaForm button[type="submit"]').click();await consultaLentaComecou;
  await page.locator('#calcBusca').fill('friopecas aguas');await page.locator('#calcBuscaForm button[type="submit"]').click();
  await page.waitForFunction(()=>document.getElementById('calcBuscaStatus').textContent==='1 cotação(ões) encontrada(s).');liberarConsultaLenta();
  await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,50)));assert.equal(await page.locator('[data-calc-consultar]').count(),1);
  await page.locator('[data-calc-consultar]').click();await page.waitForSelector('#calcReutilizar');
  assert.ok((await page.locator('#calcDetalheHistorico').textContent()).includes('160,00'));
  await page.locator('#calcReutilizar').click();assert.equal(await page.locator('#calcCusto').inputValue(),'100,00');
  await page.locator('#calcMeta').fill('25');await page.locator('#calcNome').fill('Nova cotação com margem 25%');
  await page.locator('#calcSalvar').click();await page.waitForFunction(()=>document.getElementById('calcSalvarFeedback').textContent.includes('Cotação salva'));
  assert.equal(e.rows('CotacoesPrecos').length,2);assert.equal(JSON.stringify(e.rows('CotacoesPrecos')[0]),original);
  assert.equal(e.rows('CotacoesPrecos')[1].CotacaoOrigemID,e.rows('CotacoesPrecos')[0].CotacaoPrecoID);
  // Preço testado abaixo do mínimo fica negativo; margem impossível bloqueia salvar.
  await page.locator('#calcObjetivo').selectOption('TESTAR_PRECO');await page.locator('#calcMeta').fill('100');
  assert.ok((await page.locator('#calcResultado [data-calc-situacao]').textContent()).includes('Prejuízo'));
  await page.locator('#calcObjetivo').selectOption('MARGEM');await page.locator('#calcMeta').fill('95');assert.ok((await page.locator('#calcErro').textContent()).includes('menos de 100%'));assert.equal(await page.locator('#calcSalvar').isDisabled(),true);
  await page.locator('#calcMeta').fill('20');await page.locator('#calcNome').fill('Resposta em conferência');
  perderResposta=true;consultaIndisponivel=true;await page.locator('#calcSalvar').click();await page.waitForSelector('#calcRetomar:not([hidden])');
  await page.waitForFunction(()=>!document.getElementById('calcRetomar').disabled);
  assert.equal(e.rows('CotacoesPrecos').length,3);assert.equal(await page.locator('#calcCusto').isDisabled(),true);assert.equal(await overlay.isVisible(),true);
  await page.locator('#calcFechar').click();assert.equal(await overlay.isVisible(),false);assert.equal(await page.locator('#conteudo').getAttribute('inert'),null);
  assert.equal(await page.locator('#btnCalculadora').evaluate(el=>el===document.activeElement),true);
  await page.locator('#btnCalculadora').click();assert.equal(await page.locator('#calcNome').inputValue(),'Resposta em conferência');
  consultaIndisponivel=false;await page.locator('#calcRetomar').click();await page.waitForFunction(()=>document.getElementById('calcSalvarFeedback').textContent.includes('Cotação salva'));
  assert.equal(e.rows('CotacoesPrecos').length,3);assert.equal(await page.locator('#calcCusto').isDisabled(),false);
  // Renderização não interpreta metadados como HTML/script.
  const seed=calls.find(c=>c.nome==='salvarCotacaoPreco').dados;
  for(let i=0;i<16;i++)e.api.salvarCotacaoPreco({...seed,operacaoID:require('node:crypto').randomUUID(),metadados:{descricao:'<img src=x onerror=alert(1)> página '+i,fornecedor:'Fornecedor teste'}});
  await page.locator('#calcTabHistorico').click();await page.locator('#calcBusca').fill('');await page.locator('#calcBuscaForm button[type="submit"]').click();
  await page.waitForFunction(()=>document.getElementById('calcBuscaStatus').textContent==='19 cotação(ões) encontrada(s).');
  assert.equal(await page.locator('#calcLista img').count(),0);assert.equal(await page.locator('[data-calc-consultar]').count(),15);
  await page.locator('#calcPaginaProxima').click();await page.waitForFunction(()=>document.getElementById('calcPaginaInfo').textContent==='Página 2 de 2');assert.equal(await page.locator('[data-calc-consultar]').count(),4);
  await page.locator('#calcTabSimular').click();
  const screenshotDir=process.env.LUNARIS_SCREENSHOTS;if(screenshotDir)fs.mkdirSync(screenshotDir,{recursive:true});
  await page.locator('.calcConteudo').evaluate(el=>el.scrollTop=0);
  if(screenshotDir)await page.screenshot({path:path.join(screenshotDir,'calculadora-desktop.png')});
  await page.locator('#calcFechar').click();
  await page.locator('[data-gradip-theme-select]').selectOption('dark');await page.locator('#btnCalculadora').click();
  if(screenshotDir)await page.screenshot({path:path.join(screenshotDir,'calculadora-escuro.png')});
  await page.setViewportSize({width:390,height:844});
  const dimensoes=await page.locator('.calcDialog').evaluate(el=>({width:el.getBoundingClientRect().width,client:el.clientWidth,scroll:el.scrollWidth}));assert.ok(dimensoes.width<=390);assert.ok(dimensoes.scroll<=dimensoes.client+1);
  assert.equal(await page.locator('#calcFechar').isVisible(),true);await page.mouse.click(2,2);await page.keyboard.press('Escape');assert.equal(await overlay.isVisible(),true);
  if(screenshotDir)await page.screenshot({path:path.join(screenshotDir,'calculadora-mobile.png')});
  await page.locator('#calcVerResultado').click();assert.equal(await page.locator('#calcResultado').evaluate(el=>el===document.activeElement),true);
  await page.locator('#calcFechar').click();assert.equal(await overlay.isVisible(),false);
  assert.deepEqual(errors,[]);console.log('Calculadora Chromium: modal somente X, foco, ajuda, 5 objetivos do motor, salvar/buscar/consultar/reutilizar, paginação, resposta perdida, temas e tela móvel aprovados.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
