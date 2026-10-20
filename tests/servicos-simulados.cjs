/** Auditoria: Implementações mínimas de Sheets/Drive/Lock/Session para injetar falhas; não garantem comportamento de rede/quota do Google. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
/** Auditoria: Faixa simulada com leitura/escrita, fórmulas e interrupção injetável; sem rede real. */
class Range {
  constructor(sheet,r,c,n=1,m=1){Object.assign(this,{sheet,r,c,n,m});if(r+n-1>sheet.maxRows||c+m-1>sheet.maxCols)throw Error('Range fora da grade');}
  getValues(){return Array.from({length:this.n},(_,i)=>Array.from({length:this.m},(_,j)=>this.sheet.cells[this.r+i-1]?.[this.c+j-1] ?? ''));}
  getValue(){return this.getValues()[0][0];}
  getFormulas(){return this.getValues().map((row,i)=>row.map((v,j)=>typeof v==='string'&&v.startsWith('=')&&!this.sheet.literais[`${this.r+i}:${this.c+j}`]?v:''));}
  setValues(rows){
    if(rows.length!==this.n||rows.some(r=>r.length!==this.m))throw Error('Dimensões inválidas');
    this.sheet.env.hit('before-write',this.sheet.name,this.r,this.c,rows);
    rows.forEach((row,i)=>row.forEach((v,j)=>{
      this.sheet.cells[this.r+i-1] ||= [];
      // O apóstrofo de escape de entrada não faz parte do valor retornado pelo Sheets.
      this.sheet.literais[`${this.r+i}:${this.c+j}`]=typeof v==='string'&&v.startsWith("'");
      this.sheet.cells[this.r+i-1][this.c+j-1] = typeof v==='string'&&v.startsWith("'")?v.slice(1):v;
    }));
    this.sheet.env.writes++;
    this.sheet.env.hit('after-write',this.sheet.name,this.r,this.c,rows);
    return this;
  }
  setValue(v){return this.setValues([[v]]);}
  setNumberFormat(f){this.sheet.formats[`${this.r}:${this.c}:${this.n}:${this.m}`]=f;this.sheet.env.hit('format',this.sheet.name,this.r,this.c);return this;}
  setFontWeight(){return this;}
}
/** Auditoria: Grade em memória com as operações necessárias aos testes de preservação/planos. */
class Sheet {
  constructor(env,name,cells=[]){Object.assign(this,{env,name,cells,maxRows:1000,maxCols:26,formats:{},literais:{}});}
  getName(){return this.name;}
  getRange(...args){return new Range(this,...args);}
  getMaxRows(){return this.maxRows;}
  getMaxColumns(){return this.maxCols;}
  getLastRow(){let n=this.cells.length;while(n&&!(this.cells[n-1]||[]).some(v=>v!==''&&v!=null))n--;return n;}
  getLastColumn(){return Math.max(0,...this.cells.map(r=>{let n=r.length;while(n&&(r[n-1]===''||r[n-1]==null))n--;return n;}));}
  deleteRow(pos){this.env.hit('before-delete',this.name,pos);this.cells.splice(pos-1,1);this.maxRows--;this.env.hit('after-delete',this.name,pos);return this;}
  insertRowsAfter(pos,n){this.maxRows+=n;return this;}
  insertColumnsAfter(pos,n){this.maxCols+=n;return this;}
  setFrozenRows(n){this.frozen=n;return this;}
}
/** Auditoria: Monta serviços e planilha sintéticos com ganchos de falha antes/depois de cada efeito. */
function ambiente(options={}){
  const env={emails:[],triggers:[],quota:100,scriptID:'projeto-sintetico',writes:0,fail:null,files:[],identity:options.identity??'dono@example.com',effective:options.effective??'dono@example.com',locked:false,folderError:false};
  env.hit=(...args)=>{if(env.fail)env.fail(...args);};
  const legado=options.cells??[
    ['Fornecedor','Valor','Vencimento','Pago','Arquivo','Pago em'],
    ['Friopeças',3500.99,new Date('2026-10-05T15:00:00Z'),'NÃO','https://drive.google.com/file/d/antigo1/view',''],
    ['Friopeças',3500.99,new Date('2026-10-05T15:00:00Z'),'NÃO','https://drive.google.com/file/d/antigo2/view',''],
    ['Fornecedor Histórico',900,new Date('2026-09-01T15:00:00Z'),'SIM','https://drive.google.com/file/d/antigo3/view',''],
    [],
    ['Outro',1200,'31/12/2026','NÃO','https://drive.google.com/file/d/antigo4/view','']
  ];
  const ss={sheets:[new Sheet(env,'Boletos',structuredClone(legado)),new Sheet(env,'Fornecedores',structuredClone(options.suppliers??[['FORNECEDORES'],['Friopeças'],['Outro']]))],active:null,
    getSheetByName(n){return this.sheets.find(s=>s.name===n)||null;},getSheets(){return this.sheets.slice();},
    insertSheet(n){env.hit('insert-sheet',n);if(this.getSheetByName(n))throw Error('Aba duplicada');const s=new Sheet(env,n);this.sheets.push(s);return s;},
    getSpreadsheetTimeZone(){return options.timezone||'America/Sao_Paulo';},getSpreadsheetLocale(){return 'pt_BR';},
    getActiveSheet(){return this.active||this.sheets[0];},setActiveSheet(s){this.active=s;return s;},
    moveActiveSheet(p){this.sheets.splice(this.sheets.indexOf(this.active),1);this.sheets.splice(p-1,0,this.active);}
  };env.ss=ss;
  /** Auditoria: Simula formatação civil pelo fuso indicado usando Intl. */
  function formatDate(d,tz,f){
    const a=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(d).map(p=>[p.type,p.value]));
    return f.replace(/yyyy|MM|dd|HH|mm|ss/g,k=>({yyyy:a.year,MM:a.month,dd:a.day,HH:a.hour,mm:a.minute,ss:a.second}[k]));
  }
  /** Auditoria: Simula interpretação de data civil no fuso da base, conservando o dia. */
  function parseDate(s,tz){
    const desired=new Date(s.replace(' ','T')+'Z');
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(desired).map(p=>[p.type,p.value]));
    const atTZ=new Date(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`);
    return new Date(desired.getTime()+desired.getTime()-atTZ.getTime());
  }
  const blob=(bytes,type,name)=>({getBytes:()=>typeof bytes==='string'?Array.from(Buffer.from(bytes)):Array.from(bytes),type,name});
  // Auditoria: pastas/arquivos sintéticos preservam pais, nomes, lixeira e chaves para testar organização real.
  env.folders=new Map();env.legacyFiles=[];env.fileAccessError=false;
  /** Iterador mínimo usado pelos métodos de pais e arquivos do Drive. */
  function iterator(items){let i=0;return {hasNext:()=>i<items.length,next:()=>items[i++]};}
  /** Simula metadados e bytes de um arquivo, com movimentação externa por parentID/parents. */
  function fileRecord(id,name,bytes,type,parentID){
    return {id,name,bytes,type,parentID,trashed:false,
      getId(){return this.id;},getName(){return this.name;},isTrashed(){return this.trashed;},
      getParents(){return iterator((this.parents||[this.parentID]).filter(Boolean).map(folderById));},
      getUrl(){return 'https://drive.google.com/file/d/'+this.id+'/view';},
      getSize(){return this.bytes.length;},getMimeType(){return this.type;},getBlob(){return blob(this.bytes,this.type,this.name);}
    };
  }
  /** Resolve a pasta pelo ID; uploads ficam apenas no pai escolhido e não criam compartilhamento. */
  function folderById(id){
    if(env.folderError)throw Error('Sem permissão na pasta');
    if(!env.folders.has(id))env.folders.set(id,{id,trashed:false,getId(){return this.id;},isTrashed(){return this.trashed;},getName(){if(env.folderError)throw Error('Sem permissão na pasta');return 'Pasta '+this.id;},
      getFilesByName(n){return iterator(env.files.filter(f=>f.name===n&&f.parentID===this.id&&!f.trashed));},
      createFile(b){env.hit('before-file',this.id);const f=fileRecord('file'+env.files.length,b.name,b.getBytes(),b.type,this.id);env.files.push(f);env.hit('after-file',this.id);return f;}
    });
    return env.folders.get(id);
  }
  const primaryID='1ZLkl8g9P-tIO4lAgJeRshUnw8_kkR72D',folder=folderById(primaryID);
  legado.slice(1).forEach(row=>{const m=String(row[4]||'').match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/);if(m&&!env.legacyFiles.some(f=>f.id===m[1]))env.legacyFiles.push(fileRecord(m[1],'Boleto legado',Array.from(Buffer.from('%PDF legado')),'application/pdf',primaryID));});
  /** Acesso só a arquivos existentes; permissão e resourcekey são falhas explícitas. */
  function fileById(id,key){
    if(env.fileAccessError)throw Error('Sem permissão no arquivo');
    const f=[...env.files,...env.legacyFiles].find(f=>f.id===id);if(!f)throw Error('Arquivo não encontrado');
    if(f.requiredResourceKey&&f.requiredResourceKey!==key)throw Error('Chave de recurso necessária');return f;
  }
  // Auditoria: relógios/e-mails são objetos locais; toda tentativa de envio passa pelos ganchos de falha.
  const scriptApp={getScriptId:()=>env.scriptID,getProjectTriggers:()=>env.triggers.filter(t=>t.owner===env.effective),
    deleteTrigger(t){env.hit('delete-trigger',t);env.triggers=env.triggers.filter(x=>x!==t);},
    newTrigger(handler){let minutos;return {timeBased(){return this;},everyMinutes(n){minutos=n;return this;},create(){env.hit('create-trigger');const t={id:crypto.randomUUID(),owner:env.effective,handler,minutos,getHandlerFunction(){return this.handler;},getUniqueId(){return this.id;}};env.triggers.push(t);return t;}};}};
  const mailApp={getRemainingDailyQuota(){env.hit('email-quota');return env.quota;},sendEmail(msg){env.hit('before-email',msg);if(env.quota<1)throw Error('Cota esgotada');env.emails.push(structuredClone(msg));env.quota--;env.hit('after-email',msg);}};
  const ctx={Date,Intl,console,ScriptApp:scriptApp,MailApp:mailApp,Session:{getActiveUser:()=>({getEmail:()=>env.identity}),getEffectiveUser:()=>({getEmail:()=>env.effective})},
    SpreadsheetApp:{openById(){env.hit('open');return ss;},flush(){env.hit('flush');}},
    LockService:{getScriptLock(){return {waitLock(){env.hit('lock');if(env.locked)throw Error('Lock ocupado');env.locked=true;},releaseLock(){env.locked=false;}};}},
    DriveApp:{getFolderById:folderById,getFileById:id=>fileById(id),getFileByIdAndResourceKey:fileById},
    Utilities:{DigestAlgorithm:{SHA_256:'sha256'},computeDigest(a,s){return Array.from(crypto.createHash(a).update(typeof s==='string'?s:Buffer.from(s.map(x=>x&255))).digest()).map(x=>x>127?x-256:x);},
      getUuid:()=>crypto.randomUUID(),formatDate,parseDate,base64Decode:s=>Array.from(Buffer.from(s,'base64')),newBlob:blob}
  };
  vm.createContext(ctx);
  for(const f of ['Configuracao.gs','Esquema.gs','Utilitarios.gs','Inicializacao.gs','CatalogoOperacional.gs','FluxoOperacional.gs','ValidacaoFluxo.gs','Financeiro.gs','DocumentosEVinculos.gs','Operacoes.gs','Boletos.gs','Recorrencias.gs','Notificacoes.gs','PrecificacaoMotor.gs','Precificacao.gs','Codigo.gs'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../appsscript',f),'utf8'),ctx,{filename:f});
  env.run=(s)=>vm.runInContext(s,ctx);env.api=ctx;env.folder=folder;
  env.table=n=>n==='NotificacoesEnvios'?ctx.tabelaNotificacoes_(ss):ctx.tabela_(ss,n);env.rows=n=>ctx.linhas_(env.table(n));
  env.prepare=()=>{let r;for(let i=0;i<20;i++){r=ctx.prepararBase();if(r.pronta||r.estado!=='EM_ANDAMENTO'||r.erro)return r;}throw Error('Migração sem conclusão');};
  env.input=(id=crypto.randomUUID(),extra={})=>({operacaoID:id,fornecedor:'Friopeças',fornecedorID:env.rows('Fornecedores')[0].FornecedorID,valorCentavos:123450,vencimento:'2026-10-20',arquivo:{nome:'boleto.pdf',mimeType:'application/pdf',base64:Buffer.from('%PDF-1.4\nfixture').toString('base64')},...extra});
  env.payInput=(b,extra={})=>({operacaoID:crypto.randomUUID(),boletoID:b.id,versao:b.versao,revisao:b.revisao,dataPagamento:'2026-10-01',valorPagoCentavos:350099,comprovanteURL:'',...extra});
  return env;
}
module.exports={ambiente,Sheet};

