// C1A-R3 (C1AR2-01/08): leitura e validação do relatório final do lançador oficial pelo ativador.
// Módulo puro (somente fs/crypto): não importa o lançador nem executa comandos.
//
// Classificação:
//  - PILOTO_PUBLICADO: exatamente um relatório final regular no diretório exclusivo da tentativa,
//    bytes com o SHA-256 informado pelo CLI, DEPLOY_APROVADO completo e coerente com o SHA pedido;
//  - PILOTO_INTERROMPIDO: recusa comprovada antes do início da publicação (mesmas provas de
//    integridade, RECUSADO, possivelAlteracao=false, sem deployIniciado e sem registro de tentativa);
//  - PILOTO_ESTADO_INCERTO: qualquer outra situação depois que o lançador foi iniciado (relatório
//    ausente, truncado, duplicado, link simbólico, hash divergente, campos faltando, publicação
//    iniciada). Nunca é tratada como recusa.
import {readdirSync,lstatSync,readFileSync} from "node:fs";
import {join,resolve,dirname,basename} from "node:path";
import {createHash} from "node:crypto";

export const REPORT_FORMAT="lunaris-prod-deploy-1";
const FINAL=/^prod-deploy-\d{4}-\d{2}-\d{2}T\d{9}Z-[0-9a-f]{8}\.json$/;
const ANY_REPORT=/^prod-deploy-/;
const sha256=b=>createHash("sha256").update(b).digest("hex");
const iso=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s)&&!Number.isNaN(Date.parse(s));
const same=(a,b)=>process.platform==="win32"?a.toLowerCase()===b.toLowerCase():a===b;
export const REQUIRED_CHECKS=["C1A_reconferencia","C1A_pos_piloto","G12_pos_deploy"];

/** Última linha JSON do stdout do CLI oficial (a linha estruturada). */
export function parseSummary(stdout){
 const lines=String(stdout||"").split(/\r?\n/).filter(l=>l.startsWith("{"));
 if(!lines.length)return null;
 try{return JSON.parse(lines.at(-1));}catch(e){return {invalida:String(e?.message||e)};}
}
/**
 * Localiza e lê o relatório final. Devolve {ok:true, report, file, sha256, attempt} ou {ok:false, motivo}.
 * `summary.relatorio` = {arquivo, caminho, sha256} impresso pelo CLI.
 */
