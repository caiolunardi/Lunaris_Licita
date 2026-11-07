"""R2: fidelidade historica dos dados do Apps Script, sem D1 remoto.

N01: parcela substituida e nova parcela ativa compartilham numero, mas nunca
duas ativas. N02: compra cancelada pode ser preservada sem falsificacao quando
boleto LEGADO esta sob conferencia. N14: credito historico de venda encerrada
e um fato imutavel cuja CONFERENCIA pode ocorrer depois, sem estorno ficticio.
"""
import sqlite3
import unittest
from test_ddl_v1 import DdlBase


class TestR2FidelidadeHistorica(DdlBase):
    def setUp(self):
        super().setUp()
        self.seed()

    def criar_operacao_conferencia(self, ident="op_legal", empresa="e1",
                                  tipo="CONFERIR_RECEBIMENTO_LEGADO",
                                  ator="Analista responsavel"):
        self.insert("operacoes", id=ident, empresa_id=empresa, tipo=tipo,
                    hash_pedido="hash-"+ident, ator_original=ator,
                    estado="EM_ANDAMENTO")

    def receber_legado(self, ident="rec_legado", valor=1200, retencao=0,
                       conta="cr1", conferencia="PENDENTE"):
        self.insert("recebimentos", id=ident, empresa_id="e1",
                    conta_receber_id=conta, tipo_movimento="RECEBIMENTO",
                    data_credito="2024-01-22", valor_recebido_cent=valor,
                    retencao_confirmada_cent=retencao,
                    referencia_externa="extrato-2024",
                    origem_dado="LEGADO", conferencia=conferencia,
                    conferencia_legado_original="VALIDADO")

    def conferir(self, ident="rec_legado", situacao="VALIDADO",
                 operacao="op_legal", motivo="Extrato bancario revisado"):
        self.db.execute(
            "UPDATE recebimentos SET conferencia=?, "
            "conferencia_operacao_id=?, conferencia_motivo=?, "
            "conferencia_em=strftime('%Y-%m-%dT%H:%M:%fZ','now'), "
            "versao=versao+1 WHERE id=?",
            (situacao,operacao,motivo,ident)
        )

    def encerramento_antigo(self):
        self.insert("licitacao_encerramentos", id="fechamento_antigo",
                    empresa_id="e1", licitacao_id="l1",
                    encerrada_em="2024-04-20T09:00:00Z",
                    motivo="historico encerrado")

    def test_n01_parcela_substituida_e_ativa_com_mesmo_numero(self):
        self.db.execute(
            "UPDATE contas_receber SET cancelada=1,"
            "motivo_cancelamento='Parcela substituída' WHERE id='cr1'")
        self.insert("contas_receber", id="cr_nova", empresa_id="e1",
                    nota_fiscal_id="nf1", parcela=1,
                    valor_bruto_cent=5000, cancelada=0)
        result=self.db.execute(
            "SELECT id,cancelada,motivo_cancelamento "
            "FROM contas_receber WHERE nota_fiscal_id='nf1' AND parcela=1 "
            "ORDER BY id").fetchall()
        self.assertEqual(len(result),2)
        self.assertEqual(result[0],("cr1",1,"Parcela substituída"))
        self.assertEqual(result[1][0:2],("cr_nova",0))

    def test_n01_duas_parcelas_ativas_mesmo_numero_continuam_proibidas(self):
        self.rejects("contas_receber",id="segunda",empresa_id="e1",
                     nota_fiscal_id="nf1",parcela=1,valor_bruto_cent=1000)

    def test_n01_reativacao_de_parcela_substituida_com_ativa_rejeitada(self):
        self.db.execute("UPDATE contas_receber SET cancelada=1 WHERE id='cr1'")
        self.insert("contas_receber",id="nova",empresa_id="e1",
                    nota_fiscal_id="nf1",parcela=1,valor_bruto_cent=5000)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE contas_receber SET cancelada=0 WHERE id='cr1'")

    def test_n01_multiplas_parcelas_canceladas_preservam_rastro(self):
        self.db.execute("UPDATE contas_receber SET cancelada=1 WHERE id='cr1'")
        for index in (1,2):
            self.insert("contas_receber",id=f"hist_{index}",empresa_id="e1",
                        nota_fiscal_id="nf1",parcela=1,valor_bruto_cent=2500,
                        cancelada=1,motivo_cancelamento="Parcela substituída")
        self.insert("contas_receber",id="atual",empresa_id="e1",
                    nota_fiscal_id="nf1",parcela=1,valor_bruto_cent=5000)
        self.assertEqual(self.db.execute(
            "SELECT count(*) FROM contas_receber WHERE nota_fiscal_id='nf1' "
            "AND parcela=1 AND cancelada=0").fetchone(),(1,))

    def test_n01_unicidade_por_nota_fiscal_nao_por_numero_global(self):
        self.insert("contas_receber",id="nf2_2",empresa_id="e2",
                    nota_fiscal_id="nf2",parcela=2,valor_bruto_cent=3500)
        self.assertEqual(self.db.execute(
            "SELECT count(*) FROM contas_receber WHERE parcela=2").fetchone(),(1,))

    def test_n02_boleto_cancelado_legado_em_compra_cancelada_preservado(self):
        self.db.execute("UPDATE compras SET situacao='CANCELADA' WHERE id='co1'")
        self.insert("titulos_pagar",id="boleto_antigo",empresa_id="e1",
                    tipo="FORNECEDOR",compra_id="co1",fornecedor_id="f1",
                    cancelado=1,motivo_cancelamento="Compra cancelada",
                    origem_dado="LEGADO",conferencia="PENDENTE",
                    valor_nominal_cent=11900)
        self.assertEqual(self.db.execute(
            "SELECT compra_id,fornecedor_id,cancelado,origem_dado,conferencia "
            "FROM titulos_pagar WHERE id='boleto_antigo'"
        ).fetchone(),("co1","f1",1,"LEGADO","PENDENTE"))
        self.assertEqual(self.db.execute(
            "SELECT situacao FROM compras WHERE id='co1'").fetchone(),
            ("CANCELADA",))
        self.assertEqual(self.db.execute("PRAGMA foreign_key_check").fetchall(),[])

    def test_n02_legado_pendente_ativo_com_compra_cancelada_fica_em_conferencia(self):
        self.db.execute("UPDATE compras SET situacao='CANCELADA' WHERE id='co1'")
        self.insert("titulos_pagar",id="incerto",empresa_id="e1",
                    tipo="FORNECEDOR",compra_id="co1",fornecedor_id="f1",
                    cancelado=0,origem_dado="LEGADO",conferencia="PENDENTE")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE titulos_pagar SET conferencia='VALIDADO' "
                            "WHERE id='incerto'")

    def test_n02_legado_cancelado_pode_ser_reconciliado_sem_forjar_compra(self):
        self.db.execute("UPDATE compras SET situacao='CANCELADA' WHERE id='co1'")
        self.insert("titulos_pagar",id="cancelado_legado",empresa_id="e1",
                    tipo="FORNECEDOR",compra_id="co1",fornecedor_id="f1",
                    cancelado=1,origem_dado="LEGADO",conferencia="PENDENTE")
        self.db.execute("UPDATE titulos_pagar SET conferencia='VALIDADO' "
                        "WHERE id='cancelado_legado'")
        self.assertEqual(self.db.execute(
            "SELECT conferencia FROM titulos_pagar WHERE id='cancelado_legado'"
        ).fetchone(),("VALIDADO",))

    def test_n02_nativo_com_compra_cancelada_e_rejeitado(self):
        self.db.execute("UPDATE compras SET situacao='CANCELADA' WHERE id='co1'")
        for canceled in (0,1):
            self.rejects("titulos_pagar",id=f"nativo_{canceled}",empresa_id="e1",
                         tipo="FORNECEDOR",compra_id="co1",fornecedor_id="f1",
                         origem_dado="NATIVO",cancelado=canceled)

    def test_n02_nativo_com_compra_confirmada_e_valido(self):
        self.db.execute("UPDATE compras SET situacao='CONFIRMADA' WHERE id='co1'")
        self.insert("titulos_pagar",id="nativo_ok",empresa_id="e1",
                    tipo="FORNECEDOR",compra_id="co1",fornecedor_id="f1",
                    origem_dado="NATIVO",valor_nominal_cent=1000)

    def test_n02_compra_inexistente_ou_fornecedor_incorreto_rejeitados_no_legado(self):
        self.db.execute("UPDATE compras SET situacao='CANCELADA' WHERE id='co1'")
        self.insert("fornecedores",id="outro_f1",empresa_id="e1",nome="Outro")
        self.rejects("titulos_pagar",id="compra_fake",empresa_id="e1",
                     tipo="FORNECEDOR",compra_id="co_fake",fornecedor_id="f1",
                     origem_dado="LEGADO",conferencia="PENDENTE")
        self.rejects("titulos_pagar",id="fornecedor_errado",empresa_id="e1",
                     tipo="FORNECEDOR",compra_id="co1",fornecedor_id="outro_f1",
                     origem_dado="LEGADO",conferencia="PENDENTE")
        self.rejects("titulos_pagar",id="sem_fornecedor",empresa_id="e1",
                     tipo="FORNECEDOR",compra_id="co1",fornecedor_id=None,
                     origem_dado="LEGADO",conferencia="PENDENTE")

    def test_n02_boleto_avulso_nao_precisa_de_compra(self):
        self.insert("titulos_pagar",id="avulso",empresa_id="e1",
                    tipo="FORNECEDOR",compra_id=None,fornecedor_id="f1")
        self.insert("titulos_pagar",id="diverso",empresa_id="e1",
                    tipo="DIVERSO",compra_id=None,beneficiario="Internet",
                    categoria_despesa="SERVICOS",valor_nominal_cent=7000)

    def test_n14_importacao_de_credito_legado_encerrado_sem_estorno_falso(self):
        self.encerramento_antigo()
        self.receber_legado()
        self.assertEqual(self.db.execute(
            "SELECT count(*) FROM recebimentos WHERE conta_receber_id='cr1'"
        ).fetchone(),(1,))
        self.assertEqual(self.db.execute(
            "SELECT conferencia,conferencia_legado_original FROM recebimentos WHERE id='rec_legado'"
        ).fetchone(),("PENDENTE","VALIDADO"))

    def test_n14_importacao_diretamente_validada_e_rejeitada(self):
        self.encerramento_antigo()
        with self.assertRaises(sqlite3.IntegrityError):
            self.receber_legado(conferencia="VALIDADO")

    def test_n14_conferencia_tardia_de_credito_encerrado_e_auditada(self):
        self.encerramento_antigo()
        self.receber_legado(valor=1200,retencao=200)
        self.criar_operacao_conferencia()
        self.conferir()
        self.assertEqual(self.db.execute(
            "SELECT valor_recebido_cent,retencao_confirmada_cent,"
            "conferencia,versao,conferencia_legado_original "
            "FROM recebimentos WHERE id='rec_legado'"
        ).fetchone(),(1200,200,"VALIDADO",2,"VALIDADO"))
        self.assertEqual(self.db.execute(
            "SELECT count(*) FROM recebimentos WHERE conta_receber_id='cr1'"
        ).fetchone(),(1,))
        self.assertEqual(self.db.execute(
            "SELECT estado_saldo,saldo_cent FROM v_contas_receber_saldos WHERE id='cr1'"
        ).fetchone(),("CONFERIDO",3600))
        self.assertEqual(self.db.execute(
            "SELECT acao,ator_original,operacao_id FROM eventos_auditoria "
            "WHERE entidade_id_texto='rec_legado'"
        ).fetchone(),("CONFERIR_RECEBIMENTO_LEGADO","Analista responsavel","op_legal"))

    def test_n14_conferencia_inconsistente_nao_finge_saldo_conferido(self):
        self.encerramento_antigo()
        self.receber_legado(valor=5400)
        self.criar_operacao_conferencia()
        self.conferir(situacao="INCONSISTENTE",motivo="Valor historico excede bruto")
        self.assertEqual(self.db.execute(
            "SELECT conferencia FROM recebimentos WHERE id='rec_legado'"
        ).fetchone(),("INCONSISTENTE",))
        self.assertEqual(self.db.execute(
            "SELECT estado_saldo,saldo_cent FROM v_contas_receber_saldos WHERE id='cr1'"
        ).fetchone(),("PENDENTE_CONFERENCIA",None))

    def test_n14_nao_validar_valor_historico_acima_do_bruto(self):
        self.receber_legado(valor=5500)
        self.criar_operacao_conferencia()
        with self.assertRaises(sqlite3.IntegrityError):
            self.conferir()
        self.assertEqual(self.db.execute(
            "SELECT conferencia FROM recebimentos WHERE id='rec_legado'"
        ).fetchone(),("PENDENTE",))

    def test_n14_sem_operacao_justificativa_ou_relogio_valido_rejeita(self):
        self.receber_legado()
        self.criar_operacao_conferencia()
        with self.assertRaises(sqlite3.IntegrityError):
            self.conferir(operacao=None)
        with self.assertRaises(sqlite3.IntegrityError):
            self.conferir(motivo="curto")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "UPDATE recebimentos SET conferencia='VALIDADO', "
                "conferencia_operacao_id='op_legal', "
                "conferencia_motivo='revisao de extrato', "
                "conferencia_em='2000-01-01T00:00:00Z',versao=versao+1 "
                "WHERE id='rec_legado'")

    def test_n14_operacao_de_outro_tipo_ou_empresa_nao_atesta(self):
        self.receber_legado()
        self.criar_operacao_conferencia(ident="op_falsa",tipo="PAGAR_BOLETO")
        self.criar_operacao_conferencia(ident="op_outra",empresa="e2")
        with self.assertRaises(sqlite3.IntegrityError):
            self.conferir(operacao="op_falsa")
        with self.assertRaises(sqlite3.IntegrityError):
            self.conferir(operacao="op_outra")

    def test_n14_nao_mudar_valor_ou_origem_durante_conferencia(self):
        self.receber_legado()
        self.criar_operacao_conferencia()
        for col, newval in (
            ("valor_recebido_cent",999),("data_credito","2025-01-01"),
            ("conta_receber_id","cr2"),("origem_dado","NATIVO"),
            ("conferencia_legado_original","INCONSISTENTE")
        ):
            with self.assertRaises(sqlite3.IntegrityError):
                self.db.execute(
                    f"UPDATE recebimentos SET {col}=?,conferencia='VALIDADO', "
                    "conferencia_operacao_id='op_legal',"
                    "conferencia_motivo='Extrato bancario revisado',"
                    "conferencia_em=strftime('%Y-%m-%dT%H:%M:%fZ','now'),"
                    "versao=versao+1 WHERE id='rec_legado'",(newval,))

    def test_n14_uma_conferencia_somente_e_sem_estorno_inventado(self):
        self.receber_legado()
        self.criar_operacao_conferencia()
        self.conferir()
        with self.assertRaises(sqlite3.IntegrityError):
            self.conferir(situacao="INCONSISTENTE")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("DELETE FROM recebimentos WHERE id='rec_legado'")
        self.assertEqual(self.db.execute(
            "SELECT count(*) FROM recebimentos WHERE tipo_movimento='ESTORNO'"
        ).fetchone(),(0,))

    def test_n14_nativo_continua_append_only(self):
        self.insert("recebimentos",id="nativo",empresa_id="e1",
                    conta_receber_id="cr1",tipo_movimento="RECEBIMENTO",
                    data_credito="2026-11-07",valor_recebido_cent=500,
                    retencao_confirmada_cent=0,origem_dado="NATIVO")
        self.criar_operacao_conferencia()
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "UPDATE recebimentos SET conferencia='VALIDADO', "
                "conferencia_operacao_id='op_legal',"
                "conferencia_motivo='Extrato bancario revisado',"
                "conferencia_em=strftime('%Y-%m-%dT%H:%M:%fZ','now'),"
                "versao=versao+1 WHERE id='nativo'")

    def test_r2_fk_e_integridade_no_final(self):
        self.test_n01_parcela_substituida_e_ativa_com_mesmo_numero()
        self.test_n02_boleto_avulso_nao_precisa_de_compra()
        self.encerramento_antigo()
        self.receber_legado()
        self.assertEqual(self.db.execute("PRAGMA foreign_key_check").fetchall(),[])
        self.assertEqual(self.db.execute("PRAGMA integrity_check").fetchone(),("ok",))


if __name__=="__main__":
    unittest.main()
