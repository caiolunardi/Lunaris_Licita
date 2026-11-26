// R157 — ensaio LOCAL da F8 Google Drive sobre os METADADOS REAIS (copia descartavel do backup R156).
// Sem rede: o Worker produtivo (index.mjs) roda em Miniflare com o Google Drive SIMULADO servindo os
// bytes dos 17 PDFs ja verificados no volume (/dados/anexos/<sha>.pdf). Somente na copia descartavel:
// (1) a identidade Access da operadora e trocada pela local; (2) o RELEASE unico e reproduzido (como em
// producao, R156); (3) o refresh token selado da empresa e substituido por um selado com chave LOCAL
// (o selo real nunca e aberto). Backup, volume e producao nunca sao alterados; o diretorio e apagado.
import {mkdtempSync,rmSync,readFileSync,existsSync} from "node:fs";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {openLocal,createIdentity,findSqlite,ISSUER,SUBJECT,OPERATOR_EMAIL,DB_ID,ORIGIN} from "./local-d1.mjs";
import {createApi,releaseConfirmation} from "./protocol.mjs";
import {openProdLocal,fakeGoogle,localKey,sealLocal,LOCAL_REFRESH,sha256hex} from "./f8-prod-local.mjs";

const OWNER_COLUMNS=["licitacao_id","empenho_id","compra_id","envio_id","nota_fiscal_id","titulo_pagar_id","titulo_baixa_id",
 "conta_receber_id","recebimento_id","recorrencia_id","receita_regra_id","receita_lancamento_id","receita_evento_id"];
const PY=process.env.LICITA_PYTHON||"python3";
const py=(code,args)=>execFileSync(PY,["-B","-c",code,...args],{encoding:"utf8",maxBuffer:64*1024*1024});