export function readFinalReport(dir,summary){
 let names;
 try{names=readdirSync(dir);}catch(e){return {ok:false,motivo:"SAIDA_ILEGIVEL"};}
 const attempt=names.some(n=>n.startsWith("tentativa-"));
 const reports=names.filter(n=>ANY_REPORT.test(n));
 if(reports.length===0)return {ok:false,motivo:"RELATORIO_AUSENTE",attempt};
 if(reports.length>1)return {ok:false,motivo:"RELATORIO_DUPLICADO",attempt};
 const name=reports[0];
 if(!FINAL.test(name))return {ok:false,motivo:"RELATORIO_NOME_INVALIDO",attempt};
 const info=summary?.relatorio;
 if(!info||typeof info.sha256!=="string"||!/^[0-9a-f]{64}$/.test(info.sha256)||info.arquivo!==name)return {ok:false,motivo:"RELATORIO_SEM_HASH_DO_CLI",attempt};
 const path=join(dir,name);
 if(typeof info.caminho!=="string"||!same(resolve(info.caminho),resolve(path))||!same(dirname(resolve(info.caminho)),resolve(dir))||basename(info.caminho)!==name)
  return {ok:false,motivo:"RELATORIO_FORA_DA_SAIDA",attempt};
 const st=lstatSync(path);
 if(st.isSymbolicLink()||!st.isFile())return {ok:false,motivo:"RELATORIO_NAO_REGULAR",attempt};
 const bytes=readFileSync(path);
 if(sha256(bytes)!==info.sha256)return {ok:false,motivo:"RELATORIO_HASH_DIVERGENTE",attempt};
 let report;
 try{report=JSON.parse(bytes.toString("utf8"));}catch(e){return {ok:false,motivo:"RELATORIO_TRUNCADO",attempt};}
 if(!report||typeof report!=="object"||report.formato!==REPORT_FORMAT||!iso(report.inicio)||!iso(report.fim))return {ok:false,motivo:"RELATORIO_INCOMPLETO",attempt};
 return {ok:true,report,file:path,sha256:info.sha256,attempt};
}
/** Publicação comprovada: todos os campos exigidos pelo mandato C1A-R3. Devolve null ou o motivo. */
export function publishedProblem(r,commit){
 if(r.resultado!=="DEPLOY_APROVADO"||r.fase!=="CONCLUIDO")return "RESULTADO";
 if(r.modo!=="deploy"||r.perfil!=="corrigir-c1a")return "PERFIL";
 if(r.commit!==commit||!/^[0-9a-f]{40}$/.test(commit))return "COMMIT";
 if(r.possivelAlteracao!==true)return "POSSIVEL_ALTERACAO";
 if(!iso(r.deployIniciado)||!iso(r.fim)||Date.parse(r.fim)<Date.parse(r.deployIniciado)||Date.parse(r.deployIniciado)<Date.parse(r.inicio))return "DATAS";
 if(typeof r.versaoAnterior!=="string"||!r.versaoAnterior)return "VERSAO_ANTERIOR";
 if(typeof r.versaoNova!=="string"||!r.versaoNova||r.versaoNova===r.versaoAnterior)return "VERSAO_NOVA";
 if(r.erro!==undefined&&r.erro!==null)return "ERRO_REGISTRADO";
 if(!Array.isArray(r.checks))return "CHECKS";
 for(const id of REQUIRED_CHECKS){const c=r.checks.filter(x=>x?.id===id);if(c.length!==1||c[0].ok!==true)return "CHECK_"+id;}
 return null;
}
/** Recusa comprovada antes do início da publicação. */
export function refusalProven(read){
 const r=read.report;
 return read.ok&&!read.attempt&&r.resultado==="RECUSADO"&&r.possivelAlteracao===false&&r.deployIniciado===undefined&&r.fase==="PRE_DEPLOY"&&
  typeof r.erro?.codigo==="string";
}
/**
 * Classificação final do ativador. `summary` = linha estruturada do CLI; `exit` = código de saída.
 */
export function classify({dir,summary,exit,commit,started}){
 if(!started)return {etapa:"PILOTO_INTERROMPIDO",possivelAlteracao:false};
 let read;
 try{read=readFinalReport(dir,summary);}catch(e){read={ok:false,motivo:"RELATORIO_ILEGIVEL_"+String(e?.code||"ERRO")};}
 if(read.ok&&exit===0&&summary?.resultado==="DEPLOY_APROVADO"&&summary?.erroRelatorio===null){
  const problem=publishedProblem(read.report,commit);
  if(!problem)return {etapa:"PILOTO_PUBLICADO",possivelAlteracao:true,relatorio:read.file,relatorioSha256:read.sha256,versaoNova:read.report.versaoNova};
  return {etapa:"PILOTO_ESTADO_INCERTO",possivelAlteracao:true,motivo:"RELATORIO_"+problem,relatorio:read.file};
 }
 if(read.ok&&exit!==0&&refusalProven(read)&&summary?.resultado==="RECUSADO"&&summary?.possivelAlteracao===false)
  return {etapa:"PILOTO_INTERROMPIDO",possivelAlteracao:false,codigo:read.report.erro.codigo,relatorio:read.file,relatorioSha256:read.sha256};
 return {etapa:"PILOTO_ESTADO_INCERTO",possivelAlteracao:true,motivo:read.ok?"RESULTADO_"+String(read.report.resultado):read.motivo,
  ...(read.ok?{relatorio:read.file,codigo:read.report.erro?.codigo??null}:{})};
}
