#!/usr/bin/env node
// F11E R154 — escritas remotas AUTORIZADAS pelo gestor (mandato R154), executadas NA MAQUINA DO
// GESTOR com a sessao Wrangler ja autenticada, cada uma cercada por gates de leitura:
//
//   node tools/f11e/prod-r154.mjs ledger    --saida <dir> --pacote <dir-pacote> --metadados <backup-metadados.json>
//   node tools/f11e/prod-r154.mjs migrar    --saida <dir> --pacote <dir-pacote> --metadados <...> --referencia <esquema-ref.json>
//   node tools/f11e/prod-r154.mjs verificar --saida <dir> --referencia <esquema-ref.json>   (somente leitura)
//
// ledger : registra EXCLUSIVAMENTE a M015 em d1_migrations (reconciliar-ledger.sql do pacote, conferido
//          byte a byte). Nao reexecuta a M015 nem toca tabelas de aplicacao.
// migrar : `wrangler d1 migrations apply` oficial, somente se as pendentes forem exatamente M016-M018
//          com SHA-256 (conteudo canonico LF) igual ao pacote.
// Qualquer resposta inconclusiva => o estado e relido (ledger/inventario) antes de qualquer decisao;
// nenhum comando de escrita e repetido automaticamente. IDs reais so vao para o diretorio privado.
import {spawnSync} from "node:child_process";
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {createHash} from "node:crypto";
import {query,snapshot,PROD_NAME} from "./prod-readonly.mjs";
import {ledgerReconciliationSQL,EMPTY_TABLES} from "./lib/promotion.mjs";

export const M15="0015_financeiro_receitas_recorrentes_e_evidencias.sql";
export const PEND=["0016_f11_legado_staging.sql","0017_f11_lotes_retomaveis.sql","0018_f11d_intencoes_pendentes.sql"];
const WR=resolve("node_modules/wrangler/bin/wrangler.js");
const sha=b=>createHash("sha256").update(b).digest("hex");
export const canonSha=p=>sha(Buffer.from(readFileSync(p,"latin1").replace(/\r\n/g,"\n"),"latin1"));
const repo=()=>readdirSync("migrations").filter(n=>/^\d{4}_.*\.sql$/.test(n)).sort();
const flags={};for(let i=3;i<process.argv.length;i++){const a=process.argv[i];if(a.startsWith("--")){const n=process.argv[i+1];
 if(n&&!n.startsWith("--")){flags[a.slice(2)]=n;i++;}else flags[a.slice(2)]=true;}}
function wr(args){
 const r=spawnSync(process.execPath,[WR,...args],{encoding:"utf8",maxBuffer:64*1024*1024,
  env:{...process.env,WRANGLER_SEND_METRICS:"false",CI:"1"}});
 return {status:r.status,stdout:String(r.stdout||""),stderr:String(r.stderr||"")};
}
const clean=s=>String(s).replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,"<uuid>")
 .replace(/\b[0-9a-f]{32}\b/gi,"<id>").split("\n").filter(l=>l.trim()).slice(-25).join("\n").slice(0,3000);
