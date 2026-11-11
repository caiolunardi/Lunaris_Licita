// Pré-auditoria REPRODUZÍVEL de código/manifest de ativação, sem rede ou segredos.
// Não atesta configuração Cloudflare; não lê planilhas, arquivos nem D1 remoto.
// Produção já possui D1. Um relatório offline nunca comprova operação remota.
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
const FILES=Object.freeze([
 ["F1","web/ui/worker/f1-identity.mjs"],
 ["F2","web/ui/worker/f2-cadastros.mjs"],
 ["F3","web/ui/worker/f3-finance.mjs"],
 ["F4","web/ui/worker/f4-tenders.mjs"],
 ["F5","web/ui/worker/f5-commercial.mjs"],
 ["F6","web/ui/worker/f6-fulfillment.mjs"],
 ["F7","web/ui/worker/f7-cashflow.mjs"],
 ["F8","web/ui/worker/f8-files.mjs"],
 ["F9","web/ui/worker/f9-tools.mjs"],
 ["F10","web/ui/worker/f10-gabi.mjs"]
]);
const read=(root,path)=>readFileSync(resolve(root,path),"utf8");
export function inspectActivationSource(root,{reader=read}={}){
 const manifest=JSON.parse(reader(root,"wrangler.jsonc"));
 const hml=JSON.parse(reader(root,"wrangler.hml.jsonc"));
 const migration=reader(root,"web/src/r7/migration-dry-run.mjs");
 const moduleGates=FILES.map(([phase,path])=>{
  const s=reader(root,path);
  return Object.freeze({phase,
   localOnly:s.includes('"test_local_only"')&&/localhost|licita\.local\.test/.test(s),
   hmlCandidate:["F1","F2"].includes(phase)&&s.includes('a1RuntimeMode(request,env,'),
   a2Candidate:["F3","F4","F5","F6","F7"].includes(phase)&&s.includes('a2RuntimeMode(request,env,'),
   needsD1:s.includes("DB"),path});
 });
 let candidate="",gate="";
 try{candidate=reader(root,"web/src/hml/a1-candidate.mjs");
     gate=reader(root,"web/ui/worker/a1-runtime-gate.mjs");}
 catch{/* antes da A1 não existem candidatos; conservar a auditoria visual original. */}
 const safeHmlCandidate=candidate.includes("a1IsHmlReady(request,env)")&&
  gate.includes('https://licita-hml.lunaris.dev.br')&&
  gate.includes("A1_HML_STAGE")&&gate.includes("A1_HML_ENABLED")&&
  gate.includes('env.APP_ORIGIN!==A1_HML_ORIGIN')&&
  gate.includes('https://licita.lunaris.dev.br');
 let a2Candidate="",a2Gate="";
 try{a2Candidate=reader(root,"web/src/hml/a2-candidate.mjs");
     a2Gate=reader(root,"web/ui/worker/a2-runtime-gate.mjs");}
 catch{/* antes da A2 não existe candidato; nunca presumir ativação. */}
 const safeA2Candidate=a2Candidate.includes("a2HmlReady(request,env)")&&
  a2Candidate.includes("a2CompanyIsSynthetic(env.DB,route[1])")&&
  a2Candidate.includes("a2ValidateSyntheticMutation(request)")&&
  a2Gate.includes("A2_HML_SCOPE")&&a2Gate.includes("a1IsHmlReady(request,env)")&&
  a2Gate.includes("TESTE - ")&&
  a2Gate.includes('https://licita.lunaris.dev.br');
 const allTenPhasesCannotRunOnProduction=!(
  manifest.d1_databases?.[0]?.database_name==="lunaris-licita-prod" &&
  manifest.vars?.LICITA_PROD_F1F2_ENABLED==="f1_f2_live"
 )&&moduleGates.every(x=>
   x.localOnly||(x.hmlCandidate&&safeHmlCandidate)||
   (x.a2Candidate&&safeA2Candidate));
 const visualOnly=manifest.name==="lunaris-licita"&&
  manifest.main==="./web/ui/worker/index.mjs"&&
  manifest.assets?.binding==="ASSETS"&&
  manifest.assets?.directory==="./web/ui/dist/client"&&
  manifest.workers_dev===false&&manifest.preview_urls===false&&
  !["d1_databases","r2_buckets","vars","env","routes","route","durable_objects","services"]
   .some(key=>Object.hasOwn(manifest,key));
 const prodDb=manifest.d1_databases?.[0];
 const prodConfigured=manifest.name==="lunaris-licita"&&
  manifest.main==="./web/ui/worker/index.mjs"&&
  manifest.workers_dev===false&&manifest.preview_urls===false&&
  prodDb?.binding==="DB"&&prodDb?.database_name==="lunaris-licita-prod"&&
  prodDb?.database_id==="8f844480-af15-4917-9d48-1a0b40e9f7ec"&&
  manifest.vars?.APP_ORIGIN==="https://licita.lunaris.dev.br"&&
  manifest.vars?.LICITA_PROD_F1F2_ENABLED==="f1_f2_live"&&
  manifest.vars?.LICITA_PROD_F3F7_ENABLED==="f3_f7_live";
 const hmlPlaceholder=hml.d1_databases?.[0]?.database_id===
  "00000000-0000-4000-8000-000000000000"&&
  hml.r2_buckets?.[0]?.bucket_name==="lunaris-licita-hml-r2-not-provisioned";
 const importerSyntheticOnly=migration.includes('snapshot.startsWith("synthetic-")')&&
  migration.includes("synthetic_snapshot_row_count_invalid")&&
  migration.includes("synthetic_document_count_invalid")&&
  migration.includes("migrationExecuted:false");
 const blockers=[];
 if(prodConfigured)blockers.push("PROD_D1_CONFIGURADO_SEM_PROVA_OPERACIONAL");
 else if(visualOnly)blockers.push("PROD_SEM_D1_R2_COMO_ESPERADO_VISUAL");
 else blockers.push("MANIFEST_PRODUCAO_NAO_RECONHECIDO");
 if(moduleGates.every(x=>x.localOnly))
  blockers.push("BFF_F1_F10_HOST_LOCAL_ONLY");
 else if(safeHmlCandidate&&moduleGates[0].hmlCandidate&&moduleGates[1].hmlCandidate){
  blockers.push("A1_HML_CANDIDATE_NOT_DEPLOYED");
  if(safeA2Candidate&&moduleGates.slice(2,7).every(x=>x.a2Candidate)){
   blockers.push("A2_HML_CANDIDATE_NOT_DEPLOYED");
   blockers.push("BFF_F8_F10_HOST_LOCAL_ONLY");
  }else blockers.push("BFF_F3_F10_HOST_LOCAL_ONLY");
 }
 if(!allTenPhasesCannotRunOnProduction)
  blockers.push("PRODUCTION_BFF_GATE_UNVERIFIED");
 if(hmlPlaceholder)blockers.push("HML_MANIFEST_APENAS_PLACEHOLDER_GIT");
 if(importerSyntheticOnly)blockers.push("MIGRADOR_REAL_NAO_IMPLEMENTADO");
 // Os gates externos não podem ser inferidos do código. Permanecem manuais.
 blockers.push("E5_E2E_REMOTO_NAO_ATTESTADO");
 blockers.push("E6_INDEPENDENTE_NAO_ATTESTADA");
 blockers.push("BACKUP_RESTORE_E_DOCUMENTOS_NAO_ATTESTADOS");
 return Object.freeze({
  version:1,source:"local_repository_only",
  operationalReady:false,releaseMode:prodConfigured?"prod_configured_unverified":visualOnly?"visual_only":"unverified",
  visualIsolationVerified:visualOnly,
  allTenPhasesLocalOnly:moduleGates.every(x=>x.localOnly),
  allTenPhasesCannotRunOnProduction,
  a1HmlCandidateGuarded:safeHmlCandidate&&moduleGates[0].hmlCandidate&&moduleGates[1].hmlCandidate,
  a1HmlDeployed:false,
  a2HmlCandidateGuarded:safeA2Candidate&&moduleGates.slice(2,7).every(x=>x.a2Candidate),
  a2HmlDeployed:false,
  hmlTemplateStillPlaceholder:hmlPlaceholder,
  realLegacyImporterPresent:false,
  syntheticDryRunOnly:importerSyntheticOnly,
  externalCloudflareChecked:false,sourceDataCopied:false,
  blockerCodes:Object.freeze(blockers)
 });
}
const isMain=process.argv[1]&&
 resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(isMain){
 const report=inspectActivationSource(process.cwd());
 console.log(JSON.stringify(report,null,2));
 if(process.argv.includes("--require-operational"))process.exitCode=report.operationalReady?0:1;
 else if(process.argv.includes("--expect-visual-only"))
  process.exitCode=report.visualIsolationVerified&&report.allTenPhasesCannotRunOnProduction&&
   report.syntheticDryRunOnly&&report.hmlTemplateStillPlaceholder?0:1;
}
