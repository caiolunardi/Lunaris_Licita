/** Auditoria: Valida sintaxe, includes, elementos, esquema, JSON e links sem escrever na base ou executar o Web App. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {parse}=require('acorn');
const root=path.join(__dirname,'..'),app=path.join(root,'appsscript');
for(const name of fs.readdirSync(app)){
 const text=fs.readFileSync(path.join(app,name),'utf8');
 if(name.endsWith('.gs'))new vm.Script(text,{filename:name});
 // Auditoria: perfil sintático conservador do motor; não equivale à execução no runtime Google.
 if(name==='PrecificacaoMotor.gs')parse(text,{ecmaVersion:2019});
 // Auditoria: exigir documentação junto às funções declaradas, sem forçar comentários inválidos em JSON.
 if(name.endsWith('.gs')||name.endsWith('.html')){
  for(const m of text.matchAll(/^[ \t]*function\s+([\w$]+)\s*\(/gm)){
   const anterior=text.slice(0,m.index).trimEnd();assert.ok(anterior.endsWith('*/'),'Função sem comentário: '+name+':'+m[1]);
  }
 }
 if(name.endsWith('.html')){
  for(const match of text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)){
   new vm.Script(match[1],{filename:name});
   if(name==='PrecificacaoMotorCliente.html')parse(match[1],{ecmaVersion:2019});
  }
  for(const match of text.matchAll(/include_\('([^']+)'\)/g))assert.ok(fs.existsSync(path.join(app,match[1]+'.html')),'include ausente');
 }
}
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(app,'Esquema.gs'),'utf8'),ctx);const schema=vm.runInContext('ESQUEMA',ctx);
assert.equal(schema.length,20);assert.equal(new Set(schema.map(d=>d.nome)).size,20);assert.equal(schema.reduce((n,d)=>n+d.campos.length,0),338);
const dict=fs.readFileSync(path.join(root,'docs/MODELO_DE_DADOS.md'),'utf8');
for(const d of schema){
 const part=dict.split('### '+d.nome+'\n')[1].split('\n### ')[0].split('\n## ')[0];
 const fields=part.split('\n').filter(l=>l.startsWith('| ')&&!/^\| (Campo|---)/.test(l)).map(l=>l.split('|')[1].trim());
 assert.deepEqual(Array.from(d.campos),fields,'dicionário diferente em '+d.nome);
}
const html=fs.readFileSync(path.join(app,'Index.html'),'utf8'),script=fs.readFileSync(path.join(app,'Script.html'),'utf8');
const interfaceFluxo=fs.readFileSync(path.join(app,'InterfaceFluxo.html'),'utf8'),fluxo=fs.readFileSync(path.join(app,'Fluxo.html'),'utf8');
const interfaceFinanceiro=fs.readFileSync(path.join(app,'InterfaceFinanceiro.html'),'utf8'),financeiro=fs.readFileSync(path.join(app,'FinanceiroCliente.html'),'utf8');
const ajuda=fs.readFileSync(path.join(app,'LunarisAjuda.html'),'utf8'),ajudaUI=fs.readFileSync(path.join(app,'LunarisAjudaUI.html'),'utf8');
const calculadora=fs.readFileSync(path.join(app,'InterfaceCalculadora.html'),'utf8');
const notificacoes=fs.readFileSync(path.join(app,'InterfaceNotificacoes.html'),'utf8'),notificacoesUI=fs.readFileSync(path.join(app,'NotificacoesUI.html'),'utf8');
const interfaceRec=fs.readFileSync(path.join(app,'InterfaceRecorrencias.html'),'utf8'),recUI=fs.readFileSync(path.join(app,'RecorrenciasUI.html'),'utf8');
const ids=[...(html+interfaceRec+interfaceFluxo+interfaceFinanceiro+ajuda+calculadora+notificacoes).matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size,'ID HTML duplicado');
for(const m of (script+fluxo+financeiro+notificacoesUI+recUI).matchAll(/\$\(["']([^"']+)["']\)/g)){ if(m[1].startsWith('registro-'))continue; const combinado=html+interfaceRec+recUI+interfaceFluxo+interfaceFinanceiro+ajuda+script+fluxo+financeiro+ajudaUI+notificacoes+notificacoesUI;assert.ok(combinado.includes('id="'+m[1]+'"')||combinado.includes('id=\\"'+m[1]+'\\"'),'Elemento ausente: '+m[1]); }
// Auditoria: destinos semânticos e painéis FAQ precisam existir; abertura nunca aponta para ID técnico externo.
const ajudaCombinada=html+interfaceRec+interfaceFluxo+interfaceFinanceiro+ajuda+calculadora+notificacoes;
for(const m of ajudaCombinada.matchAll(/(?:data-gradip-help-(?:open|target)|aria-controls)="(ajuda-[^"]+)"/g))assert.ok(ids.includes(m[1]),'Destino de ajuda ausente: '+m[1]);
assert.ok(!/google\.script\.run|localStorage|fetch\(/.test(ajudaUI),'Mecanismo de ajuda deve ser local');
const manifest=JSON.parse(fs.readFileSync(path.join(app,'appsscript.json'),'utf8'));assert.equal(manifest.webapp.access,'MYSELF');assert.equal(manifest.webapp.executeAs,'USER_ACCESSING');
const docs=fs.readdirSync(path.join(root,'docs')).filter(n=>n.endsWith('.md')).map(n=>'docs/'+n).concat(['README.md','START_HERE.md','CHANGELOG.md']);
for(const file of docs){const text=fs.readFileSync(path.join(root,file),'utf8');for(const m of text.matchAll(/\]\(([^)]+)\)/g)){if(/^https?:|^#|^app:/.test(m[1]))continue;const target=m[1].split('#')[0];if(target)assert.ok(fs.existsSync(path.resolve(root,path.dirname(file),target)),file+': link local ausente '+m[1]);}}
console.log('Sintaxe, motor ES2019, includes, IDs HTML, manifesto, links locais e 20 tabelas/338 campos centrais e notificações conferidos.');

