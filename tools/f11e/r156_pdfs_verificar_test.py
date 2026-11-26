#!/usr/bin/env python3
"""Testes SINTETICOS da verificacao independente dos PDFs (R156 B2)."""
import hashlib, json, os, shutil, sys, tempfile, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from r156_pdfs_verificar import verify  # noqa: E402


def pdf(label):
    return b"%PDF-1.4\n% sintetico " + label.encode() + b"\ntrailer<<>>\n%%EOF\n"


class T(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        for x in ("baix", "orig", "vol"):
            os.makedirs(os.path.join(self.d, x))
        self.refs = [("Boletos", "b1", "Arquivo"), ("Licitacoes", "l1", "ArquivoPropostaURL")]
        docs, ver, itens = [], [], []
        for i, (aba, ido, campo) in enumerate(self.refs):
            b = pdf(ido)
            h = hashlib.sha256(b).hexdigest()
            open(os.path.join(self.d, "orig", ido + ".pdf"), "wb").write(b)
            open(os.path.join(self.d, "vol", h + ".pdf"), "wb").write(b)
            open(os.path.join(self.d, "baix", "%02d.pdf" % (i + 1)), "wb").write(b)
            docs.append({"aba": aba, "idOrigem": ido, "campo": campo, "sha256": h, "bytes": len(b)})
            ver.append({"aba": aba, "idOrigem": ido, "campo": campo, "sha256": h, "bytes": len(b), "nome": ido + ".pdf"})
            itens.append({"n": i + 1, "refId": "ref%d" % i, "aba": aba, "idOrigem": ido, "campo": campo, "status": 200,
                          "arquivo": "%02d.pdf" % (i + 1), "sha256": h, "refHeaderConfere": True})
        self.man = {"mecanismo": "teste", "itens": itens}
        json.dump(self.man, open(os.path.join(self.d, "baix", "manifest.json"), "w"))
        json.dump(ver, open(os.path.join(self.d, "ver.json"), "w"))
        json.dump({"importacao": {"anexos": 2}, "documentos": docs}, open(os.path.join(self.d, "pkg.json"), "w"))

    def tearDown(self):
        shutil.rmtree(self.d, ignore_errors=True)

    def run_v(self):
        j = lambda *p: os.path.join(self.d, *p)
        return verify(j("baix"), j("ver.json"), j("orig"), j("vol"), j("pkg.json"))

    def test_ok(self):
        r = self.run_v()
        self.assertTrue(r["aprovado"], r)
        self.assertEqual(r["originaisDoGestorConferidos"], 2)

    def test_bytes_adulterados_reprovam(self):
        with open(os.path.join(self.d, "baix", "01.pdf"), "ab") as f:
            f.write(b"x")
        self.assertFalse(self.run_v()["aprovado"])

    def test_associacao_trocada_reprova(self):
        self.man["itens"][0]["arquivo"], self.man["itens"][1]["arquivo"] = "02.pdf", "01.pdf"
        json.dump(self.man, open(os.path.join(self.d, "baix", "manifest.json"), "w"))
        self.assertFalse(self.run_v()["aprovado"])

    def test_download_ausente_reprova(self):
        os.remove(os.path.join(self.d, "baix", "02.pdf"))
        self.assertFalse(self.run_v()["aprovado"])


if __name__ == "__main__":
    unittest.main()
