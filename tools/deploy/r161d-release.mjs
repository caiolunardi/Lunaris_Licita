#!/usr/bin/env node
// R161D: procedimento produtivo explícito. Executar somente na máquina autenticada do gestor,
// depois de CI aprovada, main integrada, build limpo e pausa de operações da empresa.
// Não restaura nem repete migration/deploy em caso de resultado incerto.
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync,readdirSync,mkdirSync,mkdtempSync,copyFileSync,realpathSync} from "node:fs";
import {resolve,join,relative,isAbsolute,sep} from "node:path";
import {fileURLToPath} from "node:url";
import {runGuard} from "./prod-deploy.mjs";
import {query,snapshot,PROD_NAME} from "../f11e/prod-readonly.mjs";
import {buildMigrationManifest} from "../d1-hml-preflight.mjs";

const root=resolve(fileURLToPath(new URL("../..",import.meta.url)));
const require=(ok,code)=>{if(!ok)throw Error(code);};
const sha=p=>createHash("sha256").update(readFileSync(p)).digest("hex");
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const schemaMap=s=>Object.fromEntries(s.map(o=>[o.type+":"+o.name,o.sqlSha256]));
const stable=(a,b)=>same(schemaMap(a.esquema),schemaMap(b.esquema))&&same(a.inventario,b.inventario);
let dir,phase="INICIO";
const note=(status,extra={})=>{
 phase=status;
 const data={fase:status,horario:new Date().toISOString(),...extra};
 if(dir)writeFileSync(join(dir,"estado.json"),JSON.stringify(data,null,2));
 console.log(JSON.stringify(data));
};
function run(cmd,args){
 try{return execFileSync(cmd,args,{cwd:root,env:process.env,encoding:"utf8",stdio:["ignore","pipe","pipe"],
  maxBuffer:256*1024*1024,windowsHide:true});}
 catch{throw Error("COMANDO_FALHOU_"+phase);}
}
const git=(...args)=>run("git",args).trim();
const json=(file,data)=>writeFileSync(file,JSON.stringify(data,null,2));
async function main(){
 const [flag,commit,confirmFlag,confirmation,...extra]=process.argv.slice(2);
 require(flag==="--commit"&&confirmFlag==="--confirmar"&&/^[a-f0-9]{40}$/.test(commit||"")&&
  confirmation==="PUBLICAR R161D "+commit.slice(0,7)&&extra.length===0,"CONFIRMACAO_INVALIDA");
 process.chdir(root);
 require(git("rev-parse","--abbrev-ref","HEAD")==="main","MAIN_OBRIGATORIA");
 require(git("rev-parse","HEAD")===commit&&git("rev-parse","origin/main")===commit,"COMMIT_DIVERGENTE");
 require(!git("status","--porcelain","--untracked-files=no"),"ARVORE_SUJA");
 const policy=JSON.parse(readFileSync(join(root,"tools/deploy/prod-deploy-policy.json"),"utf8"));
 require(policy.worker==="lunaris-licita"&&policy.d1.nome===PROD_NAME&&policy.d1.uuid==="8f844480-af15-4917-9d48-1a0b40e9f7ec","ALVO_DIVERGENTE");
 process.env.CLOUDFLARE_ACCOUNT_ID=policy.contaCloudflare;
 process.env.CI="1";
 process.env.WRANGLER_SEND_METRICS="false";
 const base=resolve(process.env.LOCALAPPDATA||process.env.HOME||"", "LunarisLicita","R161D");
 require(isAbsolute(base),"DIRETORIO_PRIVADO_INVALIDO");
 mkdirSync(base,{recursive:true});
 const outside=relative(realpathSync(root),realpathSync(base));
 require(outside===".."||outside.startsWith(".."+sep)||isAbsolute(outside),"BACKUP_DENTRO_GIT");
 dir=mkdtempSync(join(base,"publicacao-"));
 const names=readdirSync(join(root,"migrations")).filter(x=>/^\d{4}_.*\.sql$/.test(x)).sort();
 require(names.length===22&&names[21]==="0022_cotacao_compra.sql","LISTA_MIGRATIONS_DIVERGENTE");
 buildMigrationManifest({list:()=>names,read:n=>readFileSync(join(root,"migrations",n),"utf8")});
 const config=join(root,"wrangler.jsonc"),wrangler=join(root,"node_modules","wrangler","bin","wrangler.js");
 const wr=(...args)=>run(process.execPath,[wrangler,...args]);
 const common=["--repo",root,"--config",config,"--worker",policy.worker,"--commit",commit,"--saida",dir];
 const guard=async(modo,additional=[])=>runGuard({argv:["--modo",modo,...common,...additional],
  log:(id)=>console.log(id+" OK")});
 note("DRY_RUN",{commit});
 const dry=await guard("dry-run");
 require(dry.resultado==="DRY_RUN_APROVADO","DRY_RUN_RECUSADO_"+(dry.erro?.codigo||"UNKNOWN"));
 require(dry.versaoAnterior==="5be9bebe-a756-4503-acc8-c110dc60cc3c","WORKER_ANTERIOR_DIVERGENTE");
 const ledger=()=>query("SELECT name FROM d1_migrations ORDER BY id").map(r=>r.name);
 const oldLedger=names.slice(0,21);
 require(same(ledger(),oldLedger),"LEDGER_NAO_M021_NAO_REPETIR");
 note("BACKUP");
 const before=snapshot();
 require(Object.hasOwn(before.inventario,"cotacao_revisoes")&&!Object.hasOwn(before.inventario,"cotacao_licitacao_vinculos")&&!Object.hasOwn(before.inventario,"compra_cotacao_origens"),"M022_SCHEMA_INICIAL_DIVERGENTE");
 json(join(dir,"inventario-antes.json"),before);
 const bookmark=wr("d1","time-travel","info",PROD_NAME,"--config",config,"--json");
 require(bookmark.trim().length>0,"BOOKMARK_AUSENTE");
 writeFileSync(join(dir,"bookmark.json"),bookmark);
 const backup=join(dir,"prod-pre-m022.sql");
 wr("d1","export",PROD_NAME,"--remote","--config",config,"--output",backup);
 const digest=sha(backup);
 copyFileSync(backup,join(dir,"prod-pre-m022.copia.sql"));
 require(sha(join(dir,"prod-pre-m022.copia.sql"))===digest,"COPIA_BACKUP_DIVERGENTE");
 json(join(dir,"backup-sha256.json"),{sha256:digest,commit});
 const afterExport=snapshot();
 require(stable(before,afterExport)&&same(ledger(),oldLedger),"DADOS_MUDARAM_DURANTE_BACKUP");
 const python=process.env.LICITA_PYTHON||(process.platform==="win32"?"py":"python3");
 const pyArgs=python==="py"?["-3"]:[];
 const verification=JSON.parse(run(python,[...pyArgs,join(root,"tools","deploy","r161d-verify-backup.py"),
  "--backup",backup,"--snapshot",join(dir,"inventario-antes.json"),"--sha256",digest]));
 require(verification.resultado==="R161D_BACKUP_RESTORE_PASS"&&!verification.synthetic,"BACKUP_NAO_RESTAURAVEL");
 json(join(dir,"verificacao-backup.json"),verification);
 note("BACKUP_RESTAURAVEL",{tablesBefore:verification.tablesBefore,tablesAfter:verification.tablesAfter,sha256:digest});
 require(git("rev-parse","HEAD")===commit&&!git("status","--porcelain","--untracked-files=no"),"ARVORE_MUDOU");
 require(same(ledger(),oldLedger),"LEDGER_MUDOU");
 require(stable(before,snapshot()),"DADOS_MUDARAM_ANTES_M022");
 note("M022_APLICACAO_INICIADA");
 wr("d1","migrations","apply",PROD_NAME,"--remote","--config",config);
 require(same(ledger(),names),"LEDGER_POS_M022_DIVERGENTE");
 const migrated=snapshot(),expected=verification.expectedInventory,actual=migrated.inventario;
 require(expected&&same(Object.keys(expected).sort(),Object.keys(actual).sort()),"TABELAS_POS_M022_DIVERGENTES");
 require(Object.keys(expected).every(k=>k==="d1_migrations"||same(expected[k],actual[k])),"CONTEUDO_POS_M022_DIVERGENTE");
 require(same(schemaMap(verification.expectedSchema),schemaMap(migrated.esquema)),"SCHEMA_POS_M022_DIVERGENTE");
 require(actual.cotacao_licitacao_vinculos.linhas===0&&actual.compra_cotacao_origens.linhas===0,"M022_NAO_VAZIA");
 json(join(dir,"inventario-pos-m022.json"),migrated);
 note("M022_APLICADA",{ledger:22,tabelas:migrated.tabelas,vinculos:0,origens:0});
 note("DEPLOY_INICIADO");
 const deployed=await guard("deploy",["--confirmar","PUBLICAR "+policy.worker+" "+commit.slice(0,7),"--mensagem","R161D cotacoes vinculadas e compras"]);
 require(deployed.resultado==="DEPLOY_APROVADO","DEPLOY_NAO_CONFIRMADO_"+(deployed.erro?.codigo||"UNKNOWN"));
 note("DEPLOY_VERIFICADO",{commit,versaoAnterior:deployed.versaoAnterior,versaoNova:deployed.versaoNova,ledger:22});
 require(deployed.versaoAnterior===dry.versaoAnterior,"WORKER_ANTERIOR_MUDOU");
 require(same(ledger(),names)&&stable(migrated,snapshot()),"DADOS_MUDARAM_DURANTE_DEPLOY");
 note("R161D_PUBLICADA",{commit,versaoAnterior:deployed.versaoAnterior,versaoNova:deployed.versaoNova,ledger:22,backupRestauravel:true});
}
main().catch(e=>{
 // Não exibir saídas Wrangler/dados privados. Se um passo remoto começou, não repetir.
 const code=String(e?.message||"ERRO").match(/^[A-Z0-9_]+$/)?.[0]||"FALHA_NAO_CLASSIFICADA";
 console.error(JSON.stringify({resultado:"R161D_INTERROMPIDA",fase:phase,codigo:code,naoRepetir:true}));
 process.exitCode=1;
});
