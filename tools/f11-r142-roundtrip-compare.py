#!/usr/bin/env python3
"""R142: compare two private D1 SQL dumps, replayed only in local SQLite memory.

Compares every application schema definition and every cell of every table.
No networking, disk database, row output, personal data, or credentials in logs.
"""
import argparse
import base64
import hashlib
import json
import sqlite3
from pathlib import Path

EXPECTED_SCHEMA = {"table": 49, "trigger": 255, "index": 58, "view": 4}
EXPECTED_COUNTS = {
    "empresas": 3, "usuarios_empresas": 3, "usuarios": 1,
    "operacoes": 1, "fornecedores": 1, "eventos_auditoria": 1,
}
SOURCE_SHA256 = "21af63c4065f62b7cf431a4203d588eb492e38b423b488d3910800aa1e1fe725"
SOURCE_BYTES = 209011
MAX_BYTES = 8 * 1024 * 1024


class CompareError(Exception):
    pass


def _read(path: Path, *, source: bool) -> str:
    if not path.is_file() or path.stat().st_size > MAX_BYTES:
        raise CompareError("MISSING_OR_TOO_LARGE")
    raw = path.read_bytes()
    if not raw:
        raise CompareError("EMPTY_DUMP")
    if source and (len(raw) != SOURCE_BYTES or hashlib.sha256(raw).hexdigest() != SOURCE_SHA256):
        raise CompareError("R141_SOURCE_HASH_MISMATCH")
    try:
        return raw.decode("utf-8-sig")
    except UnicodeError:
        raise CompareError("DUMP_ENCODING_INVALID") from None


def _connect(script: str) -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:")
    conn.enable_load_extension(False)
    conn.execute("PRAGMA foreign_keys=ON")
    forbidden = {sqlite3.SQLITE_ATTACH, sqlite3.SQLITE_DETACH}

    def auth(action, arg1, arg2, db_name, trigger_name):
        return sqlite3.SQLITE_DENY if action in forbidden else sqlite3.SQLITE_OK

    conn.set_authorizer(auth)
    try:
        conn.executescript(script)
    except sqlite3.Error:
        conn.close()
        raise CompareError("DUMP_REPLAY_FAILED") from None
    return conn


def _schema(conn: sqlite3.Connection):
    rows = conn.execute("""SELECT type, name, tbl_name, sql FROM sqlite_master
        WHERE type IN ('table','index','view','trigger')
          AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'
        ORDER BY type, name""").fetchall()
    counts = {t: sum(x[0] == t for x in rows) for t in EXPECTED_SCHEMA}
    if counts != EXPECTED_SCHEMA:
        raise CompareError("STRUCTURE_COUNT_MISMATCH")
    # Exact SQLite-persisted definitions, not just equal schema counts.
    return rows


def _value(v):
    if v is None:
        return ["null"]
    if isinstance(v, int):
        return ["integer", str(v)]
    if isinstance(v, float):
        return ["real", v.hex()]
    if isinstance(v, bytes):
        return ["blob", base64.b64encode(v).decode("ascii")]
    if isinstance(v, str):
        return ["text", v]
    raise CompareError("UNEXPECTED_CELL_TYPE")


def _table_digest(conn: sqlite3.Connection, name: str):
    quoted = '"' + name.replace('"', '""') + '"'
    columns = [r[1] for r in conn.execute(f"PRAGMA table_xinfo({quoted})")]
    if not columns:
        raise CompareError("NO_COLUMNS")
    canonical = []
    for row in conn.execute(f"SELECT * FROM {quoted}"):
        canonical.append(json.dumps([_value(x) for x in row], ensure_ascii=True, separators=(',', ':')))
    canonical.sort()
    h = hashlib.sha256()
    for r in canonical:
        h.update(len(r).to_bytes(8, "big"))
        h.update(r.encode("ascii"))
    return (tuple(columns), len(canonical), h.hexdigest())


def _health(conn: sqlite3.Connection):
    if conn.execute("PRAGMA quick_check").fetchall() != [("ok",)]:
        raise CompareError("LOCAL_QUICK_CHECK_FAILED")
    if conn.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
        raise CompareError("LOCAL_INTEGRITY_CHECK_FAILED")
    if conn.execute("PRAGMA foreign_key_check").fetchall():
        raise CompareError("LOCAL_FOREIGN_KEY_VIOLATIONS")


def compare(source: Path, restored: Path):
    if source.resolve() == restored.resolve():
        raise CompareError("SAME_SOURCE_AND_RESTORED_PATH")
    a = _connect(_read(source, source=True))
    b = _connect(_read(restored, source=False))
    try:
        schema_a, schema_b = _schema(a), _schema(b)
        if schema_a != schema_b:
            raise CompareError("SCHEMA_DEFINITIONS_DIFFER")
        _health(a)
        _health(b)
        table_names = [name for kind, name, _, _ in schema_a if kind == "table"]
        total = 0
        observed = {}
        for name in table_names:
            d_a = _table_digest(a, name)
            d_b = _table_digest(b, name)
            if d_a != d_b:
                raise CompareError("TABLE_CONTENT_DIFFER")
            observed[name] = d_a[1]
            total += d_a[1]
        if total != 10 or any(observed.get(n) != v for n, v in EXPECTED_COUNTS.items()):
            raise CompareError("R140_FULL_OCCUPANCY_MISMATCH")
        if sum(v != 0 for v in observed.values()) != 6:
            raise CompareError("UNEXPECTED_NONEMPTY_TABLES")
        return {
            "status": "PASS", "tables": len(table_names), "triggers": 255,
            "indexes": 58, "views": 4, "rows": total, "nonEmptyTables": 6,
            "schemaEquals": True, "allTableRowsEqual": True,
            "localQuickIntegrityFk": True,
        }
    finally:
        a.close()
        b.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--restored", type=Path, required=True)
    args = parser.parse_args()
    try:
        result = compare(args.source, args.restored)
    except (CompareError, OSError, sqlite3.Error) as exc:
        status = str(exc) if isinstance(exc, CompareError) else "LOCAL_COMPARE_ERROR"
        print("F11_R142_ROUNDTRIP_COMPARE_FAIL " + json.dumps({"status": status}))
        return 4
    print("F11_R142_ROUNDTRIP_COMPARE_PASS " + json.dumps(result, separators=(',', ':')))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
