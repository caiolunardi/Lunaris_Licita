#!/usr/bin/env node
// F11E R155 — sondas autenticadas e conferencias SOMENTE LEITURA, executadas NA MAQUINA DO GESTOR.
//
//   node tools/f11e/prod-r155.mjs trava   --saida <dir> --empresa-de <backup-metadados.json>
//   node tools/f11e/prod-r155.mjs smoke   --saida <dir> --empresa-de <backup-metadados.json>
//   node tools/f11e/prod-r155.mjs conferir --saida <dir> --empresa-de <...> --pacote <dir-pacote> --fase pos|pre-release
//
// Autenticacao: somente o mecanismo oficial do Cloudflare Access (`cloudflared access login`, feito
// pelo gestor). O token da aplicacao chega por F11E_ACCESS_COOKIE no ambiente e NUNCA e impresso,
// gravado ou registrado. Nenhuma sonda cria job valido: o BEGIN da prova de trava leva corpo
// deliberadamente invalido. `conferir` usa apenas SELECT (assertReadOnly).
import {readFileSync,writeFileSync,mkdirSync,existsSync} from "node:fs";
import {join,resolve} from "node:path";
import {query} from "./prod-readonly.mjs";

export const ORIGIN="https://licita.lunaris.dev.br";
const flags={};for(let i=3;i<process.argv.length;i++){const a=process.argv[i];if(a.startsWith("--")){const n=process.argv[i+1];
 if(n&&!n.startsWith("--")){flags[a.slice(2)]=n;i++;}else flags[a.slice(2)]=true;}}
const writeJson=(p,v)=>{writeFileSync(p,JSON.stringify(v,null,1));return p;};
const IDRE=/^[A-Za-z0-9_-]{1,128}$/;
function company(){
 const m=JSON.parse(readFileSync(resolve(flags["empresa-de"]),"utf8"));
 if(!IDRE.test(m.empresa||""))throw Error("F11E_EMPRESA_INVALIDA");
 return m.empresa;
}
// Resposta resumida: status, codigo de erro e campos nao sensiveis. Nunca corpo bruto.
async function call(path,{method="GET",body,auth=true,headers={}}={}){
 const h={...headers};
 if(auth){
  const t=process.env.F11E_ACCESS_COOKIE;
  if(!t||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(t))throw Error("F11E_SESSAO_ACCESS_AUSENTE");
  h.cookie="CF_Authorization="+t;
 }
 if(method==="POST"){h.origin=ORIGIN;h["content-type"]="application/json";}
 const t0=Date.now();
 const r=await fetch(ORIGIN+path,{method,headers:h,redirect:"manual",
  ...(body!==undefined?{body:typeof body==="string"?body:JSON.stringify(body)}:{})});
 const text=await r.text();let data=null;try{data=JSON.parse(text);}catch{}
 return {status:r.status,ms:Date.now()-t0,error:data?.error??null,data,
  location:r.headers.get("location")?new URL(r.headers.get("location")).host:null,json:data!==null};
}
const job=async c=>{const r=query("SELECT COUNT(*) AS n FROM f11_migracao_jobs WHERE empresa_id='"+c+"'");return Number(r[0].n);};
const ativo=c=>Number(query("SELECT ativo FROM empresas WHERE id='"+c+"'")[0]?.ativo);

