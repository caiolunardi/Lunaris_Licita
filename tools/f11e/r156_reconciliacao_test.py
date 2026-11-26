#!/usr/bin/env python3
"""Testes SINTETICOS (sem dados reais) da reconciliacao complementar R156 do excedente operacoes/eventos."""
import os, sqlite3, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import auditor  # noqa: E402
from r156_reconciliacao import reconcile  # noqa: E402

C = "empresa_sintetica"
DDL = """
CREATE TABLE operacoes(id TEXT PRIMARY KEY, empresa_id TEXT, tipo TEXT, estado TEXT, origem_dado TEXT, ator_id TEXT);
CREATE TABLE eventos_auditoria(id TEXT PRIMARY KEY, empresa_id TEXT, tipo_entidade TEXT, entidade_id_texto TEXT,
 acao TEXT, operacao_id TEXT, origem_dado TEXT);
CREATE TABLE documento_versoes(id TEXT PRIMARY KEY, empresa_id TEXT, operacao_id TEXT);
CREATE TABLE legado_anexos_pendentes(id TEXT PRIMARY KEY, empresa_id TEXT, aba TEXT, id_origem TEXT, campo TEXT,
 documento_versao_id TEXT);
"""
SRC = {"Operacoes": ["op1", "op2"], "Historico": ["ev1", "ev2"]}
REFS = [{"aba": "Boletos", "idOrigem": "b1", "campo": "Arquivo"}, {"aba": "Boletos", "idOrigem": "b2", "campo": "Arquivo"}]


def build(mut=None):
    pre, pos = sqlite3.connect(":memory:"), sqlite3.connect(":memory:")
    for c in (pre, pos):
        c.executescript(DDL)
        c.execute("INSERT INTO operacoes VALUES('nat_op',?,'F1_PRIMEIRO_ACESSO','CONCLUIDA','NATIVO','a')", (C,))
        c.execute("INSERT INTO eventos_auditoria VALUES('nat_ev',?,'EMPRESA','x','CADASTRAR_EMPRESA',NULL,'NATIVO')", (C,))
        c.execute("INSERT INTO operacoes VALUES('outra_op','outra','X','CONCLUIDA','NATIVO','a')")
    for tab, table in (("Operacoes", "operacoes"), ("Historico", "eventos_auditoria")):
        for sid in SRC[tab]:
            did = auditor.dest_id(C, tab, sid)
            if table == "operacoes":
                pos.execute("INSERT INTO operacoes VALUES(?,?,'LEGADO_OP','CONCLUIDA','LEGADO','a')", (did, C))
            else:
                pos.execute("INSERT INTO eventos_auditoria VALUES(?,?,'T','e','A',NULL,'LEGADO')", (did, C))
    for i, r in enumerate(REFS):
        pos.execute("INSERT INTO operacoes VALUES(?,?,'F11_RECONCILIAR_DOCUMENTO','CONCLUIDA','NATIVO','a')", ("int%d" % i, C))
        pos.execute("INSERT INTO documento_versoes VALUES(?,?,?)", ("ver%d" % i, C, "int%d" % i))
        pos.execute("INSERT INTO legado_anexos_pendentes VALUES(?,?,?,?,?,?)", ("ax%d" % i, C, r["aba"], r["idOrigem"], r["campo"], "ver%d" % i))
        pos.execute("INSERT INTO eventos_auditoria VALUES(?,?,'DOCUMENTO_VERSAO',?,'VERIFICAR_ESTADO',?,'NATIVO')",
                    ("verif_%d" % i, C, "ver%d" % i, "int%d" % i))
    if mut:
        mut(pre, pos)
    return reconcile(pos, pre, C, SRC, REFS)


def codes(r):
    return {f["codigo"] for f in r["falhas"]}


