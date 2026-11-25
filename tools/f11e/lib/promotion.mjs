// F11E — pacote verificavel e mecanismo de promocao para o D1 de producao.
// A promocao REAL usa somente as APIs autenticadas F11B/F11D ja existentes
// (PREVIEW, BEGIN, NEXT, FINISH, anexos, RELEASE); nunca substitui o banco.
import {readFileSync,existsSync,statSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {ORIGIN,openLocal,applyMigrations,seedOperator,createIdentity,
 companyState,migrationFiles} from "./local-d1.mjs";
import {createApi,previewAndBegin,runNext,finish,releaseConfirmation} from "./protocol.mjs";

export const PROD_WORKER="lunaris-licita";
export const PROD_D1_NAME="lunaris-licita-prod";
export const F11_MIGRATIONS=["0016_f11_legado_staging.sql","0017_f11_lotes_retomaveis.sql",
 "0018_f11d_intencoes_pendentes.sql"];
// Copia da lista destinationEmpty() de web/ui/worker/f11-batched-import.mjs
// (teste f11e.test.mjs garante que permanecem iguais).
export const EMPTY_TABLES=Object.freeze([
 "orgaos","fornecedores","licitacoes","empenhos","compras",
 "envios","notas_fiscais","titulos_pagar","contas_receber","recebimentos",
 "recorrencias","cotacoes_precos","fluxo_receita_regras",
 "fluxo_receita_lancamentos","fluxo_receita_eventos","financeiro_anexos",
 "documentos","notificacoes_envios","notificacoes_preferencias",
 "notificacoes_destinatarios","lotes_migracao",
 "migracao_referencias","migracao_itens","legado_linhas","legado_anexos_pendentes"
]);
export const sha256=b=>createHash("sha256").update(b).digest("hex");
export function stableStringify(v){
 if(Array.isArray(v))return "["+v.map(stableStringify).join(",")+"]";
 if(v&&typeof v==="object")return "{"+Object.keys(v).sort().map(k=>
  JSON.stringify(k)+":"+stableStringify(v[k])).join(",")+"}";
 return JSON.stringify(v??null);
}
export function confirmationText(pkg){
 return "PROMOVER "+pkg.importacao.registros+" REGISTROS EM "+PROD_D1_NAME+
  " FINGERPRINT "+pkg.importacao.fingerprint.slice(0,12);
}
export function readWrangler(root="."){
 const cfg=JSON.parse(readFileSync(join(root,"wrangler.jsonc"),"utf8"));
 const d1=cfg.d1_databases?.[0]||{};
 return {worker:cfg.name,d1Name:d1.database_name,d1Id:d1.database_id,
  appOrigin:cfg.vars?.APP_ORIGIN,f11VarsInConfig:Object.keys(cfg.vars||{})
   .filter(k=>/F11|SINGLE_OPERATOR/.test(k))};
}
export function occupancySQL(){
 const parts=EMPTY_TABLES.map(t=>"(SELECT COUNT(*) FROM "+t+" WHERE empresa_id=:empresa) AS "+t);
 parts.push("(SELECT COUNT(*) FROM eventos_auditoria WHERE empresa_id=:empresa AND origem_dado='LEGADO') AS eventos_legado");
 parts.push("(SELECT COUNT(*) FROM operacoes WHERE empresa_id=:empresa AND origem_dado='LEGADO') AS operacoes_legado");
 parts.push("(SELECT ativo FROM empresas WHERE id=:empresa) AS empresa_ativa");
 return "-- F11E: SOMENTE LEITURA. Esperado: todas as contagens 0 e empresa_ativa=1.\nSELECT "+
  parts.join(",\n ")+";\n";
}
export function postImportSQL(pkg){
 const f=pkg.importacao.financeiro;
 return ["-- F11E: SOMENTE LEITURA apos FINISH. Valores esperados nos comentarios.",
  "SELECT estado,cursor,total_statements,total_registros FROM f11_migracao_jobs WHERE empresa_id=:empresa; -- CONFERENCIA, "+
   pkg.importacao.statements+", "+pkg.importacao.statements+", "+pkg.importacao.registros,
  "SELECT COUNT(*) FROM legado_linhas WHERE empresa_id=:empresa; -- "+pkg.importacao.registros,
  "SELECT COUNT(*) FROM migracao_referencias WHERE empresa_id=:empresa; -- "+pkg.importacao.registros,
  "SELECT COUNT(*),SUM(valor_nominal_cent) FROM titulos_pagar WHERE empresa_id=:empresa; -- "+
   f.titles+", "+f.totalNominalCent,
  "SELECT COUNT(*),SUM(valor_pago_cent) FROM titulo_baixas WHERE empresa_id=:empresa AND origem_dado='LEGADO'; -- "+
   f.paymentsRecognized+", "+f.totalRecognizedPaidCent,
  "SELECT COUNT(*) FROM legado_anexos_pendentes WHERE empresa_id=:empresa; -- "+pkg.importacao.anexos,
  "SELECT COUNT(*) FROM f11_migracao_passos WHERE empresa_id=:empresa; -- "+pkg.importacao.nextEstimados,
  "SELECT ativo FROM empresas WHERE id=:empresa; -- 0 ate RELEASE",""].join("\n");
}
export function buildPackage({report,plan,provenance,wrangler,migrations,code}){
 const records=plan.summary.records,statements=plan.statements.length;
 const body={
  formato:"f11e-pacote-promocao-1",
  origem:{titulo:provenance.manifest?.source_title||null,tipo:provenance.manifest?.source_type||null,
   rowsJsonSha256:provenance.rowsSha256,rowsJsonBytes:provenance.rowsBytes,
   xlsxSha256:provenance.xlsxSha256||null,manifestoSha256:provenance.manifestSha256,
   abas:plan.summary.tabs,campos:plan.summary.fields,registros:records,
   porAba:plan.summary.sourceCounts},
  importacao:{fingerprint:plan.fingerprint,versaoPlano:"f11-legacy-v2-tenant-ids",
   registros:records,statements,tamanhoLote:16,nextEstimados:Math.ceil(statements/16),
   anexos:plan.summary.attachmentsPending,financeiro:plan.summary.financial,
   loteEIdsDependemDaEmpresa:true,
   notificacoesHistoricasNuncaEnviadas:plan.summary.sendEmail===false},
  auditoria:{relatorioId:report.id,resultado:report.resultado.geral,
   dados:report.resultado.dados,documentos:report.resultado.documentos,
   motivos:report.resultado.motivos,falhasCriticas:report.auditoria?.resumo?.falhasCriticas??null,
   conteudoDigestLocal:report.auditoria?.conteudo?.digest||null},
  codigo:code,
  destino:{worker:wrangler.worker,d1Nome:wrangler.d1Name,d1Id:wrangler.d1Id,
   appOrigin:wrangler.appOrigin,operadora:"lunaris.licitacoes@gmail.com",
   empresaId:process.env.F11E_EMPRESA_ID_PRODUCAO||null},
  migrations:{repositorio:migrations,
   pendentesEmProducao:F11_MIGRATIONS.map(n=>migrations.find(m=>m.name===n)||{name:n,ausente:true}),
   evidencia:"R148 (somente leitura): 0/4 tabelas F11 no D1 PROD; reconfirmar antes de aplicar.",
   verificar:"wrangler d1 migrations list "+PROD_D1_NAME+" --remote   # LEITURA",
   aplicar:"wrangler d1 migrations apply "+PROD_D1_NAME+" --remote   # EXIGE AUTORIZACAO + BACKUP"},
  identidadeD1:{esperado:{nome:wrangler.d1Name,id:wrangler.d1Id},
   verificar:"wrangler d1 info "+PROD_D1_NAME+" --json   # LEITURA: uuid deve ser "+wrangler.d1Id,
   flagsF11NoWranglerJsonc:wrangler.f11VarsInConfig},
  ocupacao:{arquivo:"ocupacao.sql",criterio:"todas as contagens 0 e empresa_ativa=1",
   reforcoNoServidor:"BEGIN recusa destination_must_be_empty e company_already_inactive"},
  backup:{obrigatorio:true,
   passos:["wrangler d1 export "+PROD_D1_NAME+" --remote --output <arquivo-privado.sql>",
    "Calcular SHA-256 do arquivo e guardar segunda copia privada",
    "Restaurar em D1/SQLite descartavel LOCAL e conferir contagens antes do BEGIN",
    "Registrar versao ativa do Worker (wrangler deployments status) para rollback"],
   recuperacao:"Antes do RELEASE a empresa fica inativa: interromper, conferir PROGRESS; "+
    "em ultimo caso restaurar o backup verificado com autorizacao expressa (nunca apagar a fonte)."},
  travaF11:{arquivo:"web/ui/worker/f11-prod-release-gate.mjs",estado:"F11_PRODUCTION_ROUTES_LOCKED=true",
   requisito:"Promocao so funciona apos deploy autorizado que destrave as rotas F11 e flags "+
    "LICITA_PROD_F11_* temporarias, incluindo LICITA_PROD_F11_IMPORT_APPROVED_FINGERPRINT="+
    plan.fingerprint},
  execucao:[
   {fase:"PREVIEW",descricao:"servidor recalcula o plano; fingerprint deve ser "+plan.fingerprint,grava:false},
   {fase:"BEGIN",descricao:"confirmacao 'IMPORTAR "+records+" REGISTROS'; empresa fica INATIVA",grava:true},
   {fase:"NEXT",descricao:Math.ceil(statements/16)+" lotes de ate 16 statements, cursor CAS; retomavel por PROGRESS",grava:true},
   {fase:"FINISH",descricao:"verifyImport; estado CONFERENCIA; empresa continua inativa",grava:true},
   {fase:"ANEXOS F11D",descricao:plan.summary.attachmentsPending+" PDFs reais com SHA-256 e copia Drive verificada",grava:true},
   {fase:"RELEASE",descricao:"'LIBERAR "+records+" REGISTROS' somente com 0 anexos pendentes e 0 revisao financeira",grava:true}],
  posImportacao:{arquivo:"pos-importacao.sql"},
  interrupcao:{condicoes:["PREVIEW com fingerprint diferente do pacote","identidade do D1 divergente",
   "empresa nao vazia ou ja inativa antes do BEGIN","qualquer 4xx/5xx que nao seja *_check_progress/checkpoint_changed",
   "verifyImport falhou no FINISH","contagens pos-importacao diferentes do esperado",
   "backup ausente ou sem SHA-256 conferido"],
   recuperacao:["Reler PROGRESS e repetir NEXT com expectedCursor do servidor",
    "Nunca reenviar lote sem reler o checkpoint","Empresa permanece inativa ate RELEASE",
    "Mudanca de snapshot exige novo pacote, nova auditoria e nova aprovacao"]}
 };
 const fingerprint=sha256(stableStringify({origem:body.origem,importacao:body.importacao,
  auditoria:body.auditoria,codigo:body.codigo,migrations:migrations.map(m=>[m.name,m.sha256])}));
 return {...body,pacoteFingerprint:fingerprint};
}
// Validacao PURA das condicoes de promocao (testada sem rede).
export function validatePromotion({pkg,bookBytes,opts={},wrangler,env={},networkAvailable=false}){
 const errors=[];
 if(!pkg||pkg.formato!=="f11e-pacote-promocao-1")return ["pacote_invalido"];
 if(!bookBytes||sha256(bookBytes)!==pkg.origem.rowsJsonSha256)errors.push("snapshot_do_pacote_alterado");
 if(opts.alvo!=="cloudflare")return errors;
 if(pkg.auditoria.resultado!=="APROVADO")errors.push("auditoria_nao_aprovada");
 if(opts.fingerprint!==pkg.importacao.fingerprint)errors.push("fingerprint_nao_confere");
 if(opts.pacote!==pkg.pacoteFingerprint)errors.push("pacote_fingerprint_nao_confere");
 if(!wrangler||opts.d1Id!==wrangler.d1Id||opts.d1Id!==pkg.destino.d1Id||
  wrangler.d1Name!==PROD_D1_NAME)errors.push("identidade_d1_nao_confere");
 if(opts.confirmar!==confirmationText(pkg))errors.push("confirmacao_explicita_ausente");
 if(!opts.backup||!existsSync(opts.backup)||statSync(opts.backup).size<1)
  errors.push("backup_ausente");
 else if(sha256(readFileSync(opts.backup))!==opts.backupSha256)errors.push("backup_sha256_nao_confere");
 if(env.F11E_PROMOCAO_AUTORIZADA!==pkg.pacoteFingerprint)errors.push("autorizacao_expressa_ausente");
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(opts.empresa||""))errors.push("empresa_producao_ausente");
 if(!env.F11E_ACCESS_COOKIE)errors.push("sessao_access_da_operadora_ausente");
 if(!networkAvailable)errors.push("sem_rede_use_servico_promotor");
 return errors;
}
// Ensaio do mecanismo em D1 LOCAL que imita PROD: M001-M015 aplicadas,
// empresa ativa e vazia, M016-M018 pendentes aplicadas pelo plano do pacote.
export async function rehearsal({pkg,book,tmpRoot="/tmp",company="f11e-ensaio-producao",log=()=>{}}){
 const dir=mkdtempSync(join(tmpRoot,"f11e-ensaio-"));
 const steps=[];const ok=(id,nome,pass,detalhe={})=>steps.push({id,nome,status:pass?"PASS":"FAIL",detalhe});
 let local;
 try{
  const identity=createIdentity();
  local=await openLocal({persist:dir,company,identity});
  const base=await applyMigrations(local.db,"migrations",{filter:n=>!F11_MIGRATIONS.includes(n)});
  await seedOperator(local.db,company,{label:"Ensaio local de producao"});
  const missing=[];
  for(const t of ["f11_migracao_jobs","f11_migracao_passos","legado_linhas"]){
   const r=await local.db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name=?").bind(t).first();
   if(!r.n)missing.push(t);
  }
  ok("E1","Ensaio parte de um D1 sem as tabelas F11 (como PROD na R148)",missing.length>=2,
   {migrationsBase:base.applied.length,tabelasF11Ausentes:missing.length});
  const files=migrationFiles("migrations");
  const shaOk=F11_MIGRATIONS.every(n=>files.find(f=>f.name===n)?.sha256===
   pkg.migrations.pendentesEmProducao.find(m=>m.name===n)?.sha256);
  const applied=await applyMigrations(local.db,"migrations",{filter:n=>F11_MIGRATIONS.includes(n)});
  ok("E2","Migrations pendentes M016-M018 conferidas por SHA-256 e aplicadas (local)",
   shaOk&&applied.applied.length===3,{aplicadas:applied.applied});
  const occ=await local.db.prepare(occupancySQL().split("\n").slice(1).join("\n")
   .replaceAll(":empresa","?1")).bind(company).first();
  const busy=Object.entries(occ).filter(([k,v])=>k!=="empresa_ativa"&&Number(v)!==0).length;
  ok("E3","Verificacao de ocupacao (ocupacao.sql): empresa ativa e vazia",
   busy===0&&occ.empresa_ativa===1,{tabelasOcupadas:busy,empresaAtiva:occ.empresa_ativa});
  const api=createApi({dispatch:local.dispatch,origin:ORIGIN,company,
   auth:()=>({"cf-access-jwt-assertion":identity.token()})});
  const b=await previewAndBegin(api,{book,fingerprint:pkg.importacao.fingerprint,
   approve:fp=>local.approve(fp),log});
  const run=await runNext(api,{book,fingerprint:pkg.importacao.fingerprint,job:b.job,log});
  const f=await finish(api,{book,fingerprint:pkg.importacao.fingerprint});
  ok("E4","PREVIEW/BEGIN/NEXT/FINISH pelo cliente de promocao",f.reconciled===true&&
   run.job.cursor===pkg.importacao.statements&&run.nextOk===pkg.importacao.nextEstimados,
   {next:run.nextOk,esperado:pkg.importacao.nextEstimados});
  const post=postImportSQL(pkg).split("\n").filter(l=>l.startsWith("SELECT"));
  let postOk=0;
  for(const line of post){
   const [sql,comment]=line.split("; --");
   const r=await local.db.prepare(sql.replaceAll(":empresa","?1")).bind(company).raw();
   const got=r[0].map(String).join(", "),want=comment.trim().replace(" ate RELEASE","");
   if(got===want)postOk++;else log("POS_IMPORTACAO_DIVERGE",{sql:sql.slice(0,60),got,want});
  }
  ok("E5","Conferencia pos-importacao (pos-importacao.sql) com os valores do pacote",
   postOk===post.length,{conferidas:postOk,total:post.length});
  const rel=await api.release(pkg.importacao.fingerprint,releaseConfirmation(pkg.importacao.registros));
  const st=await companyState(local.db,company);
  ok("E6","RELEASE respeita pendencias documentais (empresa segue inativa)",
   pkg.importacao.anexos>0?rel.status===409&&st.ativo===0:rel.status===200,
   {status:rel.status,error:rel.data.error,ativo:st.ativo});
 }catch(e){steps.push({id:"EX",nome:"Execucao do ensaio",status:"FAIL",
  detalhe:{erro:String(e?.message||e).slice(0,200)}});}
 finally{try{await local?.dispose();}catch{} rmSync(dir,{recursive:true,force:true});}
 return steps;
}
