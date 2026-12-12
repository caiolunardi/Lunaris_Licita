// H0: contracts for a NEW synthetic database. No Wrangler or network here.
import {createHash} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync,lstatSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {EXTENSION_ID,callbacks} from "../../../web/hml/shared.mjs";

export const root=fileURLToPath(new URL("../../../",import.meta.url));
export const target="lunaris-licita-ext-hml";
export const production="lunaris-licita-prod";
export const legacy="lunaris-licita-hml";
const prodId="8f844480-af15-4917-9d48-1a0b40e9f7ec";
const approved="aa04ce6904d4c428115229ff7a1d4321c2e6094fadab910e0911ecaab8c1e3ee";
export const hash=data=>createHash("sha256").update(data).digest("hex");
export const check=(ok,code)=>{if(!ok)throw new Error(code);};
const fields=rows=>rows.map(row=>Object.entries(row).sort(([a],[b])=>a.localeCompare(b)));
const equal=(a,b)=>JSON.stringify(fields(a))===JSON.stringify(fields(b));
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function inventory(list){
 check(Array.isArray(list)&&list.length>0,"INVENTARIO_AUSENTE");
 const dbs=new Map(),ids=new Set();
 for(const {name,uuid:id} of list){
  check(typeof name==="string"&&name&&uuid.test(id)&&!id.startsWith("00000000-"),"ID_INVALIDO");
  check(!ids.has(id)&&!dbs.has(name),"INVENTARIO_AMBIGUO");
  ids.add(id);
  dbs.set(name,id);
 }
 check(dbs.get(production)===prodId&&dbs.has(legacy),"CONTA_OU_BASES_DIVERGENTES");
 const fixed=Array.from(dbs).filter(([n])=>n!==target).sort(([a],[b])=>a.localeCompare(b));
 return {total:dbs.size,prior:hash(JSON.stringify(fixed)),current:dbs.get(target)||null,ids};
}
export function fresh(before,after,created){
 check(!before.current&&uuid.test(created)&&after.current===created&&!before.ids.has(created)&&
  before.prior===after.prior&&after.total===before.total+1,"DESTINO_NAO_COMPROVADO");
}
export function plan(base=root){
 const directory=join(base,"migrations");
 const names=readdirSync(directory).filter(x=>x.toLowerCase().endsWith(".sql")).sort();
 check(names.length===23,"MIGRACOES_DIVERGENTES");
 const read=(folder,name)=>{
  const path=join(folder,name);
  check(lstatSync(path).isFile(),"ARQUIVO_INVALIDO");
  return {name,sql:readFileSync(path,"utf8").replaceAll("\r\n","\n")};
 };
 const migrations=names.map(n=>read(directory,n));
 const extra=["bootstrap.sql","seed-h0.sql"].map(n=>read(join(base,"web/hml"),n));
 const digest=hash([...migrations,...extra].map(f=>f.name+":"+hash(f.sql)+"\n").join(""));
 check(digest===approved,"SQL_NAO_REVISADO");
 const setup=extra.map(x=>x.sql).join("\n");
 for(const surface of ["auth","api"]){
  const model=JSON.parse(read(join(base,"web/hml"),"wrangler."+surface+".jsonc").sql);
  const [db]=model.d1_databases;
  check(model.name==="lunaris-licita-ext-"+surface+"-hml"&&model.main===surface+".mjs"&&
   model.vars.HML_STAGE==="DISABLED"&&model.d1_databases.length===1&&db.database_name===target&&
   db.binding==="HML_DB"&&db.database_id==="H0_REQUIRED"&&model.workers_dev===false&&
   model.preview_urls===false&&model.routes.length===0,"MODELO_NAO_ISOLADO");
 }
 // Rebuild only from pinned LF-normalized SQL. Compare every object and all table counts.
 const reference=new DatabaseSync(":memory:");
 try{
  reference.exec("PRAGMA foreign_keys=ON; CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT UNIQUE,applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)");
  for(const {name,sql} of migrations){
   reference.exec("BEGIN");
   reference.exec(sql);
   reference.prepare("INSERT INTO d1_migrations(name) VALUES (?)").run(name);
   reference.exec("COMMIT");
  }
  const schema="SELECT type,name FROM sqlite_master WHERE name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*' AND sql IS NOT NULL ORDER BY type,name";
  const ledger="SELECT name FROM d1_migrations ORDER BY id";
  const rows=q=>reference.prepare(q).all();
  const snapshot=()=>{
   const tables=rows(schema).filter(x=>x.type==="table").map(x=>x.name);
   // One statement, one row. Avoid a large UNION chain in the D1 runtime.
   const counts="SELECT "+tables.map(n=>'(SELECT count(*) FROM "'+n+'") AS "'+n+'"').join(",");
   return [
    [ledger,rows(ledger),"HISTORICO"],
    [schema,rows(schema),"ESQUEMA"],
    [counts,rows(counts),"CONTAGENS"],
    ["PRAGMA foreign_key_check",[],"FK"]
   ];
  };
  const migrated=snapshot();
  reference.exec(setup);
  const ready=snapshot();
  const guard="SELECT stage,client_id FROM hml_extension_guard WHERE id=1";
  const links="SELECT m.usuario_id,m.empresa_id,m.papel FROM usuarios_empresas m JOIN usuarios u ON u.id=m.usuario_id JOIN empresas e ON e.id=m.empresa_id WHERE u.ativo=1 AND e.ativo=1 AND m.ativo=1 AND u.access_issuer='https://h0.invalid' AND u.email_normalizado LIKE '%@h0.invalid' ORDER BY m.usuario_id";
  ready.push([guard,[{stage:"H1_H2_READ_ONLY",client_id:EXTENSION_ID}],"MARCADOR"],[links,rows(links),"VINCULOS"]);
  check(rows(links).length===2&&rows(links).every(x=>x.papel==="CONSULTA")&&
   rows("PRAGMA integrity_check")[0].integrity_check==="ok"&&!rows("PRAGMA foreign_key_check").length,"ENSAIO_SQLITE");
  const totals={};
  for(const {type} of rows(schema))totals[type]=(totals[type]||0)+1;
  check(totals.table===75&&totals.trigger===301&&totals.index===81&&totals.view===4,"INVENTARIO_ESQUEMA");
  const summary={digest,migrations:names.length,objects:totals,syntheticLinks:2,callback:callbacks[0]};
  return {migrations,setup,schema,migrated,ready,summary};
 }finally{reference.close();}
}

export function verify(read,checks){
 for(const [sql,expected,label] of checks){
  const rows=read(sql);
  check(Array.isArray(rows)&&equal(rows,expected),"DIVERGENCIA_"+label);
 }
}
