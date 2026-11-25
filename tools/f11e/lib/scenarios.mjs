// F11E — cenarios de importacao local via HTTP real F11B/F11D (Miniflare).
// Mesmos handlers do Worker; SQL gerado pelo plano do servidor, nunca pelo cliente.
import {mkdtempSync,rmSync,existsSync,mkdirSync} from "node:fs";
import {join} from "node:path";
import {ORIGIN,openLocal,applyMigrations,seedOperator,createIdentity,
 companyState,tableCounts} from "./local-d1.mjs";
import {createApi,previewAndBegin,runNext,finish,releaseConfirmation,
 beginConfirmation,F11_BATCH} from "./protocol.mjs";

const WATCH=["legado_linhas","migracao_referencias","migracao_itens","lotes_migracao",
 "legado_anexos_pendentes","titulos_pagar","titulo_baixas","notificacoes_envios",
 "f11_migracao_passos","f11_migracao_jobs"];

export async function prepareLocal({persist,company,approvedFingerprint=null}){
 mkdirSync(persist,{recursive:true});
 const identity=createIdentity();
 const local=await openLocal({persist,company,identity,approvedFingerprint});
 const migrations=await applyMigrations(local.db);
 const seed=await seedOperator(local.db,company);
 const api=createApi({dispatch:local.dispatch,origin:ORIGIN,company,
  auth:()=>({"cf-access-jwt-assertion":identity.token()})});
 return {local,api,migrations,seed};
}
const result=(id,nome,ok,detalhe={})=>({id,nome,status:ok?"PASS":"FAIL",detalhe});

