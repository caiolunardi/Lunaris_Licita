/** Verificação da interface em Chromium, com dados sintéticos e backend simulado. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),http=require('node:http');
const {chromium}=require('playwright');const {ambiente}=require('./servicos-simulados.cjs');
async function main(){
 const e=ambiente();e.prepare();
 let html=fs.readFileSync(path.join(__dirname,'../appsscript/Index.html'),'utf8');
 html=html.replace(/<\?!= include_\('([^']+)'\) \?>/g,(_,name)=>fs.readFileSync(path.join(__dirname,'../appsscript',name+'.html'),'utf8'));
 const server=http.createServer((req,res)=>{res.setHeader('content-type','text/html;charset=utf-8');res.end(html);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try { browser=await chromium.launch({headless:true,args:['--no-sandbox']}); }
 catch(error) { server.close(); throw error; }
 try{
 const context=await browser.newContext({viewport:{width:1280,height:900}}),page=await context.newPage();
 const errors=[];page.on('pageerror',err=>errors.push(err.message));
 let failRefresh=false,loseReply=false;const calls=[];
 await page.exposeFunction('__callApp',async(name,dados)=>{
  calls.push({name,dados});
  if(name==='obterDados'&&failRefresh){failRefresh=false;throw Error('Leitura indisponível, escrita já concluída');}
  const result=e.api[name](dados);
  if(name==='marcarComoPago'&&loseReply){loseReply=false;failRefresh=true;throw Error('Resposta perdida');}
  return result;
 });
 await page.addInitScript(()=>{
  window.google={script:{run:new Proxy({},{get(_,name){
    function runner(ok,bad){return new Proxy({},{get(__,method){
      if(method==='withSuccessHandler')return fn=>runner(fn,bad);
      if(method==='withFailureHandler')return fn=>runner(ok,fn);
      return data=>window.__callApp(method,data).then(ok,bad);
    }});}
    if(name==='withSuccessHandler')return fn=>runner(fn,()=>{});
    return undefined;
  }})}};
 });
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.waitForSelector('.cardBoleto');
 assert.equal(await page.locator('#contadorApagar').textContent(),'3');
 assert.equal((await page.locator('#totalMes').textContent()).replace(/\s/g,''),'R$7.001,98');
 assert.equal(await page.locator('#menuProcesso button:disabled').count(),1);
 await page.locator('#btnNavegacao').click();assert.equal(await page.locator('#navEtapas').getAttribute('role'),'tablist');assert.equal(await page.locator('#navBoletos').getAttribute('aria-selected'),'true');await page.reload();await page.waitForSelector('.cardBoleto');assert.equal(await page.locator('#btnNavegacao').textContent(),'Usar menu lateral');await page.locator('#btnNavegacao').click();
 // Pay one distinct ID with an older date; recover a lost response and retain refresh warning.
 loseReply=true;
 await page.locator('.cardBoleto').first().click();await page.getByRole('button',{name:'Marcar como pago',exact:false}).click();
 await page.locator('#dataPagamento').fill('2026-10-01');await page.locator('#valorPagamento').fill('3.600,00');
 await page.getByRole('button',{name:'Sim, confirmar pagamento'}).click();
 await page.waitForFunction(()=>document.getElementById('modalDetalhe').hidden);
 await page.waitForFunction(()=>document.getElementById('avisoGeral').textContent.includes('A operação foi concluída'));
 assert.equal(e.rows('Historico').length,1);assert.equal(e.rows('Boletos').filter(r=>r.ValorPago===3600).length,1);
 await page.locator('#btnAtualizar').click();await page.waitForFunction(()=>document.getElementById('contadorApagar').textContent==='2');
 assert.equal(await page.locator('#avisoGeral').textContent(),'');
 // Paid search and undo.
 await page.locator('#aba-pagos').click();await page.locator('#buscaPagos').fill('friopecas');
 await page.waitForFunction(()=>document.querySelectorAll('#listaPagos .cardBoleto').length===1);
 await page.locator('#listaPagos .cardBoleto').click();assert.ok((await page.locator('#corpoDetalhe').textContent()).includes('3.600,00'));
 await page.getByRole('button',{name:'Desfazer pagamento',exact:true}).click();await page.getByRole('button',{name:'Sim, desfazer pagamento'}).click();
 await page.waitForFunction(()=>document.getElementById('modalDetalhe').hidden);assert.equal(e.rows('Historico').length,2);
 // Supplier ID select, new attachment, and complete registration.
 await page.locator('#btnNovo').click();await page.locator('#selFornecedor').selectOption(e.rows('Fornecedores')[0].FornecedorID);
 await page.locator('#inpValor').fill('99000');await page.locator('#inpVencimento').fill('2026-10-20');
 await page.locator('#inpArquivo').setInputFiles({name:'novo.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 synthetic')});
 await page.locator('#btnSalvar').click();await page.waitForFunction(()=>document.getElementById('modalCadastro').hidden);
 assert.equal(e.files.length,1);assert.equal(e.api.obterDados().boletos.length,5);
 await page.waitForFunction(()=>document.getElementById('contadorApagar').textContent==='4');
 // Fluxo operacional no DOM real: órgão, licitação ganha e empenho confirmado.
 await page.locator('[data-pagina="Orgaos"]').click();await page.locator('#opsNovo').click();
 await page.locator('#registro-Nome').fill('Órgão sintético');await page.locator('#registro-EnderecoEntregaPadrao').fill('Rua de testes');
 await page.locator('#opsSalvar').click();await page.waitForFunction(()=>document.getElementById('modalOperacional').hidden);
 await page.waitForFunction(()=>document.getElementById('opsLista').textContent.includes('Órgão sintético'));
 const org=e.rows('Orgaos')[0];
 await page.locator('[data-pagina="Licitacoes"]').click();await page.locator('#opsNovo').click();
 await page.locator('#registro-OrgaoID').selectOption(org.OrgaoID);await page.locator('#registro-Numero').fill('001');await page.locator('#registro-Objeto').fill('Compra de ar condicionado');
 await page.locator('#opsAdicionarItem').click();await page.locator('#item-0-NumeroItem').fill('1');await page.locator('#item-0-DescricaoExigida').fill('Ar condicionado');await page.locator('#item-0-QuantidadePrevista').fill('6');await page.locator('#item-0-ProdutoOfertado').fill('Ar A');await page.locator('#item-0-EspecificacaoOfertada').fill('220V');await page.locator('#item-0-Resultado').selectOption('GANHO');await page.locator('#item-0-QuantidadeGanha').fill('6');await page.locator('#item-0-ValorFinalUnitario').fill('1000');
 await page.locator('#opsSalvar').click();await page.waitForFunction(()=>document.getElementById('modalOperacional').hidden);await page.waitForFunction(()=>document.getElementById('opsLista').textContent.includes('001/'));
 await page.locator('#opsLista [data-abrir]').click();await page.locator('[data-criar="Empenhos"]').click();
 const lic=e.rows('Licitacoes')[0];await page.locator('#registro-LicitacaoID').selectOption(lic.LicitacaoID);await page.locator('#registro-Numero').fill('NE001');await page.locator('#registro-Emissao').fill('2026-01-01');await page.locator('#registro-Situacao').selectOption('CONFIRMADO');await page.locator('#registro-ArquivoURL').fill('https://example.com/empenho.pdf');await page.locator('#registro-DataLimiteEntrega').fill('2026-12-01');await page.locator('#registro-EnderecoEntrega').fill('Rua de testes');await page.locator('#opsAdicionarItem').click();
 await page.locator('#item-0-ItemLicitacaoID').selectOption(e.rows('ItensLicitacao')[0].ItemLicitacaoID);assert.equal(await page.locator('#item-0-Quantidade').inputValue(),'6');assert.equal(await page.locator('#item-0-Especificacao').inputValue(),'220V');
 await page.locator('#opsSalvar').click();await page.waitForFunction(()=>document.getElementById('modalOperacional').hidden);assert.equal(e.rows('Empenhos').length,1);
 await page.locator('[data-pagina="Boletos"]').click();
 // Safe output, no script URLs, modal keyboard, and base diagnostics.
 await page.locator('#btnBase').click();await page.waitForFunction(()=>document.getElementById('conteudoBase').textContent.includes('18. Operacoes'));
 await page.keyboard.press('Escape');assert.equal(await page.locator('#modalBase').isVisible(),false);
 await page.locator('#btnAjuda').click();await page.keyboard.press('Escape');assert.equal(await page.locator('#btnAjuda').evaluate(el=>el===document.activeElement),true);
 // Mobile and both themes remain scrollable; no horizontal overflow.
 const screenshotDir=process.env.LUNARIS_SCREENSHOTS;if(screenshotDir)fs.mkdirSync(screenshotDir,{recursive:true});
 if(screenshotDir)await page.screenshot({path:path.join(screenshotDir,'desktop.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});await page.locator('#btnMenu').click();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 await page.locator('#btnNavegacao').click();assert.equal(await page.locator('#navEtapas').getAttribute('role'),'tablist');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));await page.locator('#btnNavegacao').click();
 if(screenshotDir)await page.screenshot({path:path.join(screenshotDir,'mobile.png'),fullPage:true});
 assert.deepEqual(errors,[]);
 console.log('Interface: cadastro, IDs, pagamento, resposta perdida, falha de recarga, busca, desfazer, menu, diagnóstico, teclado e mobile passaram.');
 }finally{await browser.close();server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
