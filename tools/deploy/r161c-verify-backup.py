#!/usr/bin/env python3
"""R161C: comprovação local de export D1 e ensaio de M021; nunca usa rede."""
import argparse, hashlib, json, pathlib, sqlite3, sys
ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools" / "f11e"))
from backup_check import inventory, schema_hashes, sha_file

FILES = sorted((ROOT / "migrations").glob("[0-9][0-9][0-9][0-9]_*.sql"))
def require(ok, code):
    if not ok:
        raise RuntimeError(code)
def clean(con):
    require(con.execute("PRAGMA integrity_check").fetchall() == [("ok",)], "INTEGRITY_FAIL")
    require(not con.execute("PRAGMA foreign_key_check").fetchall(), "FOREIGN_KEY_FAIL")
def ledger(con):
    return [r[0] for r in con.execute("SELECT name FROM d1_migrations ORDER BY id")]
def apply_local(con):
    before = inventory(con)
    schema = schema_hashes(con)
    require(ledger(con) == [p.name for p in FILES[:20]], "LEDGER_NOT_M020")
    require("cotacao_revisoes" not in before, "M021_ALREADY_PRESENT")
    con.executescript(FILES[20].read_text(encoding="utf8"))
    clean(con)
    after = inventory(con)
    require(set(after) == set(before) | {"cotacao_revisoes"}, "TABLE_SET_CHANGED")
    require(all(after[k] == v for k, v in before.items()), "ORIGINAL_CONTENT_CHANGED")
    require(after["cotacao_revisoes"]["linhas"] == 0, "REVISIONS_NOT_EMPTY")
    current_schema = {(x["type"], x["name"]): x for x in schema_hashes(con)}
    require(all(current_schema.get((x["type"], x["name"])) == x for x in schema), "ORIGINAL_SCHEMA_CHANGED")
    return {"tablesBefore": len(before), "tablesAfter": len(after), "originalsPreserved": True}
def restore_sql(text):
    con = sqlite3.connect(":memory:")
    con.execute("PRAGMA foreign_keys=OFF")
    def auth(action, a, b, database, source):
        if action in (sqlite3.SQLITE_ATTACH, sqlite3.SQLITE_DETACH):
            return sqlite3.SQLITE_DENY
        if action == sqlite3.SQLITE_PRAGMA and str(a).lower() in ("writable_schema", "temp_store_directory", "data_store_directory"):
            return sqlite3.SQLITE_DENY
        if action == sqlite3.SQLITE_FUNCTION and str(b).lower() == "load_extension":
            return sqlite3.SQLITE_DENY
        return sqlite3.SQLITE_OK
    con.set_authorizer(auth)
    con.executescript(text)
    con.commit()
    con.execute("PRAGMA foreign_keys=ON")
    clean(con)
    return con
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--self-test", action="store_true")
    p.add_argument("--backup", type=pathlib.Path)
    p.add_argument("--snapshot", type=pathlib.Path)
    p.add_argument("--sha256")
    a=p.parse_args()
    require(len(FILES)==21 and FILES[-1].name=="0021_cotacao_revisoes.sql","MIGRATIONS_UNEXPECTED")
    if a.self_test:
        src=sqlite3.connect(":memory:")
        for file in FILES[:20]:
            src.executescript(file.read_text(encoding="utf8"))
        src.execute("CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)")
        src.executemany("INSERT INTO d1_migrations(name) VALUES(?)", [(f.name,) for f in FILES[:20]])
        src.execute("INSERT INTO empresas(id,nome) VALUES('r161c-synthetic','Empresa sintética')")
        src.execute("INSERT INTO cotacoes_precos(id,empresa_id,descricao,conferencia) VALUES('cot-synthetic','r161c-synthetic','Cotação sintética','VALIDADO')")
        src.commit()
        restored=restore_sql("\n".join(src.iterdump()))
        require(inventory(src)==inventory(restored),"SYNTHETIC_RESTORE_DIVERGED")
        src.close()
    else:
        require(a.backup and a.snapshot and a.sha256, "MISSING_INPUT")
        require(sha_file(a.backup)==a.sha256,"BACKUP_SHA_MISMATCH")
        snap=json.loads(a.snapshot.read_text(encoding="utf8"))
        restored=restore_sql(a.backup.read_text(encoding="utf8"))
        require(inventory(restored)==snap["inventario"],"BACKUP_CONTENT_MISMATCH")
        key=lambda items:sorted((x["type"],x["name"],x["sqlSha256"]) for x in items)
        require(key(schema_hashes(restored))==key(snap["esquema"]),"BACKUP_SCHEMA_MISMATCH")
    result=apply_local(restored)
    restored.close()
    print(json.dumps({"resultado":"R161C_BACKUP_RESTORE_PASS","synthetic":a.self_test,**result}))
if __name__ == "__main__":
    try: main()
    except Exception as e:
        print(json.dumps({"resultado":"R161C_BACKUP_RESTORE_FAIL","tipo":type(e).__name__}),file=sys.stderr)
        sys.exit(1)
