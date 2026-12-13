import test from "node:test";
import assert from "node:assert/strict";
import {restore,reference,rehearsal,verifyRemote,verifyContents,pins} from "./rehearsal.mjs";
test("Piloto · restaura exportação, preserva vínculos e recusa divergência",t=>{
 const seed=reference(22);
 t.after(()=>seed.close());
 const dump=seed.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*' ORDER BY rowid").all().map(x=>x.sql+";").join("\n");
 const ledger=seed.prepare("SELECT name FROM d1_migrations ORDER BY id").all().map(x=>"INSERT INTO d1_migrations(name) VALUES('"+x.name+"');").join("\n");
 const db=restore(dump+"\n"+ledger);
 t.after(()=>db.close());
 const read=q=>seed.prepare(q).all();
 verifyRemote(db,read);
 db.exec("INSERT INTO empresas(id,nome) VALUES('extra','Isolada')");
 assert.throws(()=>verifyRemote(db,read),/CONTAGENS/);
 assert.throws(()=>pins(db,["a","b"]),/DESTINO/);
 assert.deepEqual(rehearsal(db),{originais:64,novas:9});
 assert.equal(db.prepare("SELECT nome FROM empresas WHERE id='extra'").get().nome,"Isolada");
 assert.throws(()=>rehearsal(db),/ESQUEMA/);
});
test("Piloto · recusa gatilho ausente antes da alteração",t=>{
 const db=reference(22);
 t.after(()=>db.close());
 db.exec("DROP TRIGGER trg_cotacao_revisoes_insert");
 assert.throws(()=>rehearsal(db),/ESQUEMA/);
 assert.equal(db.prepare("SELECT count(*) n FROM d1_migrations").get().n,22);
});
test("Piloto · mesma contagem com conteúdo diferente impede publicar",t=>{
 const a=reference(23),b=reference(23);
 t.after(()=>{a.close();b.close();});
 for(const db of [a,b])db.exec("INSERT INTO empresas(id,nome) VALUES('a','Empresa A');UPDATE d1_migrations SET applied_at='fixo'");
 b.exec("UPDATE d1_migrations SET applied_at='outra hora' WHERE id=23");
 assert.equal(verifyContents(a,b),73);
 b.exec("UPDATE empresas SET nome='Empresa alterada' WHERE id='a'");
 assert.throws(()=>verifyContents(a,b),/CONTEUDO_DIVERGENTE/);
});