// Retomada, duplicidade, falha de lote (antes/depois do commit e SQL atomico),
// reinicio do processo e idempotencia — em D1 DESCARTAVEL (diretorio temporario).
export async function resilienceScenario({book,plan,company,tmpRoot="/tmp",log=()=>{}}){
 const dir=mkdtempSync(join(tmpRoot,"f11e-descartavel-"));
 const tests=[];
 const fp=plan.fingerprint,total=plan.statements.length;
 let ctx;
 try{
  ctx=await prepareLocal({persist:dir,company});
  let {local,api}=ctx;
  const b=await previewAndBegin(api,{book,fingerprint:fp,approve:fp2=>local.approve(fp2),log});
  tests.push(result("R1","BEGIN inativa a empresa antes do primeiro NEXT",
   (await companyState(local.db,company))?.ativo===0&&b.job.cursor===0,{cursor:b.job.cursor}));
  // Lotes necessarios: k NEXT + 1 (falha apos commit) + 1 (erro SQL) + final.
  const batches=Math.ceil(total/F11_BATCH);
  const k=Math.max(1,Math.min(3,batches-3));
  let run=await runNext(api,{book,fingerprint:fp,job:b.job,stopAfterNext:k,log});
  const c3=run.job.cursor;
  const replay=await api.begin(book,fp,beginConfirmation(plan.summary.records));
  tests.push(result("R2","BEGIN repetido retoma o mesmo job (sem novo lote)",
   replay.status===200&&replay.data.resumed===true&&replay.data.job.cursor===c3,
   {status:replay.status,cursor:replay.data.job?.cursor}));
  const before=await tableCounts(local.db,WATCH);
  const stale=await api.next(book,fp,c3-F11_BATCH);
  const afterStale=await tableCounts(local.db,WATCH);
  tests.push(result("R3","NEXT duplicado/atrasado (cursor antigo) rejeitado sem gravar",
   stale.status===409&&stale.data.error==="checkpoint_changed"&&
   JSON.stringify(before)===JSON.stringify(afterStale),{status:stale.status,error:stale.data.error}));
  const fb=await api.next(book,fp,c3,"before");
  const pb=(await api.progress()).data.job;
  const afterFb=await tableCounts(local.db,WATCH);
  tests.push(result("R4","Falha do lote ANTES do commit: nada gravado, cursor preservado",
   fb.status===503&&pb.cursor===c3&&JSON.stringify(afterFb)===JSON.stringify(before),
   {status:fb.status,error:fb.data.error,cursor:pb.cursor}));
  const fa=await api.next(book,fp,c3,"after");
  const pa=(await api.progress()).data.job;
  const afterFa=await tableCounts(local.db,WATCH);
  tests.push(result("R5","Falha APOS commit (resposta perdida): PROGRESS mostra o avanco real",
   fa.status===503&&pa.cursor===c3+F11_BATCH&&
   afterFa.f11_migracao_passos===before.f11_migracao_passos+1,
   {status:fa.status,error:fa.data.error,cursor:pa.cursor}));
  const dupe=await api.next(book,fp,c3);
  const afterDupe=await tableCounts(local.db,WATCH);
  tests.push(result("R6","Reenvio do mesmo NEXT apos commit incerto nao duplica linhas",
   dupe.status===409&&JSON.stringify(afterDupe)===JSON.stringify(afterFa),
   {status:dupe.status,error:dupe.data.error}));
  // Reinicio do processo: descarta workerd e reabre o MESMO D1 persistido.
  await local.dispose();
  ctx=await prepareLocal({persist:dir,company,approvedFingerprint:fp});
  ({local,api}=ctx);
  const pr=(await api.progress()).data.job;
  tests.push(result("R7","Reinicio do processo: checkpoint persistido e retomado",
   pr.cursor===c3+F11_BATCH&&pr.estado==="EM_ANDAMENTO"&&ctx.migrations.applied.length===0,
   {cursor:pr.cursor,migrationsReaplicadas:ctx.migrations.applied.length}));
  // Falha SQL real no meio do lote: D1.batch deve desfazer o lote inteiro.
  const at=pr.cursor,end=Math.min(total,at+F11_BATCH);
  let chosen=null;
  for(let i=end-1;i>at&&!chosen;i--){
   const s=plan.statements[i];
   try{
    // Sonda atomica: so escolhe statement cujo INSERT e DELETE funcionam
    // (FK satisfeita e tabela sem trigger append-only); batch desfaz a sonda.
    await local.db.batch([local.db.prepare(s.sql).bind(...s.args),
     local.db.prepare("DELETE FROM "+s.table+" WHERE id=?").bind(s.args[0])]);
    await local.db.prepare(s.sql).bind(...s.args).run();
    chosen={index:i,table:s.table,id:s.args[0]};
   }catch{/* dependencia no mesmo lote ou tabela imutavel: tentar anterior */}
  }
  if(chosen){
   const pre=await tableCounts(local.db,WATCH);
   const bad=await api.next(book,fp,at);
   const post=await tableCounts(local.db,WATCH);
   const job=(await api.progress()).data.job;
   let partial=0;
   for(let i=at;i<chosen.index;i++){
    const s=plan.statements[i];
    const row=await local.db.prepare("SELECT COUNT(*) AS n FROM "+s.table+" WHERE id=?")
     .bind(s.args[0]).first();
    partial+=Number(row.n);
   }
   tests.push(result("R8","Erro SQL no meio do lote: rollback atomico de todo o lote",
    bad.status===503&&job.cursor===at&&partial===0&&JSON.stringify(pre)===JSON.stringify(post),
    {status:bad.status,error:bad.data.error,posicaoNoLote:chosen.index-at,linhasParciais:partial}));
   let removed=false;
   try{const d=await local.db.prepare("DELETE FROM "+chosen.table+" WHERE id=?").bind(chosen.id).run();
    removed=d.meta?.changes===1;}catch{removed=false;}
   tests.push(result("R9","Correcao da causa e retomada do mesmo lote",removed,
    {tabela:chosen.table,removido:removed}));
  }else tests.push({id:"R8",nome:"Erro SQL no meio do lote",status:"FAIL",
   detalhe:{motivo:"nenhum statement isolavel",cursor:at,total}});
  const final=await runNext(api,{book,fingerprint:fp,
   job:(await api.progress()).data.job,log});
  tests.push(result("R10","Importacao concluida apos falhas e reinicio (checkpoint final)",
   final.job.cursor===total,{cursor:final.job.cursor,total,retomadas:final.retries}));
  const fin=await finish(api,{book,fingerprint:fp});
  const fin2=await finish(api,{book,fingerprint:fp});
  tests.push(result("R11","FINISH concilia e FINISH repetido e idempotente",
   fin.reconciled===true&&fin2.alreadyChecked===true,{}));
  const late=await api.next(book,fp,total);
  tests.push(result("R12","NEXT apos FINISH rejeitado",late.status===409,
   {status:late.status,error:late.data.error}));
  const rel=await api.release(fp,releaseConfirmation(plan.summary.records));
  const st=await companyState(local.db,company);
  const pend=plan.summary.attachmentsPending;
  tests.push(result("R13","RELEASE bloqueado e empresa INATIVA enquanto houver anexos pendentes",
   pend>0?(rel.status===409&&rel.data.error==="attachments_not_reconciled"&&st.ativo===0)
    :(rel.status===200),{status:rel.status,error:rel.data.error,remaining:rel.data.remaining,
    ativo:st.ativo}));
  const counts=await tableCounts(local.db,["legado_linhas","migracao_referencias"]);
  tests.push(result("R14","Sem duplicidade apos todas as falhas (linhas = registros da fonte)",
   counts.legado_linhas===plan.summary.records&&
   counts.migracao_referencias===plan.summary.records,counts));
 }catch(e){
  tests.push({id:"RX",nome:"Execucao do cenario",status:"FAIL",
   detalhe:{erro:String(e?.message||e).slice(0,200)}});
 }finally{
  try{await ctx?.local?.dispose();}catch{}
  rmSync(dir,{recursive:true,force:true}); // diretorio temporario criado acima
 }
 return tests;
}

