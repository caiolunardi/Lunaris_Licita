#!/usr/bin/env python3
"""F11E R156 B2 - verificacao INDEPENDENTE dos bytes dos PDFs migrados (local, sem rede).

Entrada: diretorio com os PDFs baixados do armazenamento de destino (Google Drive da empresa) pela rota
oficial somente-leitura do Worker + manifest.json (associacao referencia -> arquivo). O SHA-256 e o tamanho
sao RECALCULADOS aqui a partir dos bytes baixados (nunca lidos do banco) e comparados com os originais R152:
o arquivo original do gestor (/privado/anexos/<nome>), a copia verificada no volume (/dados/anexos/<sha>.pdf)
e o registro de verificados.json; a associacao (aba, id de origem, campo) deve ser a do pacote, 1:1.
"""
import argparse, hashlib, json, os, sys


def sha(b):
    return hashlib.sha256(b).hexdigest()


def rd(p):
    with open(p, "rb") as f:
        return f.read()


def verify(baixados, verificados, originais, volume, pacote):
    man = json.load(open(os.path.join(baixados, "manifest.json"), encoding="utf-8"))
    ver = json.load(open(verificados, encoding="utf-8"))
    pkg = json.load(open(pacote, encoding="utf-8"))
    key = lambda d: (d["aba"], d["idOrigem"], d["campo"])
    vmap, dl = {}, {}
    for v in ver:
        vmap.setdefault(key(v), []).append(v)
    for it in man.get("itens", []):
        dl.setdefault(key(it), []).append(it)
    docs, refs = [], set()
    for d in pkg.get("documentos", []):
        k = key(d)
        e = {"aba": d["aba"], "campo": d["campo"], "sha12Pacote": d["sha256"][:12]}
        got, orig = dl.get(k, []), vmap.get(k, [])
        e["associacaoUnica"] = len(got) == 1 and len(orig) == 1
        if not e["associacaoUnica"]:
            e["ok"] = False; docs.append(e); continue
        g, o = got[0], orig[0]
        refs.add(g.get("refId"))
        p = os.path.join(baixados, os.path.basename(g.get("arquivo") or ""))
        b = rd(p) if g.get("arquivo") and os.path.isfile(p) else None
        e["baixado"] = b is not None and g.get("status") == 200
        if b is None:
            e["ok"] = False; docs.append(e); continue
        h = sha(b)
        po = os.path.join(originais, os.path.basename(o.get("nome") or ""))
        pv = os.path.join(volume, o["sha256"] + ".pdf")
        bo = rd(po) if os.path.isfile(po) else None
        bv = rd(pv) if os.path.isfile(pv) else None
        e.update({"sha12Baixado": h[:12], "bytesBaixado": len(b),
                  "pdfValido": b[:5] == b"%PDF-" and b"%%EOF" in b[-2048:],
                  "originalGestorPresente": bo is not None, "copiaVolumePresente": bv is not None,
                  "igualOriginalGestor": bo is not None and sha(bo) == h and len(bo) == len(b),
                  "igualCopiaVolume": bv is not None and sha(bv) == h and len(bv) == len(b),
                  "igualRegistroR152": o["sha256"] == h and o.get("bytes") == len(b),
                  "igualPacote": d["sha256"] == h and (d.get("bytes") is None or d["bytes"] == len(b)),
                  "shaManifestoConfere": g.get("sha256") == h, "cabecalhoRefConfere": g.get("refHeaderConfere") is True})
        e["ok"] = all(e[x] for x in ("baixado", "pdfValido", "igualCopiaVolume", "igualRegistroR152", "igualPacote",
                                     "shaManifestoConfere", "cabecalhoRefConfere")) and \
            (e["igualOriginalGestor"] or not e["originalGestorPresente"])
        docs.append(e)
    extras = [k for k in dl if k not in {key(d) for d in pkg.get("documentos", [])}]
    shas = [x.get("sha12Baixado") for x in docs if x.get("sha12Baixado")]
    res = {"formato": "f11e-r156-pdfs-independentes-1", "mecanismo": man.get("mecanismo"), "total": len(docs),
           "verificados": sum(1 for x in docs if x["ok"]),
           "originaisDoGestorConferidos": sum(1 for x in docs if x.get("igualOriginalGestor")),
           "referenciasDistintas": len(refs), "baixadosSemReferenciaNoPacote": len(extras),
           "documentos": docs}
    res["aprovado"] = (res["total"] == len(pkg.get("documentos", [])) == pkg["importacao"]["anexos"] and
                       res["verificados"] == res["total"] and res["referenciasDistintas"] == res["total"] and not extras)
    res["shaDistintos"] = len(set(shas))
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--baixados", required=True)
    ap.add_argument("--verificados", default="/dados/anexos/verificados.json")
    ap.add_argument("--originais", default="/privado/anexos")
    ap.add_argument("--volume", default="/dados/anexos")
    ap.add_argument("--pacote", required=True)
    ap.add_argument("--saida", required=True)
    a = ap.parse_args()
    res = verify(a.baixados, a.verificados, a.originais, a.volume, a.pacote)
    json.dump(res, open(a.saida, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print("F11E_R156_PDFS " + json.dumps({"aprovado": res["aprovado"], "verificados": "%d/%d" % (res["verificados"], res["total"]),
          "originaisDoGestor": res["originaisDoGestorConferidos"], "falhas": [
              {k: v for k, v in x.items() if k in ("aba", "campo") or v is False} for x in res["documentos"] if not x["ok"]][:5]},
        ensure_ascii=False))
    return 0 if res["aprovado"] else 9


if __name__ == "__main__":
    sys.exit(main())