function cfg(){
 const t=readFileSync("wrangler.jsonc","utf8");
 const m=/"database_name"\s*:\s*"([^"]+)"[\s\S]*?"database_id"\s*:\s*"([^"]+)"/.exec(t);
 return {d1Nome:m?.[1],d1Id:m?.[2]};
}
function identityOk(){
 const c=cfg();const r=wr(["d1","info",PROD_NAME,"--json"]);
 if(r.status!==0)return false;
 const info=JSON.parse(r.stdout.slice(r.stdout.search(/[\[{]/)));
 return c.d1Nome===PROD_NAME&&info.uuid===c.d1Id;
}
const ledger=()=>query("SELECT id,name,applied_at FROM d1_migrations ORDER BY id");
function backupValid(meta,marginMin=30){
 const until=Date.parse(meta.exportFim)+24*3600e3;
 return {validoAte:new Date(until).toISOString(),minutosRestantes:Math.floor((until-Date.now())/60000),
  ok:Date.now()<until-marginMin*60000};
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function invDiff(a,b,ignore=[]){
 return [...new Set([...Object.keys(a),...Object.keys(b)])].filter(t=>!ignore.includes(t)&&!same(a[t],b[t])).sort();
}
const schemaKey=xs=>JSON.stringify((xs||[]).map(o=>[o.type,o.name,o.sqlSha256]).sort());
const writeJson=(p,v)=>{writeFileSync(p,JSON.stringify(v,null,1));return p;};
function loadPkg(dir){
 const pkg=JSON.parse(readFileSync(join(dir,"pacote.json"),"utf8"));
 return pkg;
}
function companyState(empresa,tables){
 const parts=EMPTY_TABLES.filter(t=>tables.includes(t)).map(t=>"(SELECT COUNT(*) FROM \""+t+"\" WHERE empresa_id='"+empresa+"') AS "+t);
 const out={};
 for(let i=0;i<parts.length;i+=20)Object.assign(out,query("SELECT "+parts.slice(i,i+20).join(","))[0]||{});
 const ativa=query("SELECT ativo FROM empresas WHERE id='"+empresa+"'")[0]?.ativo;
 const ocupadas=Object.entries(out).filter(([,v])=>Number(v)!==0).map(([k])=>k);
 return {verificadas:Object.keys(out).length,ocupadas,ativa:Number(ativa)};
}
function integrity(){
 const r={};
 for(const [k,sql] of [["quickCheck","SELECT quick_check AS r FROM pragma_quick_check"],
  ["foreignKeyCheck","SELECT COUNT(*) AS n FROM pragma_foreign_key_check"]]){
  try{const x=query(sql);r[k]=k==="quickCheck"?x.map(o=>o.r):x[0].n;}catch(e){r[k]="indisponivel: "+String(e.message).slice(0,120);}
 }
 return r;
}

async function fLedger(dir){
 const ev={formato:"f11e-r154-ledger-1",inicio:new Date().toISOString(),checks:[]};
 const ck=(id,ok,d={})=>{ev.checks.push({id,ok,...d});if(!ok)throw Object.assign(Error("GATE_B_FALHOU "+id),{ev});};
 const pkgDir=resolve(flags.pacote),meta=JSON.parse(readFileSync(flags.metadados,"utf8"));
 try{
  const pkg=loadPkg(pkgDir);
  const sqlTxt=readFileSync(join(pkgDir,"reconciliar-ledger.sql"),"utf8").replace(/\r\n/g,"\n");
  const expected=ledgerReconciliationSQL([M15]);
  const stmts=sqlTxt.split("\n").filter(l=>l.trim()&&!l.trim().startsWith("--"));
  ck("B1_sql_conferido",sqlTxt===expected&&stmts.length===1&&/^INSERT INTO d1_migrations\(name\) SELECT '0015_financeiro_receitas_recorrentes_e_evidencias\.sql' WHERE NOT EXISTS \(SELECT 1 FROM d1_migrations WHERE name='0015_financeiro_receitas_recorrentes_e_evidencias\.sql'\);$/.test(stmts[0]),
   {linhasExecutaveis:stmts.length});
  ck("B2_pacote_declara_somente_m015",same(pkg.migrations?.reconciliacaoLedger?.migrations,[M15]));
  const m15pkg=(pkg.migrations.repositorio||[]).find(m=>m.name===M15)?.sha256;
  ck("B3_sha_m015",canonSha(join("migrations",M15))===m15pkg,{sha12:m15pkg?.slice(0,12)});
  const bv=backupValid(meta);ck("B4_backup_valido",bv.ok,bv);
  ck("B5_identidade_d1",identityOk());
  const L0=ledger();ev.ledgerInicial=L0.map(m=>m.name);
  ck("B6_ledger_m001_m014",same(L0.map(m=>m.name),repo().slice(0,14)),{registradas:L0.length});
  const S0=snapshot();ev.snapshotPre={coletadoEm:S0.coletadoEm,tabelas:S0.tabelas};
  const d0=invDiff(S0.inventario,meta.inventario.pos.tabelas);
  ck("B7_estado_igual_backup_r153",!d0.length&&schemaKey(S0.esquema)===schemaKey(meta.esquemaRemoto),{divergentes:d0});
  // ESCRITA AUTORIZADA (unica)
  const t0=Date.now();
  const r=wr(["d1","execute",PROD_NAME,"--remote","--json","--command",stmts[0]]);
  ev.execucao={codigoSaida:r.status,duracaoMs:Date.now()-t0,saida:clean(r.stdout)};
  // Sempre reler o estado (resposta pode ser inconclusiva)
  const L1=ledger();ev.ledgerFinal=L1.map(m=>m.name);
  ck("B8_exatamente_uma_nova_entrada_m015",L1.length===L0.length+1&&same(L1.slice(0,L0.length),L0)&&L1.at(-1).name===M15,
   {registradas:L1.length,codigoSaidaWrangler:r.status});
  ck("B9_sequencia_m001_m015",same(L1.map(m=>m.name),repo().slice(0,15)));
  const S1=snapshot();
  const d1=invDiff(S0.inventario,S1.inventario,["d1_migrations"]);
  ck("B10_dados_e_esquema_inalterados",!d1.length&&schemaKey(S0.esquema)===schemaKey(S1.esquema)&&
   S1.inventario.d1_migrations.linhas===S0.inventario.d1_migrations.linhas+1,{divergentes:d1});
  writeJson(join(dir,"snapshot-pos-b.json"),S1);
  ev.gate="R154_LEDGER_M015_RECONCILED_PASS";
 }catch(e){ev.gate="FALHOU";ev.erro=String(e.message).slice(0,300);}
 ev.fim=new Date().toISOString();
 writeJson(join(dir,"evidencia-b.json"),ev);
 console.log(JSON.stringify({GATE_B:ev.gate,checks:ev.checks.map(c=>c.id+":"+(c.ok?"OK":"FALHA")),
  ledgerInicial:ev.ledgerInicial?.length,ledgerFinal:ev.ledgerFinal?.length,execucao:ev.execucao?{codigoSaida:ev.execucao.codigoSaida,duracaoMs:ev.execucao.duracaoMs}:null,erro:ev.erro||null}));
 process.exitCode=ev.gate==="FALHOU"?3:0;
}

function refCompare(S,ref){
 const remote=(S.esquema||[]).filter(o=>o.name!=="d1_migrations");
 const k=o=>o.type+":"+o.name;
 const R=new Map(remote.map(o=>[k(o),o.sqlSha256])),L=new Map(ref.map(o=>[k(o),o.sqlSha256]));
 const soRemoto=[...R.keys()].filter(x=>!L.has(x)),soLocal=[...L.keys()].filter(x=>!R.has(x));
 const dif=[...R.keys()].filter(x=>L.has(x)&&L.get(x)!==R.get(x));
 return {ok:!soRemoto.length&&!soLocal.length&&!dif.length,objetos:R.size,referencia:L.size,soRemoto,soLocal,dif};
}
async function fMigrar(dir){
 const ev={formato:"f11e-r154-migrations-1",inicio:new Date().toISOString(),checks:[]};
 const ck=(id,ok,d={})=>{ev.checks.push({id,ok,...d});if(!ok)throw Error("GATE_C_FALHOU "+id);};
 const meta=JSON.parse(readFileSync(flags.metadados,"utf8"));
 const ref=JSON.parse(readFileSync(flags.referencia,"utf8"));
 try{
  const pkg=loadPkg(resolve(flags.pacote));
  const pend=pkg.migrations.pendentesEmProducao||[];
  ck("C1_pacote_pendentes_m016_m018",same(pend.map(m=>m.name),PEND));
  ck("C2_sha_m016_m018",PEND.every(n=>canonSha(join("migrations",n))===pend.find(m=>m.name===n).sha256),
   {sha12:pend.map(m=>m.sha256.slice(0,12))});
  ck("C3_identidade_d1",identityOk());
  const bv=backupValid(meta);ck("C4_backup_valido",bv.ok,bv);
  const L0=ledger();ev.ledgerInicial=L0.map(m=>m.name);
  const pendentesReais=repo().filter(n=>!L0.some(m=>m.name===n));
  ck("C5_exatamente_tres_pendentes",same(L0.map(m=>m.name),repo().slice(0,15))&&same(pendentesReais,PEND),{pendentesReais});
  const SB=JSON.parse(readFileSync(join(dir,"..","b-ledger","snapshot-pos-b.json"),"utf8"));
  const S0=snapshot();
  const d0=invDiff(S0.inventario,SB.inventario);
  ck("C6_sem_alteracao_desde_fase_b",!d0.length&&schemaKey(S0.esquema)===schemaKey(SB.esquema),{divergentes:d0});
  // ESCRITA AUTORIZADA: mecanismo oficial
  const t0=Date.now();
  const r=wr(["d1","migrations","apply",PROD_NAME,"--remote"]);
  ev.execucao={comando:"wrangler d1 migrations apply "+PROD_NAME+" --remote",codigoSaida:r.status,duracaoMs:Date.now()-t0,
   saida:clean(r.stdout+"\n"+r.stderr)};
  const L1=ledger();ev.ledgerFinal=L1.map(m=>m.name);
  ck("C7_ledger_m001_m018",same(L1.map(m=>m.name),repo().slice(0,18))&&same(L1.slice(0,L0.length),L0),
   {registradas:L1.length,codigoSaidaWrangler:r.status});
  const S1=snapshot();writeJson(join(dir,"snapshot-pos-c.json"),S1);
  const novas=Object.keys(S1.inventario).filter(t=>!(t in S0.inventario)).sort();
  ev.tabelasNovas=novas;
  const pre=invDiff(S0.inventario,Object.fromEntries(Object.entries(S1.inventario).filter(([t])=>t in S0.inventario)),["d1_migrations"]);
  ck("C8_dados_preexistentes_preservados",!pre.length,{tabelasPreexistentes:Object.keys(S0.inventario).length,divergentes:pre});
  const preSchema=S0.esquema.filter(o=>o.name!=="d1_migrations");
  const keep=new Set(preSchema.map(o=>o.type+":"+o.name+":"+o.sqlSha256));
  const lost=preSchema.filter(o=>!S1.esquema.some(x=>x.type===o.type&&x.name===o.name&&x.sqlSha256===o.sqlSha256)).map(o=>o.name);
  ck("C9_esquema_preexistente_intacto",!lost.length,{alterados:lost});
  const cmp=refCompare(S1,ref);ev.comparacaoEsquema=cmp;
  ck("C10_esquema_igual_homologado_m001_m018",cmp.ok,{objetos:cmp.objetos,referencia:cmp.referencia,
   soRemoto:cmp.soRemoto.slice(0,8),soLocal:cmp.soLocal.slice(0,8),dif:cmp.dif.slice(0,8)});
  const vazias=novas.filter(t=>S1.inventario[t].linhas!==0);
  ck("C11_estruturas_f11_vazias",novas.length>0&&!vazias.length,{novas:novas.length,naoVazias:vazias});
  const integ=integrity();ev.integridade=integ;
  ck("C12_integridade_fk",(!Array.isArray(integ.quickCheck)||same(integ.quickCheck,["ok"]))&&
   (typeof integ.foreignKeyCheck!=="number"||integ.foreignKeyCheck===0)&&
   (Array.isArray(integ.quickCheck)||typeof integ.foreignKeyCheck==="number"),integ);
  const cs=companyState(meta.empresa,Object.keys(S1.inventario));ev.empresa=cs;
  ck("C13_empresa_ativa_e_vazia",cs.ativa===1&&!cs.ocupadas.length&&cs.verificadas===EMPTY_TABLES.length,cs);
  ev.gate="R154_M016_M018_APPLIED_PASS";
 }catch(e){ev.gate="FALHOU";ev.erro=String(e.message).slice(0,300);}
 ev.fim=new Date().toISOString();
 writeJson(join(dir,"evidencia-c.json"),ev);
 console.log(JSON.stringify({GATE_C:ev.gate,checks:ev.checks.map(c=>c.id+":"+(c.ok?"OK":"FALHA")),
  ledgerInicial:ev.ledgerInicial?.length,ledgerFinal:ev.ledgerFinal?.length,tabelasNovas:ev.tabelasNovas?.length,
  execucao:ev.execucao?{codigoSaida:ev.execucao.codigoSaida,duracaoMs:ev.execucao.duracaoMs}:null,integridade:ev.integridade||null,erro:ev.erro||null}));
 process.exitCode=ev.gate==="FALHOU"?3:0;
}
async function fVerificar(dir){
 const ev={formato:"f11e-r154-verificacao-1",inicio:new Date().toISOString(),checks:[]};
 const ck=(id,ok,d={})=>ev.checks.push({id,ok,...d});
 const ref=JSON.parse(readFileSync(flags.referencia,"utf8"));
 const meta=JSON.parse(readFileSync(flags.metadados,"utf8"));
 const L=ledger();ck("F1_ledger_m001_m018",same(L.map(m=>m.name),repo().slice(0,18)),{registradas:L.length});
 const S=snapshot();writeJson(join(dir,"snapshot-f.json"),S);
 const cmp=refCompare(S,ref);ck("F2_esquema_homologado",cmp.ok,{objetos:cmp.objetos,referencia:cmp.referencia});
 const SC=existsSync(join(dir,"..","c-migrations","snapshot-pos-c.json"))?JSON.parse(readFileSync(join(dir,"..","c-migrations","snapshot-pos-c.json"),"utf8")):null;
 const d=SC?invDiff(SC.inventario,S.inventario):["sem-snapshot-c"];
 ck("F3_sem_alteracao_desde_fase_c",!d.length,{divergentes:d});
 const zero=[...new Set([...Object.keys(S.inventario).filter(t=>!(t in meta.inventario.pos.tabelas)),
  "lotes_migracao","migracao_referencias","migracao_itens"])].filter(t=>t in S.inventario).sort();
 const nz=zero.filter(t=>S.inventario[t].linhas!==0);
 ck("F4_nenhum_job_checkpoint_registro_documento",!nz.length,{tabelas:zero,naoVazias:nz});
 const cs=companyState(meta.empresa,Object.keys(S.inventario));ck("F5_empresa_ativa_e_vazia",cs.ativa===1&&!cs.ocupadas.length,cs);
 const legado=query("SELECT (SELECT COUNT(*) FROM eventos_auditoria WHERE origem_dado='LEGADO') AS eventos,"+
  "(SELECT COUNT(*) FROM operacoes WHERE origem_dado='LEGADO') AS operacoes,(SELECT COUNT(*) FROM notificacoes_envios) AS envios")[0];
 ck("F6_sem_legado_nem_notificacao_historica",Number(legado.eventos)===0&&Number(legado.operacoes)===0&&
  Number(legado.envios)===(meta.inventario.pos.tabelas.notificacoes_envios?.linhas??0),legado);
 ev.gate=ev.checks.every(c=>c.ok)?"PASS":"FALHOU";
 writeJson(join(dir,"evidencia-f.json"),ev);
 console.log(JSON.stringify({VERIFICACAO:ev.gate,checks:ev.checks.map(c=>c.id+":"+(c.ok?"OK":"FALHA"))}));
 process.exitCode=ev.gate==="PASS"?0:3;
}
const fase=process.argv[2];
if(/prod-r154\.mjs$/.test(process.argv[1]||"")){
 const dir=flags.saida&&resolve(flags.saida);
 const run={ledger:fLedger,migrar:fMigrar,verificar:fVerificar}[fase];
 if(!run||!dir)console.log("uso: ledger|migrar|verificar --saida <dir> ...");
 else{mkdirSync(dir,{recursive:true});run(dir).catch(e=>{console.error(String(e.message).slice(0,300));process.exitCode=1;});}
}
