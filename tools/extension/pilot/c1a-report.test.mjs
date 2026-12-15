// C1A-R3: validação do relatório final pelo ativador, campo a campo (complementa os testes de CLI real
// em c1a-cli.test.mjs, que exercitam os pontos de entrada em subprocessos).
import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync,symlinkSync,mkdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {classify,readFinalReport,publishedProblem,parseSummary,REQUIRED_CHECKS} from "./c1a-report.mjs";

const sha=b=>createHash("sha256").update(b).digest("hex");
const COMMIT="c".repeat(40),NAME="prod-deploy-2026-12-15T120000000Z-0a1b2c3d.json";
const approved=()=>({formato:"lunaris-prod-deploy-1",inicio:"2026-12-15T12:00:00.000Z",checks:["G1_raiz_repositorio",...REQUIRED_CHECKS].map(id=>({id,ok:true})),
 resultado:"DEPLOY_APROVADO",fase:"CONCLUIDO",possivelAlteracao:true,modo:"deploy",perfil:"corrigir-c1a",commit:COMMIT,versaoAnterior:"61c98a91-0000-4000-8000-000000000001",
 deployIniciado:"2026-12-15T12:05:00.000Z",versaoNova:"bbbbbbbb-0000-4000-8000-000000000002",fim:"2026-12-15T12:06:00.000Z"});
