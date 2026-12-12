#!/usr/bin/env python3
"""R161D: comprovação local de export D1 e ensaio de M022; nunca usa rede."""
import argparse, hashlib, json, pathlib, sqlite3, sys, tempfile, re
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
NEW_TABLES = {"cotacao_licitacao_vinculos", "compra_cotacao_origens"}
CHANGED = ("trigger", "trg_cotacao_revisoes_insert")
def schema_map(con):
    return {(x["type"], x["name"]): x["sqlSha256"] for x in schema_hashes(con)}
def apply_local(con):
    before = inventory(con)
    schema = schema_map(con)
    require(ledger(con) == [p.name for p in FILES[:21]], "LEDGER_NOT_M021")
    require("cotacao_revisoes" in before and not NEW_TABLES.intersection(before), "M022_SCHEMA_UNEXPECTED")
    # A guarda M021 que será substituída tem de ser exatamente a conhecida.
    old = sqlite3.connect(":memory:")
    for p in FILES[:21]:
        old.executescript(p.read_text(encoding="utf8"))
    require(schema.get(CHANGED) == schema_map(old).get(CHANGED) and CHANGED in schema, "M021_TRIGGER_UNEXPECTED")
    old.close()
    con.executescript(FILES[21].read_text(encoding="utf8"))
    clean(con)
    after = inventory(con)
    require(set(after) == set(before) | NEW_TABLES, "TABLE_SET_CHANGED")
    require(all(after[k] == v for k, v in before.items()), "ORIGINAL_CONTENT_CHANGED")
    require(all(after[k]["linhas"] == 0 for k in NEW_TABLES), "NEW_TABLES_NOT_EMPTY")
    current = schema_map(con)
    require(set(schema) <= set(current), "ORIGINAL_SCHEMA_REMOVED")
    require({k for k,v in schema.items() if current[k] != v} == {CHANGED}, "ORIGINAL_SCHEMA_CHANGED")
    return {"tablesBefore": len(before), "tablesAfter": len(after), "originalsPreserved": True,
            "expectedSchema": schema_hashes(con), "expectedInventory": after}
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
def verify(backup, snapshot, digest):
    require(sha_file(backup)==digest,"BACKUP_SHA_MISMATCH")
    snap=json.loads(snapshot.read_text(encoding="utf8"))
    restored=restore_sql(backup.read_text(encoding="utf8"))
    require(inventory(restored)==snap["inventario"],"BACKUP_CONTENT_MISMATCH")
    key=lambda items:sorted((x["type"],x["name"],x["sqlSha256"]) for x in items)
    require(key(schema_hashes(restored))==key(snap["esquema"]),"BACKUP_SCHEMA_MISMATCH")
    result=apply_local(restored)
    restored.close()
    return result

def self_test():
    src=sqlite3.connect(":memory:")
    for file in FILES[:21]:
        src.executescript(file.read_text(encoding="utf8"))
    src.execute("CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)")
    src.executemany("INSERT INTO d1_migrations(name) VALUES(?)", [(f.name,) for f in FILES[:21]])
    src.execute("INSERT INTO empresas(id,nome) VALUES('r161d-synthetic','Empresa sintética')")
    src.execute("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('u','https://synthetic.invalid','u','u@synthetic.invalid')")
    src.execute("INSERT INTO cotacoes_precos(id,empresa_id,descricao,conferencia) VALUES('cot-synthetic','r161d-synthetic','Cotação sintética','VALIDADO')")
    src.execute("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,conferencia) VALUES('op','r161d-synthetic','F9_COTACAO_REVISAR',?,'u','CONCLUIDA','VALIDADO')", ("a"*64,))
    src.execute("INSERT INTO cotacao_revisoes(empresa_id,cotacao_id,revisao,acao,snapshot_json,operacao_id,ator_id,criado_em) VALUES('r161d-synthetic','cot-synthetic',2,'REVISAR','{\"descricao\":\"Revisão preservada\"}','op','u','2026-12-09T00:00:00Z')")
    src.commit()
    clean(src)
    with tempfile.TemporaryDirectory(prefix="r161d-") as d:
        backup=pathlib.Path(d)/"backup.sql"
        snap=pathlib.Path(d)/"snapshot.json"
        backup.write_text("\n".join(src.iterdump()),encoding="utf8")
        original={"inventario":inventory(src),"esquema":schema_hashes(src)}
        snap.write_text(json.dumps(original),encoding="utf8")
        digest=sha_file(backup)
        result=verify(backup,snap,digest)
        require(result["expectedInventory"]["cotacao_revisoes"]["linhas"]==1,"REVISION_LOST")
        for label,expected_hash,metadata in [
            ("BACKUP_SHA_MISMATCH","0"*64,original),
            ("BACKUP_CONTENT_MISMATCH",digest,{**original,"inventario":{}}),
            ("BACKUP_SCHEMA_MISMATCH",digest,{**original,"esquema":[]})]:
            snap.write_text(json.dumps(metadata),encoding="utf8")
            try: verify(backup,snap,expected_hash)
            except RuntimeError as e: require(str(e)==label,"UNEXPECTED_REJECTION")
            else: raise RuntimeError("CORRUPT_EVIDENCE_ACCEPTED")
    src.close()
    return result

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--self-test", action="store_true")
    p.add_argument("--backup", type=pathlib.Path)
    p.add_argument("--snapshot", type=pathlib.Path)
    p.add_argument("--sha256")
    a=p.parse_args()
    # Only the synthetic regression can run on a tree containing the new M023.
    # A real M022 backup/release still requires the original 22-file tree.
    historical = a.self_test and len(FILES)==23 and FILES[-1].name=="0023_extensao_documental.sql"
    require((len(FILES)==22 or historical) and FILES[21].name=="0022_cotacao_compra.sql","MIGRATIONS_UNEXPECTED")
    if a.self_test:
        require(not (a.backup or a.snapshot or a.sha256),"MIXED_MODE")
        result=self_test()
        # CI só precisa do resumo, não dos fingerprints por tabela.
        result={k:v for k,v in result.items() if k not in ("expectedSchema","expectedInventory")}
    else:
        require(a.backup and a.snapshot and a.sha256,"MISSING_INPUT")
        require(re.fullmatch("[0-9a-f]{64}",a.sha256) is not None,"INVALID_HASH")
        result=verify(a.backup,a.snapshot,a.sha256)
    print(json.dumps({"resultado":"R161D_BACKUP_RESTORE_PASS","synthetic":a.self_test,**result}))
if __name__ == "__main__":
    try: main()
    except Exception as e:
        code=str(e) if isinstance(e,RuntimeError) and re.fullmatch("[A-Z0-9_]+",str(e)) else type(e).__name__
        print(json.dumps({"resultado":"R161D_BACKUP_RESTORE_FAIL","codigo":code}),file=sys.stderr)
        sys.exit(1)
