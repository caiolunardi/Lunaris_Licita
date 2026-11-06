/** Auditoria: contas diversas no Chromium, contra backend sintético; não acessa banco/Drive/Sheets reais. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{ambiente}=require('./servicos-simulados.cjs');
/** Cadastra uma conta por todos os controles reais, com anexo e espera de confirmação. */
async function cadastrar(page,categoria,beneficiario,descricao,valor){
 await page.locator('#btnNovo').click();await page.locator('#selTipoBoleto').selectOption('DIVERSO');
 await page.locator('#inpBeneficiario').fill(beneficiario);await page.locator('#selCategoriaDespesa').selectOption(categoria);await page.locator('#inpDescricaoBoleto').fill(descricao);
 await page.locator('#inpValor').fill(valor);await page.locator('#inpVencimento').fill('2026-10-20');
 await page.locator('#inpArquivo').setInputFiles({name:'conta.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 synthetic expense')});
}
 /** Percorre cadastro, filtros, busca, ajuda, pagamento/desfazer, indicadores e telas menores. */
async function main(){
 const e=ambiente();e.prepare();const fornecedoresAntes=JSON.stringify(e.rows('Fornecedores'));
 let html=fs.readFileSync(path.join(__dirname,'../appsscript/Index.html'),'utf8').replace(/<\?!= include_\('([^']+)'\) \?>/g,(_,n)=>fs.readFileSync(path.join(__dirname,'../appsscript',n+'.html'),'utf8'));
 const server=http.createServer((req,res)=>{res.setHeader('content-type','text/html;charset=utf-8');res.end(html);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.LUNARIS_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
  page.on('pageerror',err=>errors.push(err.stack||err.message));
  let perderRespostaObservacoes = false;
  // Auditoria: resposta perdida após salvar exercita consulta do mesmo pedido, sem repetir a edição.
  await page.exposeFunction('__callApp',async(name,dados)=>{const r=e.api[name](dados);if(name==='salvarObservacoesBoleto'&&perderRespostaObservacoes){perderRespostaObservacoes=false;throw Error('Resposta sintética perdida');}return r;});
  await page.addInitScript(()=>{
   /** Auditoria: ponte assíncrona preserva os handlers de sucesso/falha sem serviços reais. */
   function runner(ok,bad){return new Proxy({},{get(_,name){if(name==='withSuccessHandler')return fn=>runner(fn,bad);if(name==='withFailureHandler')return fn=>runner(ok,fn);return dados=>window.__callApp(name,dados).then(ok,bad);}});}
   window.google={script:{run:runner(()=>{},()=>{})}};
  });
  await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>!document.getElementById('btnNovo').disabled);
  await cadastrar(page,'ENERGIA','Enel','Energia da loja — outubro','30000');
  const notas='0019050095 0401448160 6906809350\nConferir energia de outubro.';
  await page.locator('#inpObservacoesBoleto').fill(notas);
  assert.equal(await page.locator('#campoFornecedor').isVisible(),false);assert.equal(await page.locator('#campoCompraBoleto').isVisible(),false);
  await page.locator('#selTipoBoleto').selectOption('FORNECEDOR');await page.locator('#selFornecedor').selectOption(e.rows('Fornecedores')[0].FornecedorID);
  await page.locator('#selTipoBoleto').selectOption('DIVERSO');assert.equal(await page.locator('#inpBeneficiario').inputValue(),'Enel');assert.equal(await page.locator('#selCategoriaDespesa').inputValue(),'ENERGIA');assert.equal(await page.locator('#nomeArquivoEscolhido').textContent(),'conta.pdf');assert.equal(await page.locator('#inpObservacoesBoleto').inputValue(),notas);
  await page.locator('#modalCadastro [data-gradip-help-open]').click();await page.keyboard.press('Escape');assert.equal(await page.locator('#modalCadastro').isVisible(),true);assert.equal(await page.locator('#inpValor').inputValue(),'300,00');
  const screenshotDir=process.env.LUNARIS_SCREENSHOTS;if(screenshotDir)fs.mkdirSync(screenshotDir,{recursive:true});
  if(screenshotDir){await page.locator('#formCadastro .modalCorpo').evaluate(el=>{el.scrollTop=0;});await page.screenshot({path:path.join(screenshotDir,'cadastro-outra-conta-desktop.png')});}
  await page.locator('#btnSalvar').click();await page.waitForFunction(()=>document.getElementById('modalCadastro').hidden);
  await cadastrar(page,'INTERNET','Operadora sintética','Internet da loja','12990');await page.locator('#btnSalvar').click();await page.waitForFunction(()=>document.getElementById('modalCadastro').hidden);
  await cadastrar(page,'ALUGUEL','Locador sintético','Aluguel da sala','180000');await page.locator('#btnSalvar').click();await page.waitForFunction(()=>document.getElementById('modalCadastro').hidden);
  assert.equal(JSON.stringify(e.rows('Fornecedores')),fornecedoresAntes);assert.equal(e.files.length,3);assert.equal(e.rows('Boletos').filter(b=>b.TipoBoleto==='DIVERSO').length,3);
  await page.waitForFunction(()=>document.getElementById('contadorApagar').textContent==='6');
  await page.locator('#filtroBoletosTipo').selectOption('DIVERSO');assert.equal(await page.locator('#contadorApagar').textContent(),'3');assert.equal((await page.locator('#totalMes').textContent()).replace(/\s/g,''),'R$2.229,90');
  await page.locator('#filtroBoletosCategoria').selectOption('ENERGIA');assert.equal(await page.locator('#contadorApagar').textContent(),'1');assert.equal((await page.locator('#totalMes').textContent()).replace(/\s/g,''),'R$300,00');
  await page.locator('#buscaPagos').fill('ÓUTÚBRO');await page.waitForFunction(()=>document.getElementById('resumoFiltrosBoletos').textContent.includes('busca aplicada'));assert.equal(await page.locator('#contadorApagar').textContent(),'1');assert.ok((await page.locator('#resumoFiltrosBoletos').textContent()).includes('busca aplicada'));
  await page.locator('#limparFiltrosBoletos').click();assert.equal(await page.locator('#contadorApagar').textContent(),'6');
  const conta=e.rows('Boletos').find(b=>b.TipoBoleto==='DIVERSO'&&b.CategoriaDespesa==='ENERGIA');
  assert.equal(conta.Observacoes,notas);
  await page.locator('#buscaPagos').fill('0019050095');await page.waitForFunction(()=>document.getElementById('contadorApagar').textContent==='1');await page.locator('#limparFiltrosBoletos').click();
  await page.locator('.cardBoleto[data-id="'+conta.BoletoID+'"]').click();assert.equal(await page.locator('#compraVinculo').count(),0);assert.ok((await page.locator('#corpoDetalhe').textContent()).includes('Energia'));
  assert.equal(await page.locator('.observacoesBoletoTexto').textContent(),notas);
  await page.getByRole('button',{name:'Editar observações',exact:true}).click();assert.equal(await page.locator('#editObservacoesBoleto').inputValue(),notas);
  await page.locator('#editObservacoesBoleto').fill('Rascunho não salvo');await page.keyboard.press('Escape');assert.equal(await page.locator('#modalDetalhe').isVisible(),true);
  await page.locator('#modalDetalhe [data-gradip-help-open]').click();await page.keyboard.press('Escape');assert.equal(await page.locator('#editObservacoesBoleto').inputValue(),'Rascunho não salvo');
  await page.locator('#fecharDetalhe').click();await page.getByRole('button',{name:'Continuar editando',exact:true}).click();assert.equal(await page.locator('#editObservacoesBoleto').inputValue(),'Rascunho não salvo');
  await page.getByRole('button',{name:'Cancelar',exact:true}).click();await page.getByRole('button',{name:'Descartar alterações',exact:true}).click();assert.equal(await page.locator('.observacoesBoletoTexto').textContent(),notas);
  await page.getByRole('button',{name:'Editar observações',exact:true}).click();
  const notasEditadas=notas+'\nCódigo com zero: 00012345678901234567890123456789012345678901234567';
  await page.locator('#editObservacoesBoleto').fill(notasEditadas);perderRespostaObservacoes=true;await page.getByRole('button',{name:'Salvar observações',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('modalDetalhe').hidden);assert.equal(e.rows('Boletos').find(b=>b.BoletoID===conta.BoletoID).Observacoes,notasEditadas);
  await page.waitForFunction(()=>!document.getElementById('btnNovo').disabled);await page.locator('.cardBoleto[data-id="'+conta.BoletoID+'"]').click();assert.equal(await page.locator('.observacoesBoletoTexto').textContent(),notasEditadas);
  await page.getByRole('button',{name:'Marcar como pago',exact:false}).click();await page.locator('#dataPagamento').fill('2026-10-01');await page.locator('#valorPagamento').fill('305,00');await page.getByRole('button',{name:'Sim, confirmar pagamento'}).click();await page.waitForFunction(()=>document.getElementById('modalDetalhe').hidden);
  await page.locator('#aba-pagos').click();await page.locator('#filtroBoletosTipo').selectOption('DIVERSO');await page.locator('#filtroBoletosCategoria').selectOption('ENERGIA');await page.waitForFunction(()=>document.getElementById('contadorPagos').textContent==='1');
  await page.locator('#listaPagos .cardBoleto').click();assert.ok((await page.locator('#corpoDetalhe').textContent()).includes('305,00'));
  await page.getByRole('button',{name:'Editar observações',exact:true}).click();await page.locator('#editObservacoesBoleto').fill(notasEditadas+'\nPago e conferido.');await page.getByRole('button',{name:'Salvar observações',exact:true}).click();await page.waitForFunction(()=>document.getElementById('modalDetalhe').hidden);
  assert.equal(e.rows('Boletos').find(b=>b.BoletoID===conta.BoletoID).Pago,'SIM');assert.equal(e.rows('Boletos').find(b=>b.BoletoID===conta.BoletoID).ValorPago,305);
  await page.locator('[data-pagina="VisaoGeral"]').click();await page.waitForFunction(()=>document.getElementById('geralIndicadores').textContent.includes('Outras contas:'));
  assert.ok((await page.locator('#geralIndicadores').textContent()).includes('305,00'));assert.equal(e.api.obterFinanceiro().painel.pagosDiversosPeriodoCentavos,30500);
  await page.locator('[data-pagina="Boletos"]').click();await page.locator('#listaPagos .cardBoleto').click();await page.getByRole('button',{name:'Desfazer pagamento',exact:true}).click();await page.getByRole('button',{name:'Sim, desfazer pagamento'}).click();await page.waitForFunction(()=>document.getElementById('modalDetalhe').hidden);
  await page.locator('#aba-apagar').click();await page.locator('#limparFiltrosBoletos').click();
  // Auditoria: as capturas aguardam o aviso transitório desaparecer, sem esconder controles.
  if(screenshotDir)await page.locator('#toast').waitFor({state:'hidden'});
  for(const width of [360,390,480,768,1280]){
   await page.setViewportSize({width,height:900});
   if(width<900 && await page.locator('#btnMenu').getAttribute('aria-expanded')==='true')await page.locator('#btnMenu').click();
   for(const theme of ['light','dark']){
    await page.evaluate(t=>window.GradipTheme.setPreference(t),theme);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width+' '+theme);
    await page.locator('#btnNovo').click();await page.locator('#selTipoBoleto').selectOption('DIVERSO');
    await page.locator('#inpBeneficiario').fill('Beneficiário com nome para verificar a tela');await page.locator('#selCategoriaDespesa').selectOption('ALUGUEL');
    assert.ok(await page.locator('#modalCadastro .modalPainel').evaluate(el=>el.scrollWidth<=el.clientWidth),'overflow modal '+width);
    // Auditoria: cabeçalho e ação cabem na janela mesmo com o formulário rolado até o fim.
    for(const control of ['#fecharCadastro','#btnSalvar'])assert.ok(await page.locator(control).evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;}),'controle fora da janela '+control+' '+width);
    await page.locator('#formCadastro .modalCorpo').evaluate(el=>{el.scrollTop=el.scrollHeight;});
    assert.ok(await page.locator('#fecharCadastro').evaluate(el=>el.getBoundingClientRect().top>=0),'fechar após rolagem '+width);
    assert.ok(await page.locator('#btnSalvar').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight),'salvar após rolagem '+width);
    await page.locator('#formCadastro .modalCorpo').evaluate(el=>{el.scrollTop=0;});
    if(screenshotDir && [390,1280].includes(width))await page.screenshot({path:path.join(screenshotDir,'cadastro-'+width+'-'+theme+'.png')});
    await page.locator('#fecharCadastro').click();await page.locator('#btnDescartar').click();
    await page.locator('.cardBoleto[data-id="'+conta.BoletoID+'"]').click();await page.getByRole('button',{name:'Editar observações',exact:true}).click();
    assert.ok(await page.locator('#modalDetalhe .modalPainel').evaluate(el=>el.scrollWidth<=el.clientWidth),'overflow notas '+width);
    assert.ok(await page.getByRole('button',{name:'Salvar observações',exact:true}).evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}),'salvar notas '+width);
    if(screenshotDir && width===390)await page.screenshot({path:path.join(screenshotDir,'observacoes-'+width+'-'+theme+'.png')});
    await page.locator('#fecharDetalhe').click();
    if(screenshotDir && [390,1280].includes(width))await page.screenshot({path:path.join(screenshotDir,'boletos-'+width+'-'+theme+'.png'),fullPage:true});
   }
  }
  assert.deepEqual(errors,[]);assert.equal(JSON.stringify(e.rows('Fornecedores')),fornecedoresAntes);
  console.log('Chromium: outras contas e observações, zeros/quebras, edição/descarte/ajuda/resposta perdida, filtros/busca, pagamento/desfazer, financeiro e cinco larguras/temas passaram.');
 }finally{if(browser)await browser.close();server.close();}
}
main().catch(err=>{console.error(err);process.exitCode=1;});