function write(t,report,{raw=null,name=NAME,extra=[]}={}){
 const dir=mkdtempSync(join(tmpdir(),"c1a-report-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const bytes=raw??Buffer.from(JSON.stringify(report,null,1));writeFileSync(join(dir,name),bytes);
 for(const [n,b] of extra)writeFileSync(join(dir,n),b);
 const summary={resultado:report?.resultado??"DEPLOY_APROVADO",possivelAlteracao:report?.possivelAlteracao??true,relatorio:{arquivo:name,caminho:join(dir,name),sha256:sha(bytes)},erroRelatorio:null};
 return {dir,summary,bytes};
}
test("A01 relatório completo, íntegro e coerente com o SHA: PILOTO_PUBLICADO",t=>{
 const {dir,summary}=write(t,approved());
 const r=classify({dir,summary,exit:0,commit:COMMIT,started:true});
 assert.equal(r.etapa,"PILOTO_PUBLICADO");assert.equal(r.relatorioSha256,summary.relatorio.sha256);
});
test("relatório válido mas incoerente: SHA divergente, checks ausentes/reprovados e campos obrigatórios",t=>{
 const mutations={
  COMMIT:r=>{r.commit="d".repeat(40);},RESULTADO:r=>{r.resultado="DRY_RUN_APROVADO";},PERFIL:r=>{r.perfil="geral";},POSSIVEL_ALTERACAO:r=>{r.possivelAlteracao=false;},
  DATAS:r=>{delete r.deployIniciado;},VERSAO_ANTERIOR:r=>{delete r.versaoAnterior;},VERSAO_NOVA:r=>{r.versaoNova=r.versaoAnterior;},ERRO_REGISTRADO:r=>{r.erro={codigo:"X"};},
  CHECK_C1A_reconferencia:r=>{r.checks=r.checks.filter(c=>c.id!=="C1A_reconferencia");},CHECK_C1A_pos_piloto:r=>{r.checks.find(c=>c.id==="C1A_pos_piloto").ok=false;},
  CHECK_G12_pos_deploy:r=>{r.checks.push({id:"G12_pos_deploy",ok:true});}
 };
 for(const [problem,mutate] of Object.entries(mutations)){
  const rep=approved();mutate(rep);assert.equal(publishedProblem(rep,COMMIT),problem);
  const {dir,summary}=write(t,rep);
  const r=classify({dir,summary:{...summary,resultado:"DEPLOY_APROVADO"},exit:0,commit:COMMIT,started:true});
  assert.equal(r.etapa,"PILOTO_ESTADO_INCERTO",problem);assert.equal(r.possivelAlteracao,true);
 }
 // Commit pedido diferente do relatório (mesmo arquivo íntegro).
 const {dir,summary}=write(t,approved());
 assert.equal(classify({dir,summary,exit:0,commit:"e".repeat(40),started:true}).etapa,"PILOTO_ESTADO_INCERTO");
});
test("integridade do arquivo: ausente, duplicado, truncado, hash divergente, fora da saída, link e nome inválido",t=>{
 const rep=approved();
 let x=write(t,rep);rmSync(join(x.dir,NAME));assert.equal(readFinalReport(x.dir,x.summary).motivo,"RELATORIO_AUSENTE");
 x=write(t,rep,{extra:[["prod-deploy-outro.json","{}"]]});assert.equal(readFinalReport(x.dir,x.summary).motivo,"RELATORIO_DUPLICADO");
 const full=Buffer.from(JSON.stringify(rep)),half=full.subarray(0,full.length>>1);
 x=write(t,rep,{raw:half});assert.equal(readFinalReport(x.dir,x.summary).motivo,"RELATORIO_TRUNCADO");
 x=write(t,rep);x.summary.relatorio.sha256="0".repeat(64);assert.equal(readFinalReport(x.dir,x.summary).motivo,"RELATORIO_HASH_DIVERGENTE");
 x=write(t,rep);x.summary.relatorio.caminho=join(tmpdir(),NAME);assert.equal(readFinalReport(x.dir,x.summary).motivo,"RELATORIO_FORA_DA_SAIDA");
 x=write(t,rep);x.summary.relatorio=null;assert.equal(readFinalReport(x.dir,x.summary).motivo,"RELATORIO_SEM_HASH_DO_CLI");
 x=write(t,rep,{name:"prod-deploy-qualquer.json"});assert.equal(readFinalReport(x.dir,x.summary).motivo,"RELATORIO_NOME_INVALIDO");
 x=write(t,{...rep,formato:"outro"});assert.equal(readFinalReport(x.dir,x.summary).motivo,"RELATORIO_INCOMPLETO");
 x=write(t,rep);
 const target=join(x.dir,"..",NAME+".alvo");writeFileSync(target,x.bytes);t.after(()=>rmSync(target,{force:true}));
 rmSync(join(x.dir,NAME));
 let linked=true;try{symlinkSync(target,join(x.dir,NAME));}catch(e){linked=false;t.diagnostic("symlink indisponível: "+e.code);}
 if(linked)assert.equal(readFinalReport(x.dir,x.summary).motivo,"RELATORIO_NAO_REGULAR");
 const sub=write(t,rep);mkdirSync(join(sub.dir,"x"));
 assert.equal(classify({dir:join(sub.dir,"nao-existe"),summary:sub.summary,exit:0,commit:COMMIT,started:true}).motivo,"SAIDA_ILEGIVEL");
});
test("recusa comprovada x estado incerto: tentativa registrada, possível alteração e saída sem relatório",t=>{
 const refused={formato:"lunaris-prod-deploy-1",inicio:"2026-12-15T12:00:00.000Z",checks:[],resultado:"RECUSADO",fase:"PRE_DEPLOY",possivelAlteracao:false,erro:{codigo:"C1A_REVISAO"},fim:"2026-12-15T12:00:01.000Z"};
 let x=write(t,refused);
 assert.deepEqual(classify({dir:x.dir,summary:x.summary,exit:1,commit:COMMIT,started:true}).etapa,"PILOTO_INTERROMPIDO");
 x=write(t,refused,{extra:[["tentativa-2026-12-15T120000000Z-0a1b2c3d.json","{}"]]});
 assert.equal(classify({dir:x.dir,summary:x.summary,exit:1,commit:COMMIT,started:true}).etapa,"PILOTO_ESTADO_INCERTO");
 x=write(t,{...refused,resultado:"DEPLOY_ESTADO_INCERTO",possivelAlteracao:true,fase:"DEPLOY_INICIADO",deployIniciado:"2026-12-15T12:00:00.500Z"});
 const r=classify({dir:x.dir,summary:x.summary,exit:1,commit:COMMIT,started:true});
 assert.equal(r.etapa,"PILOTO_ESTADO_INCERTO");assert.equal(r.motivo,"RESULTADO_DEPLOY_ESTADO_INCERTO");
 // Saída não-zero com relatório "aprovado": nunca publicado.
 x=write(t,approved());assert.equal(classify({dir:x.dir,summary:x.summary,exit:1,commit:COMMIT,started:true}).etapa,"PILOTO_ESTADO_INCERTO");
 // CLI sem linha estruturada.
 assert.equal(parseSummary("sem json"),null);
 x=write(t,approved());assert.equal(classify({dir:x.dir,summary:null,exit:0,commit:COMMIT,started:true}).etapa,"PILOTO_ESTADO_INCERTO");
 assert.equal(classify({dir:x.dir,summary:null,exit:null,commit:COMMIT,started:false}).etapa,"PILOTO_INTERROMPIDO");
});