export async function f8Rehearsal({backupSql,pkg,anexosDir,verificados,tmpRoot="/tmp",log=()=>{}}){
 const company=pkg.destino?.empresaId,fp=pkg.importacao.fingerprint,n=pkg.importacao.registros;
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(company||""))throw Error("F11E_PACOTE_SEM_EMPRESA");
 const dir=mkdtempSync(join(tmpRoot,"f11e-r157-ensaio-f8-"));
 const steps=[];const ok=(id,nome,pass,detalhe={})=>{steps.push({id,nome,status:pass?"PASS":"FAIL",detalhe});log(id,{pass,...detalhe});return pass;};
 let local=null;const resumo={};
 try{
  const identity=createIdentity();
  local=await openLocal({persist:dir,company,identity,approvedFingerprint:fp});
  await local.db.prepare("SELECT 1").first();await local.dispose();local=null;
  const file=findSqlite(dir).path;
  const restore=JSON.parse(py([
   "import sqlite3,sys,json","p,dump,iss,sub,mail=sys.argv[1:6]",
   "c=sqlite3.connect(p);c.execute('PRAGMA foreign_keys=OFF')",
   "c.executescript(open(dump,encoding='utf-8').read())",
   "o=c.execute('SELECT id FROM usuarios WHERE email_normalizado=?',(mail,)).fetchall()",
   "assert len(o)==1,'operadora_nao_unica'",
   "c.execute('UPDATE usuarios SET access_issuer=?,access_subject=? WHERE id=?',(iss,sub,o[0][0]))","c.commit()",
   "ic=c.execute('PRAGMA integrity_check').fetchone()[0]",
   "print(json.dumps({'integrity':ic}))"].join("\n"),[file,backupSql,ISSUER,SUBJECT,OPERATOR_EMAIL]));
  ok("E1","Backup R156 restaurado em D1 local descartavel (integridade ok)",restore.integrity==="ok",restore);
  local=await openLocal({persist:dir,company,identity,approvedFingerprint:fp});
  const api=createApi({dispatch:local.dispatch,origin:ORIGIN,company,auth:()=>({"cf-access-jwt-assertion":identity.token()})});
  const rel=await api.release(fp,releaseConfirmation(n));
  ok("E2","Estado pos-RELEASE reproduzido na copia (job LIBERADO, como em producao)",rel.status===200&&rel.data.job?.estado==="LIBERADO",{status:rel.status});
  await local.dispose();local=null;
  // Metadados F11D na copia e bytes locais por drive_file_id (conferidos por SHA-256).
  const meta=JSON.parse(py(["import sqlite3,sys,json","p,e=sys.argv[1:3]","c=sqlite3.connect(p)",
   "q=lambda s,*a:c.execute(s,a).fetchall()",
   "rows=q(\"SELECT d.id,v.id,v.sha256,v.tamanho_bytes,l.drive_file_id,l.status,v.estado_integridade,d.origem_dado FROM documentos d JOIN documento_versoes v ON v.id=d.versao_corrente_id JOIN documento_localizacoes l ON l.versao_id=v.id AND l.provedor='DRIVE' WHERE d.empresa_id=?\",e)",
   "con=q('SELECT pasta_id IS NOT NULL,length(refresh_ciphertext)>24 FROM f8_drive_conexoes WHERE empresa_id=?',e)",
   "ops=q('SELECT count(*) FROM operacoes WHERE empresa_id=?',e)[0][0]",
   "docs=q('SELECT count(*) FROM documentos WHERE empresa_id=?',e)[0][0]",
   "print(json.dumps({'rows':rows,'con':con,'ops':ops,'docs':docs}))"].join("\n"),[file,company]));
  const files=new Map();let bytesOk=0;
  for(const [,,sha,size,fid] of meta.rows){
   const p=join(anexosDir,sha+".pdf");if(!existsSync(p))continue;
   const b=readFileSync(p);if(sha256hex(b)===sha&&b.byteLength===size){files.set(fid,new Uint8Array(b));bytesOk++;}
  }
  const vset=new Set(verificados.map(v=>v.sha256));
  ok("E3","Metadados: 17 documentos DRIVE VERIFICADO, conexao Drive com pasta, bytes locais conferidos",
   meta.docs===17&&meta.rows.length===17&&meta.rows.every(r=>r[5]==="VERIFICADO"&&r[6]==="VERIFICADO")&&
   meta.con.length===1&&meta.con[0][0]===1&&bytesOk===17&&meta.rows.every(r=>vset.has(r[2])),
   {documentos:meta.docs,driveVerificados:meta.rows.length,conexao:meta.con.length,pasta:meta.con[0]?.[0]===1,bytesLocais:bytesOk,
    origem:[...new Set(meta.rows.map(r=>r[7]))]});
  // Abre o Worker PRODUTIVO sobre a copia; sela o refresh token com chave local (somente na copia).
  const key=localKey(),google=fakeGoogle({jwks:identity.jwks,files});
  local=await openProdLocal({persist:dir,key,google,dbId:DB_ID});
  const s=await sealLocal(key,LOCAL_REFRESH,"drive-refresh:"+company);
  await local.db.prepare("UPDATE f8_drive_conexoes SET refresh_ciphertext=?,refresh_iv=?,versao=versao+1 WHERE empresa_id=?").bind(s.ciphertext,s.iv,company).run();
  const H={"cf-access-jwt-assertion":identity.token()};
  const get=p=>local.dispatch("/api/v1/companies/"+company+"/files"+p,{headers:{"cf-access-jwt-assertion":identity.token()}});
  const cap=await get("/capabilities");const capj=await cap.json();
  ok("E4","capabilities: modo prod_drive, Drive habilitado e pasta configurada",cap.status===200&&capj.mode==="prod_drive"&&capj.driveEnabled===true&&capj.folderConfigured===true,
   {status:cap.status,mode:capj.mode,error:capj.error||null});
  const items=[];let after=null,pages=0;
  do{const r=await get("?limit=50"+(after?"&after="+encodeURIComponent(after):""));const j=await r.json();
   if(r.status!==200){items.length=0;resumo.listErro=j.error;break;}items.push(...j.items);after=j.nextCursor;pages++;}while(after&&pages<10);
  const ids=new Set(items.map(i=>i.id)),expected=new Set(meta.rows.map(r=>r[0]));
  ok("E5","Listagem oficial F8: 17 documentos, sem duplicatas, exatamente os do banco",items.length===17&&ids.size===17&&[...expected].every(x=>ids.has(x)),
   {itens:items.length,distintos:ids.size,erro:resumo.listErro||null});
  let det=0,cont=0,linkOk=0,leak=0;const shaSeen=new Set();
  for(const [doc,,sha,size,fid] of meta.rows){
   const d=await get("/"+doc);const txt=await d.text();
   if(txt.includes(fid))leak++;
   if(d.status===200){det++;const j=JSON.parse(txt);
    if(Array.isArray(j.owners)&&j.owners.length>=1&&j.owners.every(o=>OWNER_COLUMNS.filter(k=>o[k]).length===1))linkOk++;}
   const c=await get("/"+doc+"/content");
   if(c.status===200){const b=new Uint8Array(await c.arrayBuffer());
    if(sha256hex(b)===sha&&b.byteLength===size&&c.headers.get("x-content-sha256")===sha&&/private, no-store/.test(c.headers.get("cache-control")||"")){cont++;shaSeen.add(sha);}}
   else resumo["conteudo_"+cont]=c.status;
  }
  ok("E6","Detalhe 17/17 com vinculos de dono unico e sem expor drive_file_id",det===17&&linkOk===17&&leak===0,{detalhe:det,vinculos:linkOk,vazamentos:leak});
  ok("E7","Abertura pela rota oficial F8: SHA-256 e tamanho 17/17 iguais aos verificados (sem duplicatas)",cont===17&&shaSeen.size===17,{conteudo:cont,shaDistintos:shaSeen.size});
  const perm=google.log.filter(x=>/permission/i.test(x.path)).length,uploads=google.log.filter(x=>x.method!=="GET"&&x.host==="www.googleapis.com").length;
  const lock=await local.dispatch("/api/v1/companies/"+company+"/legacy-import-batch/progress",{headers:H});
  ok("E8","Nenhum compartilhamento/upload ao Drive; F11 continua ENCERRADA (503)",perm===0&&uploads===0&&lock.status===503,{permissoes:perm,uploads,f11:lock.status});
  const after2=await local.db.prepare("SELECT (SELECT count(*) FROM operacoes WHERE empresa_id=?1) ops,(SELECT count(*) FROM documentos WHERE empresa_id=?1) docs").bind(company).first();
  ok("E9","Leituras nao gravam nada (operacoes e documentos inalterados)",after2.ops===meta.ops&&after2.docs===meta.docs,{opsAntes:meta.ops,opsDepois:after2.ops});
  return {aprovado:steps.every(x=>x.status==="PASS"),etapas:steps};
 }finally{
  try{await local?.dispose();}catch{}
  rmSync(dir,{recursive:true,force:true});
 }
}
