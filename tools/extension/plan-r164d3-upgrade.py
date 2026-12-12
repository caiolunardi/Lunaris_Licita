#!/usr/bin/env python3
"""Check the numbered M023 against the audited plan on an exact M001–M022 baseline.
No remote connections or writes. JSON plan for one atomic D1 batch in a disposable DB.
"""
import json, pathlib, re, sqlite3, hashlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
MIGRATIONS = sorted((ROOT / "migrations").glob("[0-9][0-9][0-9][0-9]_*.sql"))
TARGET = "documento_vinculos"
def split(sql):
    buf = ""
    for line in sql.splitlines(keepends=True):
        if line.lstrip().startswith("--"):
            continue
        buf += line
        if sqlite3.complete_statement(buf):
            yield buf.strip()
            buf = ""
    if buf.strip():
        raise ValueError("Incomplete SQL")
NUMBERED = ROOT / "migrations" / "0023_extensao_documental.sql"
assert len(MIGRATIONS) == 23 and MIGRATIONS[-1] == NUMBERED
MIGRATIONS = MIGRATIONS[:-1]

def plan():
    assert len(MIGRATIONS) == 22 and MIGRATIONS[-1].name == "0022_cotacao_compra.sql"
    baseline = [{"name":p.name,"sha256":hashlib.sha256(p.read_bytes().replace(b"\r\n",b"\n")).hexdigest()} for p in MIGRATIONS]
    # Digest of the 22 name:SHA256 lines (LF) in the AUD-02 plan. Independent
    # of the mutable checkout used to generate the expected SQLite schema.
    digest = hashlib.sha256("".join(row["name"]+":"+row["sha256"]+"\n" for row in baseline).encode()).hexdigest()
    if digest != "1bc93bc1b41dc028bc46b0536289027d693207c27e0a3f36ee053391106d2a1f":
        raise ValueError("M001–M022 differ from the AUD-02 baseline")
    db = sqlite3.connect(":memory:")
    # Match F11E applyMigrations: same statement splitter and comment handling.
    # Do not normalize SQL literals or ignore any structural differences in preflight.
    for p in MIGRATIONS:
        for statement in split(p.read_text(encoding="utf-8")):
            db.execute(statement)
    table = db.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name=?", (TARGET,)).fetchone()[0]
    deps = db.execute("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE sql IS NOT NULL AND type IN ('view','trigger','index') ORDER BY type,name").fetchall()
    # Refuse unreviewed inbound foreign keys; no drop cascade is acceptable.
    for (name,) in db.execute("SELECT name FROM sqlite_master WHERE type='table'"):
        if name.startswith("sqlite_"):
            continue
        assert all(fk[2] != TARGET for fk in db.execute("PRAGMA foreign_key_list(" + quote(name) + ")")), name
    related = [(kind,name,owner,sql) for kind,name,owner,sql in deps
               if owner == TARGET or re.search(r"\bdocumento_vinculos\b", sql, re.I)]
    views = [x for x in related if x[0] == "view"]
    assert [v[1] for v in views] == ["v_documento_vinculos_tipados"], views
    # Detect second-level references; these stay intact only if no other view/trigger depends on the view.
    for kind,name,owner,sql in deps:
        if (kind,name,owner,sql) not in related:
            if re.search(r"\bv_documento_vinculos_tipados\b", sql, re.I):
                assert kind == "trigger", name
                related.append((kind,name,owner,sql))
    changed = table.replace("(papel IN ('EDITAL','PROPOSTA') AND licitacao_id IS NOT NULL)",
                            "(papel IN ('EDITAL','PROPOSTA','ANEXO_PNCP') AND licitacao_id IS NOT NULL)").replace(
                            "papel NOT IN ('EDITAL','PROPOSTA','EMPENHO'", "papel NOT IN ('EDITAL','PROPOSTA','ANEXO_PNCP','EMPENHO'")
    assert changed != table and changed.count("ANEXO_PNCP") == 2
    changed = changed.replace("CREATE TABLE documento_vinculos", "CREATE TABLE r164d3_vinculos_new", 1)
    assert changed.startswith("CREATE TABLE r164d3_vinculos_new")
    columns = [r[1] for r in db.execute("PRAGMA table_info(documento_vinculos)")]
    cols = ",".join(map(quote,columns))
    commands = []
    for kind,name,owner,sql in related:
        if kind == "trigger":
            commands.append("DROP TRIGGER " + quote(name))
    for kind,name,owner,sql in related:
        if kind == "view":
            commands.append("DROP VIEW " + quote(name))
    commands += [changed, "INSERT INTO r164d3_vinculos_new("+cols+") SELECT "+cols+" FROM documento_vinculos",
                 "DROP TABLE documento_vinculos", "ALTER TABLE r164d3_vinculos_new RENAME TO documento_vinculos"]
    modified = []
    for kind,name,owner,sql in related:
        if kind != "index": continue
        if name == "uq_doc_licitacao_id_papel":
            sql += " AND papel<>'ANEXO_PNCP'"
            modified.append(name)
        commands.append(sql)
    commands.append("CREATE UNIQUE INDEX uq_doc_pncp_owner ON documento_vinculos(licitacao_id,documento_id,papel) WHERE ativo=1 AND licitacao_id IS NOT NULL AND papel='ANEXO_PNCP'")
    commands.extend(sql for kind,name,owner,sql in related if kind=="view")
    for kind,name,owner,sql in related:
        if kind != "trigger": continue
        if name in ("trg_r4_documento_vinculos_no_replace_insert","trg_r4_documento_vinculos_no_replace_update"):
            old="p.licitacao_id=NEW.licitacao_id AND p.papel=NEW.papel AND"
            assert sql.count(old)==1
            sql=sql.replace(old,old+" (NEW.papel<>'ANEXO_PNCP' OR p.documento_id=NEW.documento_id) AND")
            modified.append(name)
        commands.append(sql)
    assert len(modified)==3
    for filename in ("r163b-extension-schema.sql","r164b2-pncp-documents.sql"):
        commands.extend(split((ROOT/"tests"/"fixtures"/filename).read_text(encoding="utf-8")))
    # Every original SQL object must match the baseline before any destructive statement.
    preflight=[{"type":k,"name":n,"sql":s} for k,n,s in db.execute("SELECT type,name,sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type,name")]
    numbered = list(split(NUMBERED.read_text(encoding="utf-8")))
    assert len(commands) == 66
    assert numbered[:len(commands)] == [s.rstrip(";")+";" for s in commands], "M023 diverges from AUD-02"
    assert len(numbered) == len(commands)+4 and numbered[66].startswith("CREATE TABLE pncp_document_attempts ")
    # Miniflare D1 disallows PRAGMA integrity_check. Verify the same numbered
    # SQL in SQLite as well as testing the populated D1 batch and its rollback.
    db.execute("PRAGMA foreign_keys=ON")
    assert db.execute("PRAGMA foreign_keys").fetchone() == (1,)
    db.execute("INSERT INTO empresas(id,nome) VALUES('m023','Empresa sintética')")
    db.execute("INSERT INTO cotacoes_precos(id,empresa_id,descricao,conferencia) VALUES('m023-q','m023','Cotação preservada','VALIDADO')")
    db.commit()
    with db:
        for statement in numbered:
            db.execute(statement)
    assert db.execute("SELECT descricao FROM cotacoes_precos WHERE id='m023-q'").fetchone() == ("Cotação preservada",)
    assert db.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
    assert db.execute("PRAGMA foreign_key_check").fetchall() == []
    db.close()
    return {"sqliteIntegrity":"ok","scope":"M023_LOCAL_ONLY","migration":NUMBERED.name,
            "sha256":hashlib.sha256(NUMBERED.read_bytes()).hexdigest(),"baseline":baseline,
            "preflight":preflight,"related":[{"type":k,"name":n} for k,n,o,s in related],"modified":modified,"commands":numbered}
def quote(x):
    return '"' + x.replace('"','""') + '"'
if __name__=="__main__":
    if not __debug__:
        raise RuntimeError("M023 verification requires enabled assertions")
    print(json.dumps(plan(),ensure_ascii=False))