class T(unittest.TestCase):
    def test_excedente_explicado_individualmente(self):
        r = build()
        self.assertTrue(r["aprovado"], r["falhas"])
        for t in ("operacoes", "eventos_auditoria"):
            v = r["tabelas"][t]
            self.assertEqual(v["porClasse"], {"HISTORICO_LEGADO": 2, "PREEXISTENTE_NATIVO": 1, "GERADO_MIGRACAO": 2})
            self.assertEqual(v["excedente"], 3)
            self.assertEqual(v["excedenteExplicado"], 3)

    def test_extra_inexplicado_reprova(self):
        r = build(lambda pre, pos: pos.execute("INSERT INTO operacoes VALUES('x',?,'OUTRA','CONCLUIDA','NATIVO','a')", (C,)))
        self.assertFalse(r["aprovado"]); self.assertIn("linha_inexplicada", codes(r))
        r = build(lambda pre, pos: pos.execute("INSERT INTO eventos_auditoria VALUES('verif_z',?,'DOCUMENTO_VERSAO','verX','VERIFICAR_ESTADO','int0','NATIVO')", (C,)))
        self.assertFalse(r["aprovado"]); self.assertIn("linha_inexplicada", codes(r))

    def test_duplicidade_reprova(self):
        r = build(lambda pre, pos: pos.execute("INSERT INTO eventos_auditoria VALUES('verif_dup',?,'DOCUMENTO_VERSAO','ver0','VERIFICAR_ESTADO','int0','NATIVO')", (C,)))
        self.assertFalse(r["aprovado"]); self.assertIn("duplicidade_para_mesma_referencia", codes(r))

    def test_perdas_reprovam(self):
        r = build(lambda pre, pos: pos.execute("DELETE FROM operacoes WHERE id=?", (auditor.dest_id(C, "Operacoes", "op1"),)))
        self.assertFalse(r["aprovado"]); self.assertIn("historico_ausente", codes(r))
        r = build(lambda pre, pos: pos.execute("DELETE FROM eventos_auditoria WHERE id='nat_ev'"))
        self.assertFalse(r["aprovado"]); self.assertIn("preexistente_ausente", codes(r))
        r = build(lambda pre, pos: pos.execute("UPDATE operacoes SET estado='CANCELADA' WHERE id='nat_op'"))
        self.assertFalse(r["aprovado"]); self.assertIn("preexistente_alterada", codes(r))
        r = build(lambda pre, pos: pos.execute("DELETE FROM eventos_auditoria WHERE id='verif_1'"))
        self.assertFalse(r["aprovado"]); self.assertIn("bijecao_referencias_incompleta", codes(r))

    def test_legado_inesperado_e_f11d_nao_concluida_reprovam(self):
        r = build(lambda pre, pos: pos.execute("INSERT INTO operacoes VALUES('leg_x',?,'T','CONCLUIDA','LEGADO','a')", (C,)))
        self.assertFalse(r["aprovado"]); self.assertIn("legado_nao_esperado", codes(r))
        r = build(lambda pre, pos: pos.execute("UPDATE operacoes SET estado='PENDENTE' WHERE id='int1'"))
        self.assertFalse(r["aprovado"]); self.assertIn("linha_inexplicada", codes(r))
        r = build(lambda pre, pos: pos.execute("UPDATE eventos_auditoria SET operacao_id='int0' WHERE id='verif_1'"))
        self.assertFalse(r["aprovado"]); self.assertIn("linha_inexplicada", codes(r))
        r = build(lambda pre, pos: pos.execute("UPDATE documento_versoes SET operacao_id='int0' WHERE id='ver1'"))
        self.assertFalse(r["aprovado"]); self.assertIn("operacao_compartilhada_entre_referencias", codes(r))

    def test_referencia_sem_versao_reprova(self):
        r = build(lambda pre, pos: pos.execute("UPDATE legado_anexos_pendentes SET documento_versao_id=NULL WHERE id='ax1'"))
        self.assertFalse(r["aprovado"]); self.assertIn("referencia_sem_versao_ou_operacao", codes(r))


if __name__ == "__main__":
    unittest.main()
