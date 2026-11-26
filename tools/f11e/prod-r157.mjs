#!/usr/bin/env node
// R157 — conferencias SOMENTE LEITURA da producao, NA MAQUINA DO GESTOR (Wrangler autenticado + sessao Access).
//
//   node tools/f11e/prod-r157.mjs inventario --saida <dir-privado> --pacote <dir-pacote>
//   node tools/f11e/prod-r157.mjs comparar   --antes <inventario.json> --depois <inventario.json> --saida <dir>
//   node tools/f11e/prod-r157.mjs f8         --saida <dir-privado> --pacote <dir-pacote> --esperados <manifest.json R156>
//
// inventario: esquema + contagens + impressao digital por tabela (snapshot) e estado F11/financeiro (sqlState).
// f8: rotas OFICIAIS F8 (/files) com a sessao Access da operadora: capabilities, listagem paginada, detalhe e
// conteudo dos documentos; SHA-256/tamanho comparados com os PDFs preservados na R156. Nenhuma escrita: somente
// GET e SELECT (assertReadOnly). Os bytes baixados NAO sao gravados; IDs reais apenas no diretorio privado.
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {createHash} from "node:crypto";
import {query,snapshot} from "./prod-readonly.mjs";
import {call,sqlState,ORIGIN,OPERATOR} from "./prod-r156.mjs";

const flags={};for(let i=3;i<process.argv.length;i++){const a=process.argv[i];if(a.startsWith("--")){const n=process.argv[i+1];
 if(n&&!n.startsWith("--")){flags[a.slice(2)]=n;i++;}else flags[a.slice(2)]=true;}}
