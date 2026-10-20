/** Auditoria: Percurso completo das contas mensais no Chromium, usando somente Sheets/Drive/Mail sintéticos. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{ambiente}=require('./servicos-simulados.cjs');
/** Exercita cadastro sem arquivo, regra, ajuda, totais, edição, comprovante, baixa e encerramento. */
async function main(){
 const e=ambiente({cells:[['Fornecedor','Valor','Vencimento','Pago','Arquivo','Pago em']]});e.prepare();e.api.hoje_=()=> '2026-10-20';
 const html=fs.readFileSync(path.join(__dirname,'../appsscript/Index.html'),'utf8').replace(/<\?!= include_\('([^']+)'\) \?>/g,(_,n)=>fs.readFileSync(path.join(__dirname,'../appsscript',n+'.html'),'utf8'));
 const server=http.createServer((req,res)=>{res.setHeader('content-type','text/html;charset=utf-8');res.end(html);});await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.LUNARIS_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];page.on('pageerror',err=>errors.push(err.message));let perderResposta=false;
  await page.exposeFunction('__callApp',async(n,d)=>{const r=e.api[n](d);if(n==='alterarContaRecorrente'&&perderResposta){perderResposta=false;throw Error('Resposta perdida após salvar');}return r;});
  await page.addInitScript(()=>{
   /** Ponte RPC mantém validação e persistência de produção, trocando somente o transporte. */
   function runner(ok,bad){return new Proxy({},{get(_,n){if(n==='withSuccessHandler')return fn=>runner(fn,bad);if(n==='withFailureHandler')return fn=>runner(ok,fn);return d=>window.__callApp(n,d).then(ok,bad);}});}
   window.google={script:{run:runner(()=>{},()=>{})}};
  });
  await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>!document.getElementById('btnNovo').disabled);
  await page.locator('#btnNovo').click();await page.locator('#selTipoBoleto').selectOption('DIVERSO');await page.locator('#inpBeneficiario').fill('Internet da loja');await page.locator('#selCategoriaDespesa').selectOption('INTERNET');await page.locator('#inpDescricaoBoleto').fill('Plano mensal da loja');await page.locator('#inpValor').fill('12990');await page.locator('#inpVencimento').fill('2026-10-31');await page.locator('#inpRecorrente').check();
  assert.equal(await page.locator('#inpDiaRecorrencia').inputValue(),'31');assert.match(await page.locator('#rotuloArquivo').textContent(),/opcional/);assert.equal(await page.locator('#inpArquivo').inputValue(),'');
  await page.locator('#modalCadastro [data-gradip-help-open]').click();await page.keyboard.press('Escape');assert.equal(await page.locator('#inpRecorrente').isChecked(),true);assert.equal(await page.locator('#inpValor').inputValue(),'129,90');
  await page.locator('#selTipoBoleto').selectOption('FORNECEDOR');await page.locator('#selTipoBoleto').selectOption('DIVERSO');assert.equal(await page.locator('#inpRecorrente').isChecked(),true);
  const dir=process.env.LUNARIS_SCREENSHOTS_DIR;
  for(const width of [390,768,1280])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.setAttribute('data-theme',t),theme);
   assert.ok(await page.locator('#modalCadastro .modalPainel').evaluate(n=>n.scrollWidth-n.clientWidth<=2));const box=await page.locator('#btnSalvar').boundingBox();assert.ok(box.y>=0&&box.y+box.height<=900);
   if(dir && [390,1280].includes(width)){fs.mkdirSync(dir,{recursive:true});await page.locator('#formCadastro .modalCorpo').evaluate(n=>{n.scrollTop=0;});await page.screenshot({path:path.join(dir,'cadastro-mensal-'+width+'-'+theme+'.png')});}
  }
  await page.locator('#btnSalvar').click();await page.waitForFunction(()=>document.getElementById('modalCadastro').hidden);await page.waitForFunction(()=>document.getElementById('contadorApagar').textContent==='12');assert.equal(e.files.length,0);assert.equal(e.rows('ContasRecorrentes').length,1);assert.match(await page.locator('#totalMes').textContent(),/129,90/);assert.match(await page.locator('#painel-apagar').textContent(),/Conta mensal/);
  await page.locator('#btnRecorrencias').click();await page.locator('[data-rec-valor]').click();await page.locator('#recValor').fill('150,00');await page.locator('#modalRecorrencias [data-gradip-help-open]').click();await page.keyboard.press('Escape');assert.equal(await page.locator('#recValor').inputValue(),'150,00');
  await page.locator('#recFechar').click();assert.equal(await page.locator('#recDescartar').isVisible(),true);await page.locator('#recContinuar').click();assert.equal(await page.locator('#recValor').inputValue(),'150,00');
  for(const width of [390,768,1280])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.setAttribute('data-theme',t),theme);assert.ok(await page.locator('#modalRecorrencias .modalPainel').evaluate(n=>n.scrollWidth-n.clientWidth<=2));const box=await page.locator('#recSalvar').boundingBox();assert.ok(box.y>=0&&box.y+box.height<=900);
   if(dir && [390,1280].includes(width))await page.screenshot({path:path.join(dir,'alterar-mensal-'+width+'-'+theme+'.png')});
  }
  perderResposta=true;await page.locator('#recSalvar').click();await page.waitForFunction(()=>document.getElementById('modalRecorrencias').hidden);await page.waitForFunction(()=>window.Lunaris.getEstado().recorrencias[0].valorCentavos===15000);assert.match(await page.locator('#totalMes').textContent(),/129,90/);
  const b=e.rows('Boletos').find(x=>x.Competencia==='2026-10');await page.locator('.cardBoleto[data-id="'+b.BoletoID+'"]').click();await page.locator('[data-acao="pedirPagar"]').click();await page.locator('#arquivoComprovanteBoleto').setInputFiles({name:'comprovante-internet.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF prova do mes')});await page.locator('[data-acao="confirmarPagar"]').click();await page.waitForFunction(()=>document.getElementById('modalDetalhe').hidden);await page.waitForFunction(()=>document.getElementById('contadorApagar').textContent==='11');assert.equal(e.files.length,1);assert.ok(e.files[0].name.includes(b.BoletoID));assert.match(await page.locator('#totalMes').textContent(),/0,00/);
  await page.locator('#btnRecorrencias').click();await page.locator('[data-rec-encerrar]').click();await page.locator('#recUltimo').fill('2026-11');await page.locator('#recSalvar').click();await page.waitForFunction(()=>document.getElementById('modalRecorrencias').hidden);await page.waitForFunction(()=>document.getElementById('contadorApagar').textContent==='1');assert.equal(e.rows('Boletos').filter(b=>b.Cancelado==='SIM').length,10);
  await page.locator('[data-pagina="VisaoGeral"]').click();await page.waitForFunction(()=>document.getElementById('geralIndicadores').textContent.includes('Compromissos'));assert.match(await page.locator('#geralIndicadores').textContent(),/129,90/);assert.match(await page.locator('#geralIndicadores').textContent(),/recorrentes:/);
  assert.equal(e.emails.length,0);assert.equal(e.triggers.length,0);assert.deepEqual(errors,[]);console.log('Chromium: recorrência sem boleto, rascunho/ajuda, 12 competências, total mensal, edição com resposta perdida, comprovante na baixa, encerramento, painel e 390/768/1280 claro/escuro aprovados.');
 }finally{if(browser)await browser.close();server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
