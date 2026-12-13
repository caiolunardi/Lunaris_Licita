import {DatabaseSync} from "node:sqlite";
import {createHash} from "node:crypto";
import {check,hash,plan} from "../h0/plan.mjs";
const ledger="SELECT name FROM d1_migrations ORDER BY id";
const objects="SELECT type,name FROM sqlite_master WHERE name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*' AND sql IS NOT NULL ORDER BY type,name";
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const names=rows=>rows.map(r=>r.name);
const tables=db=>names(db.prepare(objects).all().filter(x=>x.type==="table"));
const checks=db=>{
 check(db.prepare("PRAGMA integrity_check").get().integrity_check==="ok","INTEGRIDADE");
 check(!db.prepare("PRAGMA foreign_key_check").get(),"FK");
};
function digest(db,table){
 const h=createHash("sha256");
 const stmt=db.prepare('SELECT * FROM "'+table+'" ORDER BY '+db.prepare('PRAGMA table_info("'+table+'")').all().map((_,i)=>i+1).join(","));
 stmt.setReadBigInts(true);
 for(const row of stmt.iterate())h.update(JSON.stringify(row,(_,v)=>typeof v==="bigint"?["i",String(v)]:v)+"\n");
 return h.digest("hex");
}
export function reference(n){
 const db=new DatabaseSync(":memory:");
 db.exec("PRAGMA foreign_keys=ON; CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT UNIQUE,applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)");
 for(const m of plan().migrations.slice(0,n)){
  db.exec("BEGIN;"+m.sql);
  db.prepare("INSERT INTO d1_migrations(name) VALUES (?)").run(m.name);
  db.exec("COMMIT");
 }
 return db;
}
export function validate(db,n){
 checks(db);
 const ref=reference(n);
 try{
  for(const q of [ledger,objects])check(eq(db.prepare(q).all(),ref.prepare(q).all()),"ESQUEMA_M"+n);
  const schema=x=>x.prepare(objects.replace("type,name FROM","type,name,sql FROM")).all()
   .filter(r=>r.name!=="d1_migrations").map(r=>[r.name,hash(r.sql.replace(/--[^\n]*/g,"").replace(/\s+/g,"").replaceAll('"',''))]);
  check(eq(schema(db),schema(ref)),"DDL_M"+n);
 }finally{ref.close();}
}
// Check the second restored export as well as the live row counts. The
// generated time of the new migration row differs between the two databases.
export function verifyContents(expected,actual){
 const names=tables(expected);
 check(eq(names,tables(actual)),"TABELAS_DIVERGENTES");
 for(const t of names){
  if(t!=="d1_migrations")check(digest(expected,t)===digest(actual,t),"CONTEUDO_DIVERGENTE");
 }
 const history="SELECT id,name,applied_at FROM d1_migrations WHERE name<>'0023_extensao_documental.sql' ORDER BY id";
 check(eq(expected.prepare(history).all(),actual.prepare(history).all()),"HISTORICO_DIVERGENTE");
 return names.length-1;
}
export function rehearsal(db){
 validate(db,22);
 const m=plan().migrations[22],original=tables(db).filter(t=>t!=="d1_migrations");
 const before=original.map(t=>digest(db,t));
 db.exec("BEGIN;"+m.sql);
 db.prepare("INSERT INTO d1_migrations(name) VALUES (?)").run(m.name);
 checks(db);
 check(eq(before,original.map(t=>digest(db,t))),"DADOS_DIVERGENTES");
 db.exec("COMMIT");
 validate(db,23);
 return {originais:original.length,novas:tables(db).length-original.length-1};
}
export function restore(text){
 const db=new DatabaseSync(":memory:",{allowExtension:false});
 if(typeof db.setAuthorizer==="function")db.setAuthorizer((op,a,b)=>{
  if([24,25].includes(op)||op===19&&["writable_schema","temp_store_directory","data_store_directory"].includes(String(a).toLowerCase())||op===31&&b==="load_extension")return 1;
  return 0;
 });
 db.exec("PRAGMA foreign_keys=OFF");
 db.exec(text);
 db.exec("PRAGMA foreign_keys=ON");
 check(db.prepare("PRAGMA foreign_keys").get().foreign_keys===1,"FK_INATIVAS");
 checks(db);
 return db;
}
export function verifyRemote(db,query){
 for(const q of [ledger,objects,"PRAGMA foreign_key_check"]){
  const keys=q===objects?["type","name"]:["name"];
  const project=rows=>rows.map(r=>keys.map(k=>r[k]));
  check(eq(project(query(q)),project(db.prepare(q).all())),"ESTRUTURA_REMOTA");
 }
 const count="SELECT "+tables(db).map(t=>'(SELECT count(*) FROM "'+t+'") AS "'+t+'"').join(",");
 const want=db.prepare(count).get(),got=query(count)[0];
 check(got&&Object.entries(want).every(([k,v])=>got[k]===v),"CONTAGENS_REMOTAS");
 const links="SELECT * FROM documento_vinculos ORDER BY id";
 const stable=rows=>rows.map(r=>Object.keys(r).sort().map(k=>[k,r[k]]));
 check(eq(stable(query(links)),stable(db.prepare(links).all())),"VINCULOS_REMOTOS");
}
export function pins(db,emails){
 check(emails.length===2&&new Set(emails).size===2,"DUPLICADO");
 const dest=emails.map(email=>{
  const r=db.prepare(`SELECT u.id uid,e.id emp,d.pasta_id root,d.drive_user_permission_id account,d.pasta_nome folder
   FROM usuarios u JOIN usuarios_empresas m ON m.usuario_id=u.id AND m.ativo=1 AND m.papel IN ('ADMIN','OPERADOR')
   JOIN empresas e ON e.id=m.empresa_id AND e.ativo=1
   LEFT JOIN f8_drive_conexoes d ON d.empresa_id=e.id
   WHERE lower(u.email_normalizado)=? AND u.ativo=1 AND length(u.access_subject)>0`).all(email);
  check(r.length===1&&Object.values(r[0]).every(Boolean),"DESTINO_AUSENTE_OU_AMBIGUO");
  return {...r[0],email};
 });
 for(const k of ["uid","emp","account","root"])check(dest[0][k]!==dest[1][k],"DESTINOS_COINCIDENTES");
 return dest.map(r=>hash(JSON.stringify([r.email,r.uid,r.emp,r.account,r.root]))).join(",");
}