async function trava(dir){
 const c=company(),base="/api/v1/companies/"+c,ck=[];
 const ok=(id,pass,d={})=>ck.push({id,ok:!!pass,...d});
 const jobs0=await job(c);ok("A_T0_sem_job_antes",jobs0===0,{jobs:jobs0});
 const me=await call("/api/v1/me");
 ok("A_T1_sessao_access_operadora",me.status===200&&me.data?.user?.email==="lunaris.licitacoes@gmail.com",
  {status:me.status,error:me.error});
 const p=await call(base+"/legacy-import-batch/progress");
 ok("A_T2_progress_sem_job",p.status===200&&p.data&&p.data.job===null,{status:p.status,error:p.error});
 // BEGIN deliberadamente invalido: sem book, sem fingerprint, confirmacao errada; incapaz de iniciar job.
 const b=await call(base+"/legacy-import-batch/begin",{method:"POST",body:{prova:"r155-trava-r154",confirm:"NAO"}});
 ok("A_T3_begin_invalido_503_write_locked",b.status===503&&b.error==="f11_production_write_locked",{status:b.status,error:b.error});
 const jobs1=await job(c);ok("A_T4_sem_job_depois",jobs1===0,{jobs:jobs1});
 ok("A_T5_empresa_ativa",ativo(c)===1);
 const r={formato:"f11e-r155-trava-1",executadoEm:new Date().toISOString(),checks:ck,gate:ck.every(x=>x.ok)?"PASS":"FALHOU"};
 writeJson(join(dir,"evidencia-trava.json"),r);
 console.log(JSON.stringify({TRAVA_R154:r.gate,checks:ck.map(x=>x.id+":"+(x.ok?"OK":"FALHA")+(x.status?"("+x.status+(x.error?" "+x.error:"")+")":""))}));
 process.exitCode=r.gate==="PASS"?0:3;
}
async function smoke(dir){
 const c=company(),base="/api/v1/companies/"+c,ck=[];
 const ok=(id,pass,d={})=>ck.push({id,ok:!!pass,...d});
 const jobs0=await job(c);
 // Sem sessao: Access deve redirecionar tudo (inclusive F11 e RELEASE).
 for(const [m,p] of [["GET","/health"],["GET","/api/v1/me"],["GET",base+"/legacy-import-batch/progress"],
  ["POST",base+"/legacy-import-batch/begin"],["POST",base+"/legacy-import-batch/release"],["POST",base+"/legacy-attachments/upload"]]){
  const r=await call(p,{method:m,auth:false,body:m==="POST"?{}:undefined});
  ok("D_U_"+m+"_"+p.replace(base,"/<empresa>"),r.status===302||r.status===401||r.status===403,{status:r.status,destino:r.location});
 }
 const h=await call("/health");ok("D_S1_health",h.status===200,{status:h.status});
 const me=await call("/api/v1/me");ok("D_S2_me_operadora",me.status===200&&me.data?.user?.email==="lunaris.licitacoes@gmail.com",{status:me.status});
 const cs=await call("/api/v1/companies");ok("D_S3_companies",cs.status===200,{status:cs.status});
 for(const p of ["/orgaos","/fornecedores","/licitacoes"]){const r=await call(base+p);ok("D_F_GET"+p,r.status===200,{status:r.status,error:r.error});}
 const pg=await call(base+"/legacy-import-batch/progress");
 ok("D_M1_progress_disponivel_sem_job",pg.status===200&&pg.data?.job===null,{status:pg.status,error:pg.error});
 const ap=await call(base+"/legacy-attachments/progress");
 // Antes do BEGIN nao ha job em CONFERENCIA: o handler F11D (alcancado, nao a trava) recusa sem gravar.
 ok("D_M2_rota_documental_alcanca_handler",ap.json&&ap.error!=="f11_production_write_locked"&&ap.error!=="f11_production_release_locked"&&ap.error!=="f11_attachment_disabled",{status:ap.status,error:ap.error});
 // BEGIN com campos invalidos: rota disponivel (chega ao handler), recusado por validacao; nenhum job.
 const bi=await call(base+"/legacy-import-batch/begin",{method:"POST",body:{prova:"r155-smoke"}});
 ok("D_M3_begin_rota_disponivel_campos_invalidos",bi.status===400&&bi.error==="invalid_fields",{status:bi.status,error:bi.error});
 for(const body of [{},{fingerprint:"0".repeat(64),confirm:"LIBERAR 486 REGISTROS"}]){
  const rl=await call(base+"/legacy-import-batch/release",{method:"POST",body});
  ok("D_R1_release_bloqueado_"+Object.keys(body).length,rl.status===503&&rl.error==="f11_production_release_locked",{status:rl.status,error:rl.error});
 }
 const rg=await call(base+"/legacy-import-batch/release");ok("D_R2_release_GET_bloqueado",rg.status===503&&rg.error==="f11_production_release_locked",{status:rg.status});
 const at=await call(base+"/legacy-import/apply",{method:"POST",body:{}});
 ok("D_R3_importacao_atomica_bloqueada",at.status===503&&at.error==="f11_production_write_locked",{status:at.status,error:at.error});
 const bg=await call(base+"/legacy-import-batch/begin");ok("D_R4_begin_GET_bloqueado",bg.status===503,{status:bg.status,error:bg.error});
 const jobs1=await job(c);
 ok("D_R5_nenhum_job_criado",jobs0===0&&jobs1===0,{antes:jobs0,depois:jobs1});
 ok("D_R6_empresa_ativa",ativo(c)===1);
 const r={formato:"f11e-r155-smoke-1",executadoEm:new Date().toISOString(),checks:ck,gate:ck.every(x=>x.ok)?"PASS":"FALHOU"};
 writeJson(join(dir,"evidencia-smoke.json"),r);
 console.log(JSON.stringify({SMOKE:r.gate,checks:ck.map(x=>x.id+":"+(x.ok?"OK":"FALHA")+(x.status?"("+x.status+(x.error?" "+x.error:"")+")":""))}));
 process.exitCode=r.gate==="PASS"?0:3;
}
// Executa cada SELECT do arquivo do pacote com o ID literal da empresa e compara com o comentario esperado.
function conferir(dir){
 const c=company(),fase=flags.fase;
 const arq={pos:"pos-importacao.sql","pre-release":"pre-release.sql"}[fase];
 if(!arq)throw Error("F11E_FASE_INVALIDA");
 const linhas=readFileSync(join(resolve(flags.pacote),arq),"utf8").split("\n").filter(l=>/^SELECT/i.test(l));
 const res=[];
 for(const l of linhas){
  const [sql,esperadoRaw]=l.split(/;\s*--\s*/);
  const q=sql.replace(/:empresa/g,"'"+c+"'");
  const row=query(q)[0]||{};
  const obtido=Object.values(row).map(v=>v===null?"null":String(v));
  const esperado=String(esperadoRaw||"").replace(/\s*ate RELEASE.*$/,"").split(",").map(s=>s.trim());
  res.push({consulta:sql.replace(/:empresa/g,":empresa"),esperado,obtido,ok:JSON.stringify(obtido)===JSON.stringify(esperado)});
 }
 const r={formato:"f11e-r155-conferencia-1",fase,executadoEm:new Date().toISOString(),resultados:res,gate:res.length&&res.every(x=>x.ok)?"PASS":"FALHOU"};
 writeJson(join(dir,"conferencia-"+fase+".json"),r);
 console.log(JSON.stringify({CONFERENCIA:fase,gate:r.gate,itens:res.map(x=>(x.ok?"OK ":"FALHA ")+x.obtido.join("/")+" esperado "+x.esperado.join("/"))}));
 process.exitCode=r.gate==="PASS"?0:3;
}
const fase=process.argv[2];
if(/prod-r155\.mjs$/.test(process.argv[1]||"")){
 const dir=flags.saida&&resolve(flags.saida);
 const run={trava:()=>trava(dir),smoke:()=>smoke(dir),conferir:async()=>conferir(dir)}[fase];
 if(!run||!dir||!flags["empresa-de"])console.log("uso: trava|smoke|conferir --saida <dir> --empresa-de <backup-metadados.json> [--pacote <dir> --fase pos|pre-release]");
 else{mkdirSync(dir,{recursive:true});run().catch(e=>{console.error(String(e.message).slice(0,300));process.exitCode=1;});}
}
