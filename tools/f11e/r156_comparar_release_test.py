#!/usr/bin/env python3
"""Testes SINTETICOS do comparador ANTES x DEPOIS do RELEASE (R156)."""
import os, sqlite3, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from r156_comparar_release import compare  # noqa: E402

DDL = """
CREATE TABLE empresas(id TEXT PRIMARY KEY, nome TEXT, ativo INTEGER);
CREATE TABLE f11_migracao_jobs(id TEXT PRIMARY KEY, empresa_id TEXT, estado TEXT, atualizado_em TEXT);
CREATE TABLE lotes_migracao(id TEXT PRIMARY KEY, empresa_id TEXT, estado TEXT, conferencia TEXT);
CREATE TABLE notificacoes_envios(id TEXT PRIMARY KEY, empresa_id TEXT);
CREATE TABLE titulos_pagar(id TEXT PRIMARY KEY, empresa_id TEXT, valor INTEGER);
CREATE TABLE _cf_KV(key TEXT PRIMARY KEY, value BLOB);
"""


def pair(mut=None, release=True):
    b, a = sqlite3.connect(":memory:"), sqlite3.connect(":memory:")
    for c in (b, a):
        c.executescript(DDL)
        c.execute("INSERT INTO empresas VALUES('e1','Alvo',0),('e2','Outra',1)")
        c.execute("INSERT INTO f11_migracao_jobs VALUES('j1','e1','CONFERENCIA',NULL)")
        c.execute("INSERT INTO lotes_migracao VALUES('j1','e1','CONFERENCIA','PENDENTE')")
        c.execute("INSERT INTO titulos_pagar VALUES('t1','e1',100),('t2','e2',5)")
    if release:
        a.execute("UPDATE empresas SET ativo=1 WHERE id='e1'")
        a.execute("UPDATE f11_migracao_jobs SET estado='LIBERADO',atualizado_em='x' WHERE id='j1'")
        a.execute("UPDATE lotes_migracao SET estado='APROVADO',conferencia='VALIDADO' WHERE id='j1'")
    a.execute("INSERT INTO _cf_KV VALUES('interno',x'00')")
    if mut:
        mut(a)
    return compare(b, a, "e1")


class T(unittest.TestCase):
    def test_release_exato_aprovado(self):
        r = pair()
        self.assertTrue(r["aprovado"], r)
        self.assertEqual(r["releaseAlteracoes"], {"empresas": 1, "f11_migracao_jobs": 1, "lotes_migracao": 1})

    def test_sem_release_reprova(self):
        self.assertFalse(pair(release=False)["aprovado"])

    def test_qualquer_outra_diferenca_reprova(self):
        for m in [lambda a: a.execute("INSERT INTO notificacoes_envios VALUES('n1','e1')"),
                  lambda a: a.execute("UPDATE titulos_pagar SET valor=101 WHERE id='t1'"),
                  lambda a: a.execute("DELETE FROM titulos_pagar WHERE id='t2'"),
                  lambda a: a.execute("UPDATE empresas SET ativo=0 WHERE id='e2'"),
                  lambda a: a.execute("UPDATE empresas SET nome='X' WHERE id='e1'"),
                  lambda a: a.execute("UPDATE lotes_migracao SET conferencia='PENDENTE' WHERE id='j1'"),
                  lambda a: a.execute("CREATE TABLE nova(x)")]:
            self.assertFalse(pair(m)["aprovado"])


if __name__ == "__main__":
    unittest.main()
