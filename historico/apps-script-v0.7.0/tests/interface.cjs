/** Verificação da interface em Chromium, com dados sintéticos e backend simulado. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),http=require('node:http');
const {chromium}=require('playwright');const {ambiente}=require('./servicos-simulados.cjs');
/** Auditoria: Executa roteiro de interface em Chromium contra serviços sintéticos; fecha navegador/servidor em falha. */
async function main(){
 const e=ambiente();e.prepare();
 let html=fs.readFileSync(path.join(__dirname,'../appsscript/Index.html'),'utf8');
 html=html.replace(/<\?!= include_\('([^']+)'\) \?>/g,(_,name)=>fs.readFileSync(path.join(__dirname,'../appsscript',name+'.html'),'utf8'));
 const server=http.createServer((req,res)=>{res.setHeader('content-type','text/html;charset=utf-8');res.end(html);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try { browser=await chromium.launch({headless:true,executablePath:process.env.LUNARIS_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']}); }
 catch(error) { server.close(); throw error; }
 try{
 const context=await browser.newContext({viewport:{width:1280,height:900}}),page=await context.newPage();
 const errors=[];page.on('pageerror',err=>errors.push(err.stack||err.message));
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
    /** Auditoria: Simula handlers de google.script.run com resolução/rejeição assíncronas. */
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
 assert.equal(await page.locator('#menuProcesso button:disabled').count(),0);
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
 // Auditoria: a busca agora é comum às listas; limpar antes de conferir todos os abertos.
 await page.locator('#limparBusca').click();
 // Supplier ID select, new attachment, and complete registration.
 await page.locator('#btnNovo').click();await page.locator('#selFornecedor').selectOption(e.rows('Fornecedores')[0].FornecedorID);
 await page.locator('#inpValor').fill('99000');await page.locator('#inpVencimento').fill('2026-10-20');
 await page.locator('#inpArquivo').setInputFiles({name:'novo.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 synthetic')});
 // Auditoria: ajuda em cima do cadastro conserva campo/anexo e ESC não fecha o formulário.
 const callsBeforeHelp=calls.length;
 await page.locator('#modalCadastro [data-gradip-help-open]').click();
 await page.locator('#ajudaBusca').fill('RÉTENÇÃO');assert.ok(Number((await page.locator('#ajudaBuscaStatus').textContent()).split(' ')[0])>0);
 await page.keyboard.press('Escape');assert.equal(await page.locator('#modalCadastro').isVisible(),true);
 assert.equal(await page.locator('#inpValor').inputValue(),'990,00');assert.equal(await page.locator('#nomeArquivoEscolhido').textContent(),'novo.pdf');
 assert.equal(calls.length,callsBeforeHelp);
 await page.locator('#btnSalvar').click();await page.waitForFunction(()=>document.getElementById('modalCadastro').hidden);
 assert.equal(e.files.length,1);assert.deepEqual(Buffer.from(e.files[0].bytes),Buffer.from('%PDF-1.4 synthetic'));assert.equal(e.api.obterDados().boletos.length,5);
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
 // Auditoria: percurso restante em DOM real com serviços simulados; não acessa Google/banco.
 const emp=e.rows('Empenhos')[0];
 await page.locator('[data-pagina="Compras"]').click();await page.locator('#opsNovo').click();
 await page.locator('#registro-EmpenhoID option[value="'+emp.EmpenhoID+'"]').waitFor({state:'attached'});await page.locator('#registro-EmpenhoID').selectOption(emp.EmpenhoID);
 await page.locator('#registro-FornecedorID').selectOption(e.rows('Fornecedores')[0].FornecedorID);await page.locator('#registro-DataCompra').fill('2026-01-02');await page.locator('#registro-CondicaoPagamento').fill('Boleto');await page.locator('#registro-Situacao').selectOption('CONFIRMADA');
 await page.locator('#opsAdicionarItem').click();await page.locator('#item-0-ItemEmpenhoID').selectOption(e.rows('ItensEmpenho')[0].ItemEmpenhoID);await page.locator('#item-0-ValorUnitario').fill('700');
 await page.locator('#opsSalvar').click();await page.waitForFunction(()=>document.getElementById('modalOperacional').hidden);
 await page.locator('[data-pagina="NotasFiscais"]').click();await page.locator('#opsNovo').click();await page.locator('#registro-EmpenhoID').selectOption(emp.EmpenhoID);await page.locator('#registro-Numero').fill('001');await page.locator('#registro-Emissao').fill('2026-01-03');await page.locator('#registro-Situacao').selectOption('EMITIDA');await page.locator('#registro-ArquivoPDFURL').fill('https://example.com/nf.pdf');await page.locator('#registro-ValorDocumento').fill('6000');
 await page.locator('#opsAdicionarItem').click();await page.locator('#item-0-ItemEmpenhoID').selectOption(e.rows('ItensEmpenho')[0].ItemEmpenhoID);await page.locator('#opsAdicionarParcela').click();await page.locator('#parcela-0-Vencimento').fill('2026-12-01');
 await page.locator('#opsSalvar').click();await page.waitForFunction(()=>document.getElementById('modalOperacional').hidden);
 await page.locator('[data-pagina="Envios"]').click();await page.locator('#opsNovo').click();await page.locator('#registro-EmpenhoID').selectOption(emp.EmpenhoID);await page.locator('#registro-Situacao').selectOption('ENTREGUE');await page.locator('#registro-DataDespacho').fill('2026-01-04');await page.locator('#registro-DataEntrega').fill('2026-01-05');await page.locator('#opsAdicionarItem').click();await page.locator('#item-0-ItemCompraID').selectOption(e.rows('ItensCompra')[0].ItemCompraID);await page.locator('#item-0-QuantidadeAceita').fill('6');
 await page.locator('#opsSalvar').click();await page.waitForFunction(()=>document.getElementById('modalOperacional').hidden);
 await page.locator('[data-pagina="Recebimentos"]').click();await page.locator('#finLista [data-fin-conta]').waitFor();await page.locator('#finLista [data-fin-conta]').click();await page.locator('[data-fin-acao="RECEBIMENTO"]').click();await page.locator('#finCampo-DataCredito').fill('2026-01-10');await page.locator('#finCampo-ValorRecebido').fill('2000');await page.locator('#finSalvar').click();await page.waitForFunction(()=>document.getElementById('modalFinanceiro').hidden);
 await page.waitForFunction(()=>document.getElementById('finLista').textContent.includes('4.000,00'));
 await page.locator('#finLista [data-fin-conta]').click();await page.locator('[data-fin-acao="RECEBIMENTO"]').click();await page.locator('#finCampo-DataCredito').fill('2026-01-11');await page.locator('#finCampo-ValorRecebido').fill('3800');await page.locator('#finCampo-RetencaoConfirmada').fill('200');await page.locator('#finSalvar').click();await page.waitForFunction(()=>document.getElementById('modalFinanceiro').hidden);
 await page.locator('#finFiltro').selectOption('QUITADA');await page.locator('#finLista [data-fin-conta]').waitFor();await page.locator('#finLista [data-fin-conta]').click();
 const original=e.rows('Recebimentos').find(r=>r.ValorRecebido===2000);
 await page.locator('[data-fin-estornar="'+original.RecebimentoID+'"]').click();await page.locator('#finCampo-Motivo').fill('Correção sintética');await page.locator('#finSalvar').click();await page.waitForFunction(()=>document.getElementById('modalFinanceiro').hidden);
 await page.locator('#finFiltro').selectOption('ABERTAS');await page.waitForFunction(()=>document.getElementById('finLista').textContent.includes('2.000,00'));await page.locator('#finLista [data-fin-conta]').click();await page.locator('[data-fin-acao="RECEBIMENTO"]').click();await page.locator('#finCampo-DataCredito').fill('2026-01-12');await page.locator('#finCampo-ValorRecebido').fill('2000');await page.locator('#finSalvar').click();await page.waitForFunction(()=>document.getElementById('modalFinanceiro').hidden);
 await page.locator('[data-pagina="VisaoGeral"]').click();await page.locator('#geralProcessos [data-fin-processo]:enabled').waitFor();await page.locator('#geralProcessos [data-fin-processo]').click();await page.locator('#finCampo-Motivo').fill('Entrega e créditos conferidos');await page.locator('#finSalvar').click();await page.waitForFunction(()=>document.getElementById('modalFinanceiro').hidden);assert.ok(e.rows('Licitacoes')[0].EncerradaEm);
 assert.equal(e.rows('Recebimentos').length,4);assert.equal(e.rows('Recebimentos').filter(r=>r.TipoMovimento==='ESTORNO').length,1);
 await page.locator('[data-pagina="Boletos"]').click();
 // Safe output, no script URLs, modal keyboard, and base diagnostics.
 await page.locator('#btnBase').click();await page.waitForFunction(()=>document.getElementById('conteudoBase').textContent.includes('19. Operacoes'));
 await page.keyboard.press('Escape');assert.equal(await page.locator('#modalBase').isVisible(),false);
 // Auditoria: central global, busca, FAQ e navegação sem RPC; referência de foco é preservada.
 const helpCalls=calls.length;await page.locator('#btnAjuda').click();
 await page.locator('#ajudaBusca').fill('voltagem');assert.ok(Number((await page.locator('#ajudaBuscaStatus').textContent()).split(' ')[0])>0);
 await page.locator('.lunarisAjudaNav [data-gradip-help-target="ajuda-faq"]').click();
 const faq=page.locator('[data-gradip-help-faq-toggle]').first();await faq.click();assert.equal(await faq.getAttribute('aria-expanded'),'true');
 await page.keyboard.press('Escape');assert.equal(await page.locator('#btnAjuda').evaluate(el=>el===document.activeElement),true);assert.equal(calls.length,helpCalls);
 // Mobile and both themes remain scrollable; no horizontal overflow.
 const screenshotDir=process.env.LUNARIS_SCREENSHOTS;if(screenshotDir)fs.mkdirSync(screenshotDir,{recursive:true});
 if(screenshotDir)await page.screenshot({path:path.join(screenshotDir,'desktop.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});await page.locator('#btnMenu').click();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 await page.locator('#btnNavegacao').click();assert.equal(await page.locator('#navEtapas').getAttribute('role'),'tablist');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));await page.locator('#btnNavegacao').click();
 if(screenshotDir)await page.screenshot({path:path.join(screenshotDir,'mobile.png'),fullPage:true});
 // Auditoria: conferência da ajuda nos temas e larguras prescritos pelo GRADIP; não é Google real.
 for(const width of [360,390,480,768,1280]){
  await page.setViewportSize({width,height:900});
  for(const theme of ['light','dark']){
   await page.evaluate(t=>window.GradipTheme.setPreference(t),theme);
   await page.locator('#btnAjuda').click();await page.locator('.lunarisAjudaNav [data-gradip-help-target="ajuda-recebimentos"]').click();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.ok(await page.locator('[data-gradip-help-dialog]').evaluate(el=>el.scrollWidth<=el.clientWidth));
   if(screenshotDir)await page.screenshot({path:path.join(screenshotDir,'ajuda-'+width+'-'+theme+'.png'),fullPage:true});
   await page.keyboard.press('Escape');
  }
 }
 assert.deepEqual(errors,[]);
 console.log('Interface: percurso completo, crédito parcial/retenção/estorno/encerramento, boletos, respostas incertas, navegação, diagnóstico, central de ajuda, rascunho/anexo, teclado, temas e mobile passaram.');
 }finally{await browser.close();server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});

