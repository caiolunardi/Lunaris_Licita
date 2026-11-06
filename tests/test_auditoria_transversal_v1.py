"""Auditoria transversal V1: provas de estados permitidos/bloqueados PELO DDL ATUAL.

Este teste NAO aprova os estados demonstrados. Os casos PASSAM se o defeito
descrito for reproduzivel, servindo como evidência de auditoria separada da
branch de implementação. Nenhum D1 remoto e nenhuma entrada de produção.
"""
import sqlite3
import unittest
from test_ddl_v1 import DdlBase


class TestReproducoesAdversariaisV1(DdlBase):
    def setUp(self):
        super().setUp()
        self.seed()

    def test_A01_compra_inexistente_em_titulo_com_fornecedor_nulo(self):
        """BLOQUEANTE: FK composta e ignorada quando fornecedor_id IS NULL."""
        self.insert("titulos_pagar", id="exploit_a01", empresa_id="e1",
                    tipo="FORNECEDOR", compra_id="compra_inexistente",
                    fornecedor_id=None, valor_nominal_cent=1200)
        self.assertEqual(self.db.execute(
            "SELECT compra_id, fornecedor_id FROM titulos_pagar WHERE id='exploit_a01'"
        ).fetchone(), ("compra_inexistente", None))
        self.assertEqual(self.db.execute("PRAGMA foreign_key_check").fetchall(), [])

    def test_A02_cotacao_item_pertence_a_outra_licitacao_da_mesma_empresa(self):
        """ALTO: FKs isoladas validam existencia, nao a identidade conjunta."""
        self.insert("licitacoes", id="l1b", empresa_id="e1",
                    orgao_id="o1", numero="outra-licitacao")
        self.insert("licitacao_itens", id="li1b", empresa_id="e1",
                    licitacao_id="l1b", numero_item="99")
        self.insert("cotacoes_precos", id="cot_referencia_cruzada",
                    empresa_id="e1", licitacao_id="l1",
                    item_licitacao_id="li1b", entrada_json="{}")
        self.assertEqual(self.db.execute("PRAGMA foreign_key_check").fetchall(), [])

    def test_A03_documento_pendente_nao_pode_chegar_a_verificado(self):
        """BLOQUEANTE: versao append-only impossibilita transicao do estado."""
        self.assertEqual(self.db.execute(
            "SELECT estado_integridade FROM documento_versoes WHERE id='v1'"
        ).fetchone(), ("PENDENTE",))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "UPDATE documento_versoes SET estado_integridade='VERIFICADO' WHERE id='v1'"
            )

    def test_A04_titulo_ja_pago_pode_ser_cancelado(self):
        """ALTO: mutacao no titulo transforma PAGO em CANCELADO na view."""
        self.insert("titulo_baixas", id="baixa_a04", empresa_id="e1",
                    titulo_id="t1", tipo="QUITACAO",
                    data_pagamento="2026-01-31", valor_pago_cent=18000)
        self.assertEqual(self.db.execute(
            "SELECT situacao FROM v_titulos_situacao WHERE id='t1'"
        ).fetchone(), ("PAGO",))
        self.db.execute("UPDATE titulos_pagar SET cancelado=1 WHERE id='t1'")
        self.assertEqual(self.db.execute(
            "SELECT situacao FROM v_titulos_situacao WHERE id='t1'"
        ).fetchone(), ("CANCELADO",))

    def test_A05_titulo_cancelado_ainda_admite_quitacao_nova(self):
        """ALTO: a baixa nao verifica o cancelamento do titulo."""
        self.db.execute("UPDATE titulos_pagar SET cancelado=1 WHERE id='t1'")
        self.insert("titulo_baixas", id="baixa_a05", empresa_id="e1",
                    titulo_id="t1", tipo="QUITACAO",
                    data_pagamento="2026-01-31", valor_pago_cent=18000)
        self.assertEqual(self.db.execute(
            "SELECT count(*) FROM titulo_baixas WHERE titulo_id='t1'"
        ).fetchone(), (1,))

    def test_A06_arquivado_com_destino_drive_pendente(self):
        """BLOQUEANTE: estado ARQUIVADO nao exige destino.status VERIFICADO."""
        self.insert("documento_localizacoes", id="drive_pendente",
                    empresa_id="e1", versao_id="v1",
                    provedor="DRIVE", drive_file_id="sem_verificacao",
                    status="PENDENTE")
        self.insert("documento_transferencias", id="transfer_a06",
                    empresa_id="e1", versao_id="v1",
                    destino_localizacao_id="drive_pendente",
                    destino_provedor="DRIVE", estado="ARQUIVADO",
                    verificado_em="2026-11-06T22:00:00Z", idempotencia="a06")
        self.assertEqual(self.db.execute(
            "SELECT status FROM documento_localizacoes WHERE id='drive_pendente'"
        ).fetchone(), ("PENDENTE",))

    def test_A07_legado_pendente_produz_saldo_negativo_na_view(self):
        """ALTO: vista inclui movimentos de importacao sem conferencia."""
        self.insert("recebimentos", id="legacy_a07", empresa_id="e1",
                    conta_receber_id="cr1", origem_dado="LEGADO",
                    conferencia="PENDENTE", tipo_movimento="RECEBIMENTO",
                    data_credito="2026-11-06",
                    valor_recebido_cent=6000, retencao_confirmada_cent=0)
        self.assertEqual(self.db.execute(
            "SELECT saldo_cent FROM v_contas_receber_saldos WHERE id='cr1'"
        ).fetchone(), (-1000,))

    def test_A08_credito_em_nota_fiscal_rascunho(self):
        """ALTO: legado bloqueia credito sem NF emitida e empenho confirmado."""
        self.assertNotIn(self.db.execute(
            "SELECT situacao FROM notas_fiscais WHERE id='nf1'"
        ).fetchone()[0], ("EMITIDA", "APRESENTADA"))
        self.insert("recebimentos", id="credito_rascunho", empresa_id="e1",
                    conta_receber_id="cr1", tipo_movimento="RECEBIMENTO",
                    data_credito="2026-11-06",
                    valor_recebido_cent=100, retencao_confirmada_cent=0)
        self.assertEqual(self.db.execute(
            "SELECT count(*) FROM recebimentos WHERE id='credito_rascunho'"
        ).fetchone(), (1,))

    def test_A09_data_impossivel_e_aceita_somente_por_formato(self):
        """MEDIO: GLOB YYYY-MM-DD nao valida o calendario civil."""
        self.insert("titulos_pagar", id="data_invalida", empresa_id="e1",
                    tipo="DIVERSO", beneficiario="Servico",
                    categoria_despesa="DIVERSOS", vencimento="2026-02-31",
                    valor_nominal_cent=100)
        self.assertEqual(self.db.execute(
            "SELECT vencimento FROM titulos_pagar WHERE id='data_invalida'"
        ).fetchone(), ("2026-02-31",))

    def test_A10_hash_de_operacao_concluida_pode_ser_reescrito(self):
        """ALTO: idempotencia por ID e hash nao protegida contra UPDATE."""
        self.insert("operacoes", id="op_a10", empresa_id="e1",
                    tipo="PAGAR_BOLETO", hash_pedido="hash-original",
                    estado="CONCLUIDA")
        self.db.execute(
            "UPDATE operacoes SET hash_pedido='hash-substituido' WHERE id='op_a10'"
        )
        self.assertEqual(self.db.execute(
            "SELECT hash_pedido FROM operacoes WHERE id='op_a10'"
        ).fetchone(), ("hash-substituido",))

    def test_A11_anexo_nf_de_venda_no_registro_compra(self):
        """MEDIO: papel e dono individualmente validos, em conjunto incoerentes."""
        self.insert("documento_vinculos", id="papel_incorreto",
                    empresa_id="e1", documento_id="d1",
                    papel="NF_VENDA_PDF", compra_id="co1")
        self.assertEqual(self.db.execute("PRAGMA foreign_key_check").fetchall(), [])

    def test_A12_licitacao_reaberta_com_data_de_encerramento_antiga(self):
        """ALTO: prazo de arquivamento pode divergir entre duas tabelas."""
        self.db.execute(
            "UPDATE licitacoes SET encerrada_em='2024-01-01T10:00:00Z' WHERE id='l1'"
        )
        self.insert("licitacao_encerramentos", id="enc_a12",
                    empresa_id="e1", licitacao_id="l1",
                    encerrada_em="2024-01-01T10:00:00Z", motivo="concluido")
        self.db.execute(
            "UPDATE licitacao_encerramentos SET reaberta_em='2026-10-01T10:00:00Z', "
            "motivo_reabertura='nova pendencia' WHERE id='enc_a12'"
        )
        self.assertEqual(self.db.execute(
            "SELECT encerrada_em FROM licitacoes WHERE id='l1'"
        ).fetchone(), ("2024-01-01T10:00:00Z",))


if __name__ == "__main__":
    unittest.main()
