#!/usr/bin/env python3
"""Ensaio offline da M022 sobre backup SQLite sintético M021. Nunca usa rede."""
import pathlib, sqlite3, sys, json
ROOT=pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/"tools"/"f11e"))
from backup_check import inventory,schema_hashes
files=sorted((ROOT/"migrations").glob("[0-9][0-9][0-9][0-9]_*.sql"))
# Historical synthetic test only. Never run the extension upgrade here.
if len(files)==23 and files[-1].name=="0023_extensao_documental.sql":
    files=files[:-1]
assert len(files)==22 and files[-1].name=="0022_cotacao_compra.sql"
con=sqlite3.connect(":memory:")
for p in files[:-1]:
    con.executescript(p.read_text(encoding="utf8"))
con.execute("CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT UNIQUE,applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)")
con.executemany("INSERT INTO d1_migrations(name) VALUES(?)",[(p.name,) for p in files[:-1]])
con.execute("INSERT INTO empresas(id,nome) VALUES('r161d-test','Empresa sintética')")
con.execute("INSERT INTO cotacoes_precos(id,empresa_id,descricao,conferencia) VALUES('r161d-quote','r161d-test','Cotação preservada','VALIDADO')")
con.commit()
before=inventory(con)
schema={(x["type"],x["name"]):x["sqlSha256"] for x in schema_hashes(con)}
restored=sqlite3.connect(":memory:")
restored.executescript("\n".join(con.iterdump()))
assert inventory(restored)==before
restored.execute("PRAGMA foreign_keys=ON")
restored.executescript(files[-1].read_text(encoding="utf8"))
assert restored.execute("PRAGMA integrity_check").fetchall()==[("ok",)]
assert not restored.execute("PRAGMA foreign_key_check").fetchall()
after=inventory(restored)
assert set(after)==set(before)|{"cotacao_licitacao_vinculos","compra_cotacao_origens"}
assert all(after[k]==v for k,v in before.items())
assert all(after[k]["linhas"]==0 for k in set(after)-set(before))
new={(x["type"],x["name"]):x["sqlSha256"] for x in schema_hashes(restored)}
assert all(k in new for k in schema)
assert {k for k,v in schema.items() if new[k]!=v}=={("trigger","trg_cotacao_revisoes_insert")}
print(json.dumps({"resultado":"R161D_M022_SYNTHETIC_PASS","tablesBefore":len(before),"tablesAfter":len(after),"originalsPreserved":True,"reviewedTrigger":"trg_cotacao_revisoes_insert"}))
