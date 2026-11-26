// F11E R156 — ensaio LOCAL do RELEASE a partir do backup pre-RELEASE (D1 Miniflare descartavel, sem rede).
// O backup e restaurado em um SQLite novo dentro de um diretorio temporario: o volume do migrador e o
// arquivo do backup nunca sao alterados. Para que o JWT sintetico local autentique a operadora, a
// identidade Access dela e trocada SOMENTE na copia descartavel e restaurada antes da comparacao.
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from "node:fs";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {openLocal,createIdentity,findSqlite,ISSUER,SUBJECT,OPERATOR_EMAIL} from "./local-d1.mjs";
import {createApi,releaseConfirmation} from "./protocol.mjs";
import {ORIGIN} from "./local-d1.mjs";

const PY=process.env.LICITA_PYTHON||"python3";
const py=(code,args)=>execFileSync(PY,["-B","-c",code,...args],{encoding:"utf8",maxBuffer:64*1024*1024});

export async function releaseRehearsal({backupSql,pkg,tmpRoot="/tmp",saida,log=()=>{}}){
 const company=pkg.destino?.empresaId,fp=pkg.importacao.fingerprint,n=pkg.importacao.registros;
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(company||""))throw Error("F11E_PACOTE_SEM_EMPRESA");
 const dir=mkdtempSync(join(tmpRoot,"f11e-r156-ensaio-release-"));
 const steps=[];const ok=(id,nome,pass,detalhe={})=>{steps.push({id,nome,status:pass?"PASS":"FAIL",detalhe});log(id,{pass,...detalhe});return pass;};
 let local=null;
 try{
  // 1) cria o D1 local vazio (arquivo do Durable Object) e restaura o backup nele (Python, FKs desligadas).
  const identity=createIdentity();
  local=await openLocal({persist:dir,company,identity,approvedFingerprint:fp});
  await local.db.prepare("SELECT 1").first();
  await local.dispose();local=null;
  const file=findSqlite(dir).path;
  const restore=JSON.parse(py([
   "import sqlite3,sys,json",
   "p,dump,iss,sub,mail=sys.argv[1:6]",
   "c=sqlite3.connect(p);c.execute('PRAGMA foreign_keys=OFF')",
   "pre=[r[0] for r in c.execute(\"SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '_cf_%' AND name NOT LIKE 'sqlite_%'\")]",
   "c.executescript(open(dump,encoding='utf-8').read())",
   "orig=c.execute('SELECT id,access_issuer,access_subject FROM usuarios WHERE email_normalizado=?',(mail,)).fetchall()",
   "assert len(orig)==1,'operadora_nao_unica'",
   "c.execute('UPDATE usuarios SET access_issuer=?,access_subject=? WHERE id=?',(iss,sub,orig[0][0]))",
   "c.commit()",
   "ic=[r[0] for r in c.execute('PRAGMA integrity_check')]",
   "t=c.execute(\"SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE '_cf_%' AND name NOT LIKE 'sqlite_%'\").fetchone()[0]",
   "print(json.dumps({'tabelasAntes':len(pre),'tabelas':t,'integrity':ic[:2],'orig':list(orig[0])}))"].join("\n"),
   [file,backupSql,ISSUER,SUBJECT,OPERATOR_EMAIL]));
  const original=restore.orig;delete restore.orig;
  ok("R1","Backup pre-RELEASE restaurado em D1 local descartavel (integridade ok)",
   restore.tabelasAntes===0&&restore.tabelas>0&&restore.integrity[0]==="ok",restore);
  // 2) reabre o Miniflare sobre o banco restaurado.
  local=await openLocal({persist:dir,company,identity,approvedFingerprint:fp});
  const api=createApi({dispatch:local.dispatch,origin:ORIGIN,company,auth:()=>({"cf-access-jwt-assertion":identity.token()})});
  const p=await api.progress();
  const j=p.data?.job;
  ok("R2","PROGRESS: job em CONFERENCIA, cursor completo, fingerprint do pacote",
   p.status===200&&j?.estado==="CONFERENCIA"&&j.cursor===j.totalStatements&&j.fingerprint===fp&&j.totalStatements===pkg.importacao.statements,
   {status:p.status,estado:j?.estado,cursor:j?.cursor,total:j?.totalStatements});
  const ap=await api.attachmentProgress();
  ok("R3","Anexos reconciliados (17/17, 0 pendentes, 0 intencoes)",ap.status===200&&ap.data.total===pkg.importacao.anexos&&
   ap.data.remaining===0&&(ap.data.pendingIntents||[]).length===0,{status:ap.status,total:ap.data.total,remaining:ap.data.remaining});
  const wrong=await api.release(fp,releaseConfirmation(n-1));
  const wfp=await api.release("0".repeat(64),releaseConfirmation(n));
  ok("R4","Confirmacao errada e fingerprint divergente recusados (409) sem efeito",
   wrong.status===409&&wfp.status===409,{confirmacao:wrong.data.error,fingerprint:wfp.data.error});
  const rel=await api.release(fp,releaseConfirmation(n));
  ok("R5","RELEASE unico com 'LIBERAR "+n+" REGISTROS' -> 200, job LIBERADO",
   rel.status===200&&rel.data.released===true&&rel.data.job?.estado==="LIBERADO",{status:rel.status,error:rel.data.error||null});
  const again=await api.release(fp,releaseConfirmation(n));
  ok("R6","Repeticao do RELEASE sem efeito (recusada)",again.status===503&&again.data.error==="release_not_authorized",
   {status:again.status,error:again.data.error});
  const begin=await api.begin({},fp,"IMPORTAR "+n+" REGISTROS");
  ok("R7","Apos o RELEASE nenhuma nova importacao (BEGIN recusado)",begin.status>=400,{status:begin.status,error:begin.data.error});
  await local.dispose();local=null;
  // 3) restaura a identidade original na copia e compara ANTES x DEPOIS (todas as tabelas).
  py(["import sqlite3,sys","p,i,iss,sub=sys.argv[1:5]","c=sqlite3.connect(p)",
   "c.execute('UPDATE usuarios SET access_issuer=?,access_subject=? WHERE id=?',(iss,sub,i))","c.commit()"].join("\n"),
   [file,original[0],original[1]??"",original[2]??""]);
  const cmpOut=join(dir,"comparacao.json");
  try{execFileSync(PY,["-B","tools/f11e/r156_comparar_release.py","--antes",backupSql,"--depois",file,"--empresa",company,
   "--saida",cmpOut],{encoding:"utf8",maxBuffer:16*1024*1024});}catch{/* status != 0 => laudo reprovado abaixo */}
  const cmp=existsSync(cmpOut)?JSON.parse(readFileSync(cmpOut,"utf8")):{aprovado:false};
  if(saida)writeFileSync(saida,JSON.stringify(cmp,null,1));
  ok("R8","Banco depois do RELEASE = backup, exceto empresa ativa, job LIBERADO e lote APROVADO (todas as tabelas)",
   cmp.aprovado===true,{release:cmp.releaseAlteracoes,naoPermitidas:cmp.naoPermitidas,somenteEmUmLado:cmp.somenteEmUmLado,
    integridade:cmp.depoisIntegrity,fk:cmp.depoisFkViolacoes});
  return {aprovado:steps.every(s=>s.status==="PASS"),etapas:steps};
 }finally{
  try{await local?.dispose();}catch{}
  rmSync(dir,{recursive:true,force:true});
 }
}