const writeJson=(p,v)=>{writeFileSync(p,JSON.stringify(v,null,1));return p;};
const sha=b=>createHash("sha256").update(b).digest("hex");
const IDRE=/^[A-Za-z0-9_-]{1,128}$/;
const lit=v=>{if(!IDRE.test(v))throw Error("F11E_LITERAL_INVALIDO");return "'"+v+"'";};
function pacote(){
 const p=JSON.parse(readFileSync(join(resolve(flags.pacote),"pacote.json"),"utf8"));
 if(!IDRE.test(p.destino?.empresaId||""))throw Error("F11E_EMPRESA_INVALIDA");
 return p;
}
function docState(c){
 const e=lit(c);
 return query("SELECT (SELECT COUNT(*) FROM documentos WHERE empresa_id="+e+") AS documentos,"+
  "(SELECT COUNT(*) FROM documento_versoes WHERE empresa_id="+e+") AS versoes,"+
  "(SELECT COUNT(*) FROM documento_versoes WHERE empresa_id="+e+" AND estado_integridade='VERIFICADO') AS versoesVerificadas,"+
  "(SELECT COUNT(*) FROM documento_localizacoes WHERE empresa_id="+e+" AND provedor='DRIVE' AND status='VERIFICADO') AS driveVerificadas,"+
  "(SELECT COUNT(*) FROM documento_localizacoes WHERE empresa_id="+e+" AND provedor<>'DRIVE') AS outrasLocalizacoes,"+
  "(SELECT COUNT(*) FROM documento_vinculos WHERE empresa_id="+e+" AND ativo=1) AS vinculosAtivos,"+
  "(SELECT COUNT(DISTINCT sha256) FROM documento_versoes WHERE empresa_id="+e+") AS shaDistintos,"+
  "(SELECT COUNT(DISTINCT drive_file_id) FROM documento_localizacoes WHERE empresa_id="+e+" AND provedor='DRIVE') AS driveIdsDistintos,"+
  "(SELECT COUNT(*) FROM operacoes WHERE empresa_id="+e+") AS operacoes,"+
  "(SELECT versao FROM f8_drive_conexoes WHERE empresa_id="+e+") AS conexaoVersao,"+
  "(SELECT pasta_id IS NOT NULL FROM f8_drive_conexoes WHERE empresa_id="+e+") AS pastaConfigurada")[0]||{};
}
async function inventario(dir){
 const k=pacote(),c=k.destino.empresaId;
 const snap=snapshot(),st=sqlState(c),docs=docState(c);
 const migr=query("SELECT COUNT(*) AS n,MAX(name) AS ultima FROM d1_migrations")[0];
 const linhas=Object.values(snap.inventario).reduce((a,t)=>a+Number(t.linhas??t.count??t.n??0),0);
 const out={formato:"lunaris-r157-inventario-1",coletadoEm:new Date().toISOString(),estado:st,documentos:docs,migrations:migr,...snap};
 const file=writeJson(join(dir,"inventario-"+out.coletadoEm.replace(/[-:]/g,"").replace(/\..*/,"Z")+".json"),out);
 console.log(JSON.stringify({INVENTARIO:"ok",arquivo:file,tabelas:snap.tabelas,linhas,migrations:migr.n,ultimaMigration:migr.ultima,
  empresaAtiva:st.ativo,job:st.estado,registros:st.registros,titulos:st.titulos,baixas:st.baixas,
  documentos:docs.documentos,driveVerificadas:docs.driveVerificadas,operacoes:docs.operacoes,
  impressao:sha(JSON.stringify(snap.inventario)).slice(0,16)}));
}
function comparar(dir){
 const a=JSON.parse(readFileSync(resolve(flags.antes),"utf8")),b=JSON.parse(readFileSync(resolve(flags.depois),"utf8"));
 const tabelas=[...new Set([...Object.keys(a.inventario),...Object.keys(b.inventario)])].sort();
 const dif=tabelas.filter(t=>JSON.stringify(a.inventario[t])!==JSON.stringify(b.inventario[t]));
 const esq=JSON.stringify(a.esquema)===JSON.stringify(b.esquema);
 const r={formato:"lunaris-r157-comparacao-1",antes:a.coletadoEm,depois:b.coletadoEm,tabelas:tabelas.length,
  tabelasDiferentes:dif,esquemaIgual:esq,estadoIgual:JSON.stringify(a.estado)===JSON.stringify(b.estado),
  documentosIguais:JSON.stringify(a.documentos)===JSON.stringify(b.documentos),migrationsIguais:JSON.stringify(a.migrations)===JSON.stringify(b.migrations)};
 r.identico=dif.length===0&&esq&&r.estadoIgual&&r.documentosIguais&&r.migrationsIguais;
 writeJson(join(dir,"comparacao-inventario.json"),r);
 console.log(JSON.stringify(r));process.exitCode=r.identico?0:3;
}
async function f8(dir){
 const k=pacote(),c=k.destino.empresaId,base="/api/v1/companies/"+c+"/files",ck=[];
 const ok=(id,pass,d={})=>{ck.push({id,ok:!!pass,...d});return pass;};
 const man=JSON.parse(readFileSync(resolve(flags.esperados),"utf8"));
 const esperados=new Map((man.itens||[]).filter(x=>x.sha256).map(x=>[x.sha256,x.bytes]));
 ok("F0_esperados_17",esperados.size===17,{esperados:esperados.size});
 const antes=docState(c),stAntes=sqlState(c);
 ok("F1_banco_17_documentos_drive",Number(antes.documentos)===17&&Number(antes.driveVerificadas)===17&&Number(antes.outrasLocalizacoes)===0&&
  Number(antes.shaDistintos)===17&&Number(antes.driveIdsDistintos)===17,{...antes,conexaoVersao:undefined});
 const sem=await call(base,{auth:false});ok("F2_sem_sessao_recusado",[302,401,403].includes(sem.status),{status:sem.status,destino:sem.location});
 const me=await call("/api/v1/me");ok("F3_sessao_operadora",me.status===200&&me.data?.user?.email===OPERATOR,{status:me.status});
 const cap=await call(base+"/capabilities");
 ok("F4_capabilities_prod_drive",cap.status===200&&cap.data?.mode==="prod_drive"&&cap.data?.driveEnabled===true&&cap.data?.folderConfigured===true&&cap.data?.r2Private===false,
  {status:cap.status,error:cap.error,mode:cap.data?.mode,writeEnabled:cap.data?.writeEnabled,maxFileBytes:cap.data?.maxFileBytes});
 const items=[];let after=null,erroLista=null;
 for(let i=0;i<10;i++){const r=await call(base+"?limit=50"+(after?"&after="+encodeURIComponent(after):""));
  if(r.status!==200){erroLista=r.status+" "+r.error;break;}items.push(...(r.data.items||[]));after=r.data.nextCursor;if(!after)break;}
 const ids=[...new Set(items.map(x=>x.id))];
 ok("F5_listagem_17_sem_duplicatas",!erroLista&&items.length===17&&ids.length===17,{itens:items.length,distintos:ids.length,erro:erroLista});
 const banco=query("SELECT d.id AS doc,v.sha256 AS sha,v.tamanho_bytes AS bytes FROM documentos d JOIN documento_versoes v ON v.id=d.versao_corrente_id AND v.empresa_id=d.empresa_id WHERE d.empresa_id="+lit(c));
 const porDoc=new Map(banco.map(r=>[r.doc,r]));
 ok("F6_listagem_igual_ao_banco",ids.every(i=>porDoc.has(i))&&porDoc.size===ids.length,{banco:porDoc.size});
 let det=0,vinc=0,vaz=0,cont=0,shaOk=0,tamOk=0,privado=0,anexo=0;const shaVisto=new Set(),falhas=[];
 for(const id of ids){
  const d=await call(base+"/"+id);
  if(d.status===200){det++;const txt=JSON.stringify(d.data);
   if(/googleapis|drive\.google|webViewLink|webContentLink/i.test(txt))vaz++;
   if(Array.isArray(d.data.owners)&&d.data.owners.length>=1)vinc++;}
  else falhas.push("detalhe "+d.status+" "+d.error);
  const t0=Date.now();
  const r=await fetch(ORIGIN+base+"/"+id+"/content",{headers:{cookie:"CF_Authorization="+process.env.F11E_ACCESS_COOKIE},redirect:"manual"});
  if(r.status===200){cont++;const b=new Uint8Array(await r.arrayBuffer()),h=sha(b),exp=porDoc.get(id);
   if(h===exp?.sha&&esperados.has(h)){shaOk++;shaVisto.add(h);}
   if(b.byteLength===Number(exp?.bytes)&&b.byteLength===Number(esperados.get(h)))tamOk++;
   if(/private/.test(r.headers.get("cache-control")||"")&&/no-store/.test(r.headers.get("cache-control")||""))privado++;
   if(/^attachment;/.test(r.headers.get("content-disposition")||""))anexo++;
  }else{let e=null;try{e=(await r.json()).error;}catch{}falhas.push("conteudo "+r.status+" "+e+" "+(Date.now()-t0)+"ms");}
 }
 ok("F7_detalhe_17",det===17&&vinc===17&&vaz===0,{detalhe:det,comVinculo:vinc,linksExpostos:vaz});
 ok("F8_conteudo_rota_oficial_17",cont===17,{conteudo:cont,falhas:falhas.slice(0,5)});
 ok("F9_sha256_17",shaOk===17&&shaVisto.size===17,{sha:shaOk,distintos:shaVisto.size});
 ok("F10_tamanho_17",tamOk===17,{tamanho:tamOk});
 ok("F11_resposta_privada",privado===17&&anexo===17,{cacheNoStore:privado,attachment:anexo});
 const inex=await call(base+"/doc-inexistente-r157");ok("F12_inexistente_404",inex.status===404,{status:inex.status});
 const lock=await call("/api/v1/companies/"+c+"/legacy-import-batch/progress");
 ok("F13_f11_encerrada",lock.status===503&&lock.error==="f11_production_routes_locked",{status:lock.status,error:lock.error});
 const depois=docState(c),stDepois=sqlState(c);
 ok("F14_sem_escrita",JSON.stringify(depois)===JSON.stringify(antes)&&JSON.stringify(stDepois)===JSON.stringify(stAntes),{});
 const r={formato:"lunaris-r157-f8-prod-1",executadoEm:new Date().toISOString(),checks:ck,
  resumo:{documentosNoApp:ids.length,sha:shaOk,tamanho:tamOk,conteudo:cont}};
 writeJson(join(dir,"f8-producao.json"),r);
 console.log(JSON.stringify({F8_PROD:ck.filter(x=>x.ok).length+"/"+ck.length,falhas:ck.filter(x=>!x.ok).map(x=>x.id),...r.resumo,
  writeEnabled:cap.data?.writeEnabled??null}));
 process.exitCode=ck.every(x=>x.ok)?0:3;
}
const fase=process.argv[2];
const dir=flags.saida&&resolve(flags.saida);
const run={inventario:()=>inventario(dir),comparar:()=>comparar(dir),f8:()=>f8(dir)}[fase];
if(!run||!dir)console.log("uso: inventario|comparar|f8 --saida <dir> (--pacote <dir-pacote> | --antes/--depois) [--esperados <manifest.json>]");
else{mkdirSync(dir,{recursive:true});Promise.resolve().then(run).catch(e=>{console.error(String(e?.message||e).slice(0,300));process.exitCode=1;});}
