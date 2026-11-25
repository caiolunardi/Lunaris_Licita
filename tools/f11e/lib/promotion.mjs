// F11E — pacote verificavel e mecanismo de promocao para o D1 de producao.
// A promocao REAL usa somente as APIs autenticadas F11B/F11D ja existentes
// (PREVIEW, BEGIN, NEXT, FINISH, anexos, RELEASE); nunca substitui o banco.
import {readFileSync,existsSync,statSync,mkdtempSync,rmSync,readdirSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {ORIGIN,openLocal,applyMigrations,seedOperator,createIdentity,
 companyState,migrationFiles} from "./local-d1.mjs";
import {createApi,releaseConfirmation} from "./protocol.mjs";
import {runFullSequence,SETTLEMENT_MS,refKey} from "./sequence.mjs";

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
// Estado real do D1 PROD (lido em SOMENTE LEITURA e provado pelo laudo do backup):
// ledger d1_migrations, migrations cujo esquema existe FORA do ledger, empresa
// operadora identificada, versao ativa do Worker e janela de validade do backup.
export function prodMigrationState(migrations,ledger=[],foraDoLedger=[]){
 const names=migrations.map(m=>m.name),known=new Set([...ledger,...foraDoLedger]);
 const prefixo=ledger.every((n,i)=>names[i]===n)&&
  foraDoLedger.every((n,i)=>names[ledger.length+i]===n);
 return {prefixo,ledger:[...ledger],foraDoLedger:[...foraDoLedger],
  pendentes:migrations.filter(m=>!known.has(m.name)),
  ingenuas:migrations.filter(m=>!ledger.includes(m.name))};
}
export function ledgerReconciliationSQL(names){
 return "-- F11E: ESCRITA REMOTA (registro de ledger). EXIGE AUTORIZACAO ESPECIFICA DO GESTOR.\n"+
  "-- Registra em d1_migrations migration(s) cujo esquema JA existe em PROD (aplicada(s) fora do ledger),\n"+
  "-- para que `wrangler d1 migrations apply` nao tente recria-las. Nao altera esquema nem dados.\n"+
  names.map(n=>"INSERT INTO d1_migrations(name) SELECT '"+n.replace(/'/g,"")+"' WHERE NOT EXISTS "+
   "(SELECT 1 FROM d1_migrations WHERE name='"+n.replace(/'/g,"")+"');").join("\n")+"\n";
}
export function buildPackage({report,plan,provenance,wrangler,migrations,code,producao=null}){
 const records=plan.summary.records,statements=plan.statements.length;
 const st=producao?prodMigrationState(migrations,producao.ledger,producao.foraDoLedger):null;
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
   empresaId:producao?.empresaId||process.env.F11E_EMPRESA_ID_PRODUCAO||null,
   workerVersaoAtiva:producao?.workerVersaoAtiva||null},
  migrations:{repositorio:migrations,
   pendentesEmProducao:st?st.pendentes:F11_MIGRATIONS.map(n=>migrations.find(m=>m.name===n)||{name:n,ausente:true}),
   ledgerProducao:st?{registradas:st.ledger.length,ultima:st.ledger[st.ledger.length-1]||null,prefixoExato:st.prefixo}:null,
   reconciliacaoLedger:st&&st.foraDoLedger.length?{migrations:st.foraDoLedger,arquivo:"reconciliar-ledger.sql",
    motivo:"esquema presente em PROD (BK6 identico a M001-M"+String(st.ledger.length+st.foraDoLedger.length).padStart(3,"0")+
     ") sem registro em d1_migrations; `migrations apply` tentaria recriar e falharia",
    exigeAutorizacao:true,grava:true}:null,
   evidencia:st?"R153 (somente leitura + laudo do backup): ledger M001-M"+String(st.ledger.length).padStart(3,"0")+
    (st.foraDoLedger.length?", fora do ledger "+st.foraDoLedger.join(","):"")+"; pendentes "+st.pendentes.map(m=>m.name.slice(0,4)).join(","):
    "R148 (somente leitura): 0/4 tabelas F11 no D1 PROD; reconfirmar antes de aplicar.",
   verificar:"wrangler d1 migrations list "+PROD_D1_NAME+" --remote   # LEITURA",
   aplicar:"wrangler d1 migrations apply "+PROD_D1_NAME+" --remote   # EXIGE AUTORIZACAO + BACKUP"},
  identidadeD1:{esperado:{nome:wrangler.d1Name,id:wrangler.d1Id},
   verificar:"wrangler d1 info "+PROD_D1_NAME+" --json   # LEITURA: uuid deve ser "+wrangler.d1Id,
   flagsF11NoWranglerJsonc:wrangler.f11VarsInConfig},
  ocupacao:{arquivo:"ocupacao.sql",criterio:"todas as contagens 0 e empresa_ativa=1",
   reforcoNoServidor:"BEGIN recusa destination_must_be_empty e company_already_inactive"},
  backup:{obrigatorio:true,
   passos:["node tools/f11e/prod-readonly.mjs preflight --saida <dir-privado>   # SOMENTE LEITURA: identidade, isolamento, operadora, ocupacao, inventario pre",
    "node tools/f11e/prod-readonly.mjs export --saida <dir-privado> --copia <dir-privado-2>   # wrangler d1 export "+PROD_D1_NAME+" --remote (unico)",
    "node tools/f11e/prod-readonly.mjs pos --saida <dir-privado>   # inventario pos-export + backup-metadados.json (f11e-backup-d1-2)",
    "docker compose run --rm migrador verificar-backup ... : restaura em SQLite descartavel local e exige BK1-BK9 (cobertura integral)"],
   prova:"SHA-256 sozinho NAO e aceito: backup_check.py exige restauracao, integrity_check, foreign_key_check, "+
    "d1_migrations igual ao remoto, esquema igual as migrations e ao remoto, identidade/janela do export, "+
    "contagem e impressao digital de conteudo de TODAS as tabelas de aplicacao iguais antes e depois do export, "+
    "e empresa ativa e vazia",
   validade:"backup vale por 24 h a partir do fim do export (BK7); vencido => novo export e novo laudo",
   recuperacao:"Antes do RELEASE a empresa fica inativa: interromper, conferir PROGRESS; "+
    "em ultimo caso restaurar o backup verificado com autorizacao expressa (nunca apagar a fonte)."},
  travaF11:{arquivo:"web/ui/worker/f11-prod-release-gate.mjs",estado:"R155: allowlist rota+metodo (PROGRESS, PREVIEW, BEGIN, NEXT, FINISH, anexos F11D); F11_PRODUCTION_RELEASE_LOCKED=true",
   requisito:"Importacao exige o deploy R155 (allowlist) e flags "+
    "LICITA_PROD_F11_* temporarias, incluindo LICITA_PROD_F11_IMPORT_APPROVED_FINGERPRINT="+
    plan.fingerprint},
  execucao:[
   {fase:"PREVIEW",descricao:"servidor recalcula o plano; fingerprint deve ser "+plan.fingerprint,grava:false},
   {fase:"BEGIN",descricao:"confirmacao 'IMPORTAR "+records+" REGISTROS'; empresa fica INATIVA",grava:true},
   {fase:"NEXT",descricao:Math.ceil(statements/16)+" lotes de ate 16 statements, cursor CAS; retomavel por PROGRESS",grava:true},
   {fase:"FINISH",descricao:"verifyImport; estado CONFERENCIA; empresa continua inativa",grava:true},
   {fase:"ANEXOS F11D",descricao:plan.summary.attachmentsPending+" PDFs reais com SHA-256 e copia Drive verificada",grava:true},
   {fase:"CONFERENCIA DOCUMENTAL",descricao:"legacy-attachments/progress: 0 restantes, 0 intencoes pendentes",grava:false},
   {fase:"RELEASE",descricao:"'LIBERAR "+records+" REGISTROS' somente com 0 anexos pendentes, 0 revisao financeira e confirmacao propria (--liberar)",grava:true},
   {fase:"POS-RELEASE",descricao:"PROGRESS: job LIBERADO; empresa ativa",grava:false}],
  documentos:(provenance.documentos||[]).map(d=>({aba:d.aba,idOrigem:d.idOrigem,campo:d.campo,
   sha256:d.sha256,bytes:d.bytes})),
  posImportacao:{arquivo:"pos-importacao.sql"},
  preRelease:{arquivo:"pre-release.sql",criterio:"documentos VERIFICADOS = anexos, 0 pendentes, job CONFERENCIA, "+
   "financeiro do pacote e empresa inativa; qualquer divergencia => NAO liberar"},
  rollback:producao?{workerVersaoAtiva:producao.workerVersaoAtiva,workerImplantadoEm:producao.workerImplantadoEm||null,
   comandoWorker:"wrangler rollback "+(producao.workerVersaoAtiva||"<versao>")+"   # EXIGE AUTORIZACAO",
   dados:"Antes do RELEASE: empresa inativa, interromper; restaurar o backup verificado somente com autorizacao expressa",
   backupValidoAte:producao.backupValidoAte||null}:null,
  interrupcao:{condicoes:["PREVIEW com fingerprint diferente do pacote","identidade do D1 divergente",
   "empresa nao vazia ou ja inativa antes do BEGIN","qualquer 4xx/5xx que nao seja *_check_progress/checkpoint_changed",
   "verifyImport falhou no FINISH","contagens pos-importacao diferentes do esperado",
   "backup sem prova de restauracao (BK1-BK9)","PDF local diferente do SHA-256 do pacote",
   "intencao F11D pendente sem recuperacao conclusiva"],
   recuperacao:["Reler PROGRESS e repetir NEXT com expectedCursor do servidor",
    "Upload incerto: legacy-attachments/progress e recover da intencao apos 5 min; nunca nova intencao para o mesmo arquivo",
    "Resposta de upload perdida: reenviar a MESMA intencao (replay idempotente)",
    "RELEASE incerto: reler PROGRESS (LIBERADO ou CONFERENCIA) antes de qualquer nova tentativa",
    "Nunca reenviar lote sem reler o checkpoint","Empresa permanece inativa ate RELEASE",
    "Mudanca de snapshot exige novo pacote, nova auditoria e nova aprovacao"]}
 };
 const fingerprint=sha256(stableStringify({origem:body.origem,importacao:body.importacao,
  auditoria:body.auditoria,codigo:body.codigo,documentos:body.documentos,
  migrations:migrations.map(m=>[m.name,m.sha256])}));
 return {...body,pacoteFingerprint:fingerprint};
}
// R155: PREVIEW remoto (servidor) x pacote. Qualquer divergencia bloqueia o BEGIN.
export function comparePreview(pkg,data){
 const s=data?.summary||{},i=pkg.importacao,o=pkg.origem,div=[];
 const eq=(k,a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))div.push(k);};
 eq("fingerprint",data?.fingerprint,i.fingerprint);
 eq("registros",s.records,i.registros);eq("abas",s.tabs,o.abas);eq("campos",s.fields,o.campos);
 eq("anexos",s.attachmentsPending,i.anexos);eq("financeiro",s.financial,i.financeiro);
 eq("porAba",s.sourceCounts,o.porAba);
 if(s.blocked!==false)div.push("bloqueado");
 if(s.sendEmail!==false)div.push("envio_de_email");
 if(Array.isArray(s.issues)&&s.issues.length)div.push("issues");
 return div;
}
// Validacao PURA das condicoes de promocao (testada sem rede).
export function preReleaseSQL(pkg){
 const f=pkg.importacao.financeiro;
 return ["-- F11E: SOMENTE LEITURA apos ANEXOS F11D e ANTES do RELEASE. Valores esperados nos comentarios.",
  "SELECT COUNT(*) FROM legado_anexos_pendentes WHERE empresa_id=:empresa AND estado='VERIFICADO'; -- "+pkg.importacao.anexos,
  "SELECT COUNT(*) FROM legado_anexos_pendentes WHERE empresa_id=:empresa AND estado<>'VERIFICADO'; -- 0",
  "SELECT estado FROM f11_migracao_jobs WHERE empresa_id=:empresa; -- CONFERENCIA",
  "SELECT COUNT(*),SUM(valor_nominal_cent) FROM titulos_pagar WHERE empresa_id=:empresa; -- "+f.titles+", "+f.totalNominalCent,
  "SELECT COUNT(*),SUM(valor_pago_cent) FROM titulo_baixas WHERE empresa_id=:empresa AND origem_dado='LEGADO'; -- "+
   f.paymentsRecognized+", "+f.totalRecognizedPaidCent,
  "SELECT ativo FROM empresas WHERE id=:empresa; -- 0",""].join("\n");
}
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
 // SHA-256 nao basta: exige o laudo do backup_check.py (restauracao + BK1-BK9) do MESMO arquivo/alvo.
 const bk=opts.backupLaudo;
 if(!bk||bk.formato!=="f11e-verificacao-backup-2"||bk.aprovado!==true||
  (bk.checks||[]).length!==9||bk.checks.some(c=>c.status!=="PASS")||
  bk.arquivoSha256!==opts.backupSha256||bk.d1Id!==opts.d1Id||bk.empresa!==opts.empresa||
  JSON.stringify(bk.migrationsForaDoLedger||[])!==JSON.stringify(pkg.migrations?.reconciliacaoLedger?.migrations||[]))
  errors.push("backup_sem_prova_de_restauracao");
 if(pkg.destino?.empresaId&&opts.empresa!==pkg.destino.empresaId)errors.push("empresa_diferente_do_pacote");
 if(pkg.migrations?.reconciliacaoLedger&&env.F11E_LEDGER_RECONCILIADO!==pkg.pacoteFingerprint)
  errors.push("ledger_d1_migrations_nao_reconciliado");
 if(env.F11E_PROMOCAO_AUTORIZADA!==pkg.pacoteFingerprint)errors.push("autorizacao_expressa_ausente");
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(opts.empresa||""))errors.push("empresa_producao_ausente");
 if(!env.F11E_ACCESS_COOKIE)errors.push("sessao_access_da_operadora_ausente");
 if(!networkAvailable)errors.push("sem_rede_use_servico_promotor");
 return errors;
}
// Ensaio do mecanismo em D1 LOCAL que imita PROD: M001-M015 aplicadas,
// empresa ativa e vazia, M016-M018 pendentes aplicadas pelo plano do pacote, e a
// sequencia COMPLETA (dados, anexos F11D, conferencia documental, RELEASE).
// documentos: Map refKey -> {name,bytes,sha256} somente de PDFs reais verificados.
export async function rehearsal({pkg,book,documentos=new Map(),tmpRoot="/tmp",
 company="f11e-ensaio-producao",log=()=>{}}){
 const dir=mkdtempSync(join(tmpRoot,"f11e-ensaio-"));
 const steps=[];const ok=(id,nome,pass,detalhe={})=>steps.push({id,nome,status:pass?"PASS":"FAIL",detalhe});
 let local,sequencia=null;
 try{
  const identity=createIdentity();
  local=await openLocal({persist:dir,company,identity});
  const pend=(pkg.migrations.pendentesEmProducao||[]).map(m=>m.name);
  const fora=pkg.migrations.reconciliacaoLedger?.migrations||[];
  const base=await applyMigrations(local.db,"migrations",{filter:n=>!pend.includes(n)});
  // Reproduz o ledger REAL de PROD: esquema presente, registro ausente (aplicada fora do ledger).
  for(const n of fora)await local.db.prepare("DELETE FROM d1_migrations WHERE name=?").bind(n).run();
  const ledger=(await local.db.prepare("SELECT COUNT(*) AS n FROM d1_migrations").first()).n;
  await seedOperator(local.db,company,{label:"Ensaio local de producao"});
  const missing=[];
  for(const t of ["f11_migracao_jobs","f11_migracao_passos","legado_linhas"]){
   const r=await local.db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name=?").bind(t).first();
   if(!r.n)missing.push(t);
  }
  const ledgerEsperado=pkg.migrations.ledgerProducao?.registradas??ledger;
  const files=migrationFiles("migrations");
  // R155: PROD com ledger COMPLETO (M001-M018, sem pendentes). O ensaio parte do mesmo estado:
  // todas as tabelas F11 presentes, ledger = repositorio, nada fora do ledger. Mais estrito, nao mais fraco.
  const ledgerCompleto=pend.length===0&&!fora.length;
  ok("E1",ledgerCompleto?"Ensaio parte do estado de PROD: ledger d1_migrations completo, igual ao de PROD e ao repositorio":
   "Ensaio parte do estado de PROD: sem tabelas F11 e ledger d1_migrations igual ao de PROD",
   ledgerCompleto?(missing.length===0&&ledger===ledgerEsperado&&ledger===files.length&&
    pkg.migrations.ledgerProducao?.registradas===files.length):(missing.length>=2&&ledger===ledgerEsperado),
   {migrationsBase:base.applied.length,tabelasF11Ausentes:missing.length,ledger,ledgerEsperado,foraDoLedger:fora.length,
    ledgerCompleto});
  const shaOk=pend.length>0&&pend.every(n=>files.find(f=>f.name===n)?.sha256===
   pkg.migrations.pendentesEmProducao.find(m=>m.name===n)?.sha256);
  // Sem reconciliar o ledger, `migrations apply` tentaria recriar a migration fora do ledger e falharia.
  let ingenua="nao_aplicavel";
  if(fora.length){
   try{await applyMigrations(local.db,"migrations",{filter:n=>n===fora[0]});ingenua="aplicou";}
   catch(e){ingenua=/already exists/i.test(String(e?.message))?"falha_ja_existe":"falha_outra";}
   for(const n of fora)await local.db.prepare("INSERT INTO d1_migrations(name) SELECT ?1 WHERE NOT EXISTS "+
    "(SELECT 1 FROM d1_migrations WHERE name=?1)").bind(n).run();
  }
  const applied=await applyMigrations(local.db,"migrations",{filter:n=>pend.includes(n)});
  const total=(await local.db.prepare("SELECT COUNT(*) AS n FROM d1_migrations").first()).n;
  const names=(await local.db.prepare("SELECT name FROM d1_migrations ORDER BY id").all()).results.map(r=>r.name);
  const prefixoExato=names.length===files.length&&names.every((n,i)=>n===files[i].name);
  ok("E2",ledgerCompleto?"Nenhuma migration pendente: nada aplicado, ledger final = repositorio (prefixo exato)":
   "Migrations pendentes conferidas por SHA-256 e aplicadas apos reconciliar o ledger (local)",
   ledgerCompleto?(applied.applied.length===0&&total===files.length&&prefixoExato):
   (shaOk&&applied.applied.length===pend.length&&total===files.length&&(fora.length?ingenua==="falha_ja_existe":true)),
   {aplicadas:applied.applied,ledgerFinal:total,repositorio:files.length,prefixoExato,
    reconciliadas:fora,applySemReconciliar:ingenua});
  const occ=await local.db.prepare(occupancySQL().split("\n").slice(1).join("\n")
   .replaceAll(":empresa","?1")).bind(company).first();
  const busy=Object.entries(occ).filter(([k,v])=>k!=="empresa_ativa"&&Number(v)!==0).length;
  ok("E3","Verificacao de ocupacao (ocupacao.sql): empresa ativa e vazia",
   busy===0&&occ.empresa_ativa===1,{tabelasOcupadas:busy,empresaAtiva:occ.empresa_ativa});
  const api=createApi({dispatch:local.dispatch,origin:ORIGIN,company,
   auth:()=>({"cf-access-jwt-assertion":identity.token()})});
  const waitSettlement=(_retry,intentId)=>api.recover(intentId,{clockOffsetMs:SETTLEMENT_MS+60000});
  // 1a passada: SEM confirmacao de RELEASE -> deve parar antes de liberar.
  sequencia=await runFullSequence(api,{pkg,book,documentos,waitSettlement,
   approve:fp=>local.approve(fp),log});
  const dados=sequencia.etapas.find(e=>e.id==="S5");
  ok("E4","PREVIEW/BEGIN/NEXT/FINISH e conferencia dos dados pela sequencia de promocao",
   dados?.status==="PASS",{estado:sequencia.estado,etapas:sequencia.etapas.map(e=>e.id+":"+e.status).join(",")});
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
  const todos=pkg.importacao.anexos===documentos.size;
  if(!todos){
   const st=await companyState(local.db,company);
   const rel=await api.release(pkg.importacao.fingerprint,releaseConfirmation(pkg.importacao.registros));
   ok("E6","Sem todos os PDFs reais: sequencia para em BLOQUEADA_POR_FONTE e RELEASE e recusado",
    sequencia.estado==="BLOQUEADA_POR_FONTE"&&rel.status===409&&rel.data.error==="attachments_not_reconciled"&&
    st.ativo===0,{estado:sequencia.estado,semArquivo:(sequencia.semArquivo||[]).length,
     release:rel.status+" "+(rel.data.error||""),ativo:st.ativo});
  }else{
   ok("E6","Todos os PDFs conferidos: sequencia aguarda confirmacao propria antes do RELEASE",
    sequencia.estado==="AGUARDANDO_CONFIRMACAO_RELEASE"&&(await companyState(local.db,company)).ativo===0,
    {estado:sequencia.estado});
   const pre=preReleaseSQL(pkg).split("\n").filter(l=>l.startsWith("SELECT"));
   let preOk=0;const preDiv=[];
   for(const line of pre){
    const [sql,comment]=line.split("; --");
    const r=await local.db.prepare(sql.replaceAll(":empresa","?1")).bind(company).raw();
    const got=(r[0]||[]).map(String).join(", "),want=comment.trim();
    if(got===want)preOk++;else preDiv.push({sql:sql.slice(0,50),got,want});
   }
   ok("E6b","Conferencia pre-RELEASE (pre-release.sql): documentos, job, financeiro e empresa inativa",
    preOk===pre.length,{conferidas:preOk,total:pre.length,divergencias:preDiv.slice(0,3)});
   const fim=await runFullSequence(api,{pkg,book,documentos,waitSettlement,
    releaseConfirm:releaseConfirmation(pkg.importacao.registros),log});
   const st=await companyState(local.db,company);
   ok("E7","Retomada com confirmacao: conferencia documental, RELEASE e pos-RELEASE",
    fim.estado==="LIBERADO"&&st.ativo===1,{estado:fim.estado,ativo:st.ativo,
     etapas:fim.etapas.map(e=>e.id+":"+e.status).join(",")});
   sequencia=fim;
  }
 }catch(e){steps.push({id:"EX",nome:"Execucao do ensaio",status:"FAIL",
  detalhe:{erro:String(e?.message||e).slice(0,200)}});}
 finally{try{await local?.dispose();}catch{} rmSync(dir,{recursive:true,force:true});}
 return steps;
}
