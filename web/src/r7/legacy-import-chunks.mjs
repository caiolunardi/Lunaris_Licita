// F11B: fatiamento deterministico do plano SQL ja validado pelo servidor.
// Nunca reordena a sequencia relacional nem aceita instrucoes SQL do cliente.
export const F11_BATCH_SIZE=16;
export const F11_MAX_STATEMENTS=4000;
const HEX=/^[0-9a-f]{64}$/;

export function checkBatchPlan(plan){
 if(!plan||plan.summary?.blocked||!HEX.test(plan.fingerprint||"")||
  !Array.isArray(plan.statements)||!plan.statements.length||
  plan.statements.length>F11_MAX_STATEMENTS)throw Error("f11_batch_invalid_plan");
 for(const statement of plan.statements){
  if(typeof statement.sql!=="string"||
   !/^INSERT INTO [a-z][a-z0-9_]* \([a-z0-9_,]+\) VALUES \([?,]+\)$/.test(statement.sql)||
   !Array.isArray(statement.args))throw Error("f11_batch_invalid_statement");
 }
 return plan.statements.length;
}
export function batchStep(plan,cursor,size=F11_BATCH_SIZE){
 const total=checkBatchPlan(plan);
 if(!Number.isSafeInteger(size)||size<1||size>F11_BATCH_SIZE||
  !Number.isSafeInteger(cursor)||cursor<0||cursor>total||
  cursor%F11_BATCH_SIZE!==0 && cursor!==total)
  throw Error("f11_batch_cursor_invalid");
 const end=Math.min(total,cursor+size);
 return {start:cursor,end,number:Math.floor(cursor/F11_BATCH_SIZE),
  statements:plan.statements.slice(cursor,end),total,complete:cursor===total};
}
export function checkBatchJob(job,plan){
 const total=checkBatchPlan(plan);
 if(!job||job.fingerprint!==plan.fingerprint||
  job.id!==plan.lotId||job.total_statements!==total||
  job.total_registros!==plan.summary.records||
  job.versao_plano!=="f11-legacy-v2-tenant-ids")
  throw Error("f11_batch_snapshot_changed");
 return job;
}
