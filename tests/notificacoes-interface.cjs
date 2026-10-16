/** Auditoria: formulário completo em Chromium e serviços simulados, sem e-mails/planilha reais. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{ambiente}=require('./servicos-simulados.cjs');
/** Percorre configuração, frequência, prévia, ajuda, envio em segundo plano e histórico nos dois visuais. */
async function main(){
 const e=ambiente({cells:[['Fornecedor','Valor','Vencimento','Pago','Arquivo','Pago em'],['Vencido',10,'2026-10-14','NÃO','https://example.com/boleto',''],['Hoje',20,'2026-10-15','NÃO','',''],['Futuro próximo',30,'2027-02-01','NÃO','',''],['Futuro distante',40,'2028-02-01','NÃO','','']]});e.prepare();e.api.agoraNotificacao_=()=>new Date('2026-10-15T10:00:00Z');
 let html=fs.readFileSync(path.join(__dirname,'../appsscript/Index.html'),'utf8');html=html.replace(/<\?!= include_\('([^']+)'\) \?>/g,(_,n)=>fs.readFileSync(path.join(__dirname,'../appsscript',n+'.html'),'utf8'));
 const server=http.createServer((req,res)=>{res.setHeader('content-type','text/html;charset=utf-8');res.end(html);});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;try{
  browser=await chromium.launch({headless:true,executablePath:process.env.LUNARIS_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.exposeFunction('__callApp',async(n,d)=>e.api[n](d));await page.addInitScript(()=>{
   /** Simula apenas transporte de RPC, mantendo validações/gravações verdadeiras do backend sintético. */
   function runner(ok,bad){return new Proxy({},{get(_,n){if(n==='withSuccessHandler')return fn=>runner(fn,bad);if(n==='withFailureHandler')return fn=>runner(ok,fn);return d=>window.__callApp(n,d).then(ok,bad);}});}
   window.google={script:{run:runner(()=>{},()=>{})}};
  });
  await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>!document.getElementById('btnNovo').disabled);
  await page.locator('#btnNotificacoes').click();await page.waitForFunction(()=>!document.getElementById('notCampos').disabled);
  assert.equal(await page.locator('#notHorarios input').count(),3);assert.equal(await page.locator('#notAtivo').isChecked(),false);assert.equal(await page.locator('#notProximos').inputValue(),'5');
  await page.locator('#notDestinatarios').fill('caixa@example.com\noutra@example.com');await page.locator('#notDias input[value="0"]').uncheck();await page.locator('#notHora0').fill('08:15');await page.locator('#notProximos').fill('1');
  await page.locator('#notQuantidade').fill('4');await page.locator('#notQuantidade').dispatchEvent('change');assert.equal(await page.locator('#notHorarios input').count(),4);assert.equal(await page.locator('#notHora0').inputValue(),'08:15');assert.equal(await page.locator('#notDias input[value="0"]').isChecked(),false);
  await page.locator('#modalNotificacoes [data-gradip-help-open]').click();await page.keyboard.press('Escape');assert.equal(await page.locator('#notDestinatarios').inputValue(),'caixa@example.com\noutra@example.com');assert.equal(await page.locator('#modalNotificacoes').isVisible(),true);assert.equal(await page.locator('#notProximos').inputValue(),'1');
  await page.keyboard.press('Escape');assert.equal(await page.locator('#modalNotificacoes').isVisible(),true);
  await page.locator('#notPrevia summary').click();await page.locator('#notCarregarPrevia').click();await page.waitForFunction(()=>document.getElementById('notPreviaTexto').textContent.includes('Vencidos'));
  for(const s of ['Vencidos','Vencem hoje','Próximos boletos a vencer'])assert.ok((await page.locator('#notPreviaTexto').textContent()).includes(s));assert.equal(e.emails.length,0);assert.match(await page.locator('#notPreviaTexto').textContent(),/Mostrando 1 de 2/);assert.ok(!(await page.locator('#notPreviaTexto').textContent()).includes('2028'));assert.equal(e.api.lerNotificacoes_(e.ss).cfg.quantidadeProximos,5);
  await page.locator('#notProximos').fill('2');await page.locator('#notCarregarPrevia').click();await page.waitForFunction(()=>document.getElementById('notPreviaTexto').textContent.includes('Mostrando 2 de 2'));
  await page.locator('#notQuantidade').fill('3');await page.locator('#notQuantidade').dispatchEvent('change');await page.locator('#notHora0').fill('08:00');await page.locator('#notAtivo').check();await page.locator('#notSalvar').click();await page.waitForFunction(()=>document.getElementById('notMensagem').textContent.startsWith('Lembretes ativos'));
  assert.equal(e.triggers.length,1);assert.equal(e.emails.length,0);assert.equal(e.api.lerNotificacoes_(e.ss).cfg.quantidadeProximos,2);await page.locator('#notCancelar').click();
  // Relógio dispara sem sessão de navegador; cada horário contém os três grupos.
  e.identity='';for(const iso of ['2026-10-15T11:02:00Z','2026-10-15T16:02:00Z','2026-10-15T21:02:00Z']){e.api.agoraNotificacao_=()=>new Date(iso);e.api.processarNotificacoesBoletos_({triggerUid:e.triggers[0].id});}
  assert.equal(e.emails.length,6);assert.ok(e.emails.every(m=>m.body.includes('2027')&&m.body.includes('2028')&&m.body.includes('vence em')));e.identity='dono@example.com';
  await page.locator('#btnNavegacao').click();await page.locator('#btnNotificacoes').click();await page.waitForFunction(()=>document.getElementById('notHistorico').textContent.includes('Enviado ao serviço'));
  await page.waitForFunction(()=>document.getElementById('toast').hidden);
  for(const width of [390,768,1280])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(theme=>document.documentElement.setAttribute('data-theme',theme),theme);
   const medidas=await page.locator('#modalNotificacoes .modalPainel').evaluate(n=>({largura:n.getBoundingClientRect().width,overflow:n.scrollWidth-n.clientWidth}));assert.ok(medidas.largura<=width);assert.ok(medidas.overflow<=2);
   const acao=await page.locator('#notSalvar').boundingBox();assert.ok(acao.y>=0 && acao.y+acao.height<=900,'Salvar precisa permanecer visível sem rolar o corpo');
   if(process.env.LUNARIS_SCREENSHOTS_DIR && [390,1280].includes(width)){fs.mkdirSync(process.env.LUNARIS_SCREENSHOTS_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.LUNARIS_SCREENSHOTS_DIR,'notificacoes-'+width+'-'+theme+'.png')});}
  }
  if(process.env.LUNARIS_SCREENSHOTS_DIR){const mail=await browser.newPage({viewport:{width:900,height:1000}});await mail.setContent(e.emails[0].htmlBody);assert.ok((await mail.textContent('body')).includes('Mostrando 2 de 2'));await mail.screenshot({path:path.join(process.env.LUNARIS_SCREENSHOTS_DIR,'email-proximos.png'),fullPage:true});await mail.close();}
  await page.locator('#notAtivo').uncheck();await page.locator('#notSalvar').click();await page.waitForFunction(()=>document.getElementById('notMensagem').textContent.startsWith('Lembretes pausados'));assert.equal(e.triggers.length,0);
  e.rows('Boletos').forEach(r=>e.api.atualizarCampos_(e.table('Boletos'),r._linha,{Pago:'SIM'}));await page.locator('#notPrevia summary').click();await page.locator('#notCarregarPrevia').click();await page.waitForFunction(()=>document.getElementById('notPreviaTexto').textContent.includes('Não há boletos em aberto'));assert.ok(!(await page.locator('#notPreviaTexto').textContent()).includes('R$ 0,00'));
  await page.locator('#notDestinatarios').fill('rascunho@example.com');await page.locator('#notFechar').click();assert.equal(await page.locator('#notDescartar').isVisible(),true);await page.locator('#notContinuar').click();assert.equal(await page.locator('#notDestinatarios').inputValue(),'rascunho@example.com');await page.locator('#notFechar').click();await page.locator('#notConfirmarDescarte').click();assert.equal(await page.locator('#modalNotificacoes').isVisible(),false);
  assert.deepEqual(errors,[]);console.log('Chromium: frequência/dias/horários/destinatários, quantidade de futuros salva e não salva, datas distantes, mensagem vazia curta, prévia, ajuda/rascunho, ativar/pausar, seis mensagens com três grupos, histórico, sidebar/abas e três larguras/temas aprovados.');
 }finally{if(browser)await browser.close();server.close();}
}
main().catch(err=>{console.error(err);process.exitCode=1;});
