# Synthetic tests; no real R141 SQL and no Cloudflare requests.
import importlib.util
import hashlib
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

tool_path = Path(__file__).with_name("f11-r142-roundtrip-compare.py")
spec = importlib.util.spec_from_file_location("roundtrip_compare", tool_path)
comp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(comp)

TABLES = ["empresas", "usuarios_empresas", "usuarios", "operacoes",
          "fornecedores", "eventos_auditoria"]
COUNTS = [3, 3, 1, 1, 1, 1]


def make(reverse=False, tamper=False, extra_index=False):
    out = []
    for name, n in zip(TABLES, COUNTS):
        out.append(f'CREATE TABLE "{name}" (id INTEGER PRIMARY KEY, value TEXT);')
        vals = list(range(1, n + 1))
        if reverse:
            vals.reverse()
        for i in vals:
            value = f"data_{name}_{i}"
            if tamper and name == "fornecedores":
                value = "altered"
            out.append(f'INSERT INTO "{name}" VALUES ({i}, \'{value}\');')
    if extra_index:
        out.append("CREATE INDEX extra_index ON empresas (value);")
    return "\n".join(out)


class TestRoundtrip(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.a = Path(self.tmp.name) / "original.sql"
        self.b = Path(self.tmp.name) / "restored.sql"
        source = make()
        self.a.write_text(source, encoding="utf-8")
        patches = [
            patch.object(comp, "SOURCE_BYTES", len(source.encode())),
            patch.object(comp, "SOURCE_SHA256", hashlib.sha256(source.encode()).hexdigest()),
            patch.object(comp, "EXPECTED_SCHEMA", {
                "table": 6, "index": 0, "trigger": 0, "view": 0,
            }),
        ]
        for patched in patches:
            patched.start()
            self.addCleanup(patched.stop)

    def test_same_values_different_row_order(self):
        self.b.write_text(make(reverse=True), encoding="utf-8")
        result = comp.compare(self.a, self.b)
        self.assertTrue(result["allTableRowsEqual"])
        self.assertEqual(result["rows"], 10)

    def test_tampered_value_fails(self):
        self.b.write_text(make(tamper=True), encoding="utf-8")
        with self.assertRaisesRegex(comp.CompareError, "TABLE_CONTENT_DIFFER"):
            comp.compare(self.a, self.b)

    def test_extra_index_fails(self):
        self.b.write_text(make(extra_index=True), encoding="utf-8")
        with self.assertRaisesRegex(comp.CompareError, "STRUCTURE_COUNT_MISMATCH"):
            comp.compare(self.a, self.b)

    def test_changed_source_hash_fails(self):
        self.a.write_text(make() + "\n-- modified", encoding="utf-8")
        self.b.write_text(make(), encoding="utf-8")
        with self.assertRaisesRegex(comp.CompareError, "R141_SOURCE_HASH_MISMATCH"):
            comp.compare(self.a, self.b)

    def test_same_file_fails(self):
        with self.assertRaisesRegex(comp.CompareError, "SAME_SOURCE_AND_RESTORED_PATH"):
            comp.compare(self.a, self.a)

    def test_invalid_sql_fails_without_echoing_data(self):
        self.b.write_text("this is invalid sql;")
        with self.assertRaisesRegex(comp.CompareError, "DUMP_REPLAY_FAILED"):
            comp.compare(self.a, self.b)

    def test_local_integrity(self):
        conn = comp._connect(make())
        self.assertIsNone(comp._health(conn))
        conn.close()

    def test_attach_not_allowed(self):
        with self.assertRaisesRegex(comp.CompareError, "DUMP_REPLAY_FAILED"):
            comp._connect("ATTACH DATABASE '/tmp/something.db' AS other;")


if __name__ == "__main__":
    unittest.main()