// Importacao completa em D1 PERSISTENTE (volume privado), sem injecao de falhas.
export async function persistentImport({persist,book,plan,company,log=()=>{}}){
 const fresh=!existsSync(persist);
 const ctx=await prepareLocal({persist,company,approvedFingerprint:plan.fingerprint});
 const {local,api}=ctx;
 const out={fresh,migrations:ctx.migrations,steps:{}};
 try{
  const b=await previewAndBegin(api,{book,fingerprint:plan.fingerprint,
   approve:fp=>local.approve(fp),log});
  out.steps.begin={resumed:b.resumed,cursorInicial:b.job.cursor,estado:b.job.estado};
  const run=await runNext(api,{book,fingerprint:plan.fingerprint,job:b.job,log});
  out.steps.next={chamadas:run.nextOk,retomadas:run.retries,cursor:run.job.cursor,
   total:run.job.totalStatements};
  const f=await finish(api,{book,fingerprint:plan.fingerprint});
  out.steps.finish={reconciled:!!f.reconciled,alreadyChecked:!!f.alreadyChecked};
  out.job=(await api.progress()).data.job;
  out.companyActive=(await companyState(local.db,company)).ativo;
 }finally{await local.dispose();}
 return out;
}

// Reexecucao sobre o banco persistente: nenhuma linha nova pode surgir.
export async function persistentReplay({persist,book,plan,company}){
 const ctx=await prepareLocal({persist,company,approvedFingerprint:plan.fingerprint});
 const {local,api}=ctx;
 const tests=[];
 try{
  const job=(await api.progress()).data.job;
  const begin=await api.begin(book,plan.fingerprint,beginConfirmation(plan.summary.records));
  tests.push(result("P1","Reexecucao: BEGIN retoma o job existente",begin.status===200&&
   begin.data.resumed===true,{status:begin.status}));
  const next=await api.next(book,plan.fingerprint,job.cursor);
  tests.push(result("P2","Reexecucao: NEXT apos conclusao nao grava",next.status===409||
   (next.status===200&&next.data.complete===true),{status:next.status,error:next.data.error}));
  const fin=await api.finish(book,plan.fingerprint);
  tests.push(result("P3","Reexecucao: FINISH idempotente",fin.status===200&&
   fin.data.alreadyChecked===true,{status:fin.status}));
  const rel=await api.release(plan.fingerprint,releaseConfirmation(plan.summary.records));
  const st=await companyState(local.db,company);
  const pend=plan.summary.attachmentsPending;
  tests.push(result("P4","RELEASE recusado com anexos pendentes; empresa continua INATIVA",
   pend>0?rel.status===409&&rel.data.error==="attachments_not_reconciled"&&st.ativo===0:true,
   {status:rel.status,error:rel.data.error,remaining:rel.data.remaining,ativo:st.ativo}));
  const list=await api.attachments();
  const items=list.data.items||[];
  tests.push(result("P5","Canal F11D lista as referencias documentais do lote em CONFERENCIA",
   list.status===200&&items.length===pend,{status:list.status,itens:items.length,
    verificados:items.filter(i=>i.verificado).length}));
  const prog=await api.attachmentProgress();
  return {tests,attachmentsProgress:prog.status===200?prog.data:{status:prog.status},
   job:(await api.progress()).data.job};
 }finally{await local.dispose();}
}
