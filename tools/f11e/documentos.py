#!/usr/bin/env python3
"""F11E — inventario documental PRIVADO e geracao automatica do mapa.json.

Le as referencias documentais OFICIAIS do D1 local (legado_anexos_pendentes,
gravadas pelo plano F11) e as fontes locais autorizadas montadas somente-leitura.
Nunca acessa rede, Google Drive ou conta alguma: um link NAO e arquivo recuperado.

Saidas (somente no volume/diretorio privado; jamais no Git):
  inventario-documental.json / .csv  — origem, tipo de localizador, aba, campo,
                                       ID original, linha, estado de recuperacao;
  mapa.gerado.json                   — somente PDFs REAIS presentes localmente,
                                       %PDF-, 5 B..8 MiB, SHA-256, associacao unica.
Regras de associacao automatica (sem adivinhacao):
  R1 o nome do arquivo contem o ID do arquivo no Google Drive do localizador;
  R2 o nome do arquivo e exatamente <Aba>__<IDOrigem>__<Campo>.pdf.
Mais de um arquivo distinto candidato para a mesma referencia => AMBIGUO (nao associa).
"""
import argparse, csv, hashlib, json, os, re, sys, urllib.parse, zlib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from auditor import open_db  # noqa: E402  (copia WAL-consistente, somente leitura)

SUPPORTED = {("Boletos", "Arquivo"), ("Boletos", "ComprovantePagamentoURL"),
             ("Licitacoes", "ArquivoPropostaURL")}
LIMIT = 8 * 1024 * 1024
DRIVE_FILE = re.compile(r"^/file/d/([A-Za-z0-9_-]{10,})(?:/|$)")
SAFE = re.compile(r"[^A-Za-z0-9_.-]+")


def classify(loc):
    u = urllib.parse.urlparse(loc.strip())
    host = (u.netloc or "").lower()
    if host in ("drive.google.com", "www.drive.google.com"):
        m = DRIVE_FILE.match(u.path)
        if m:
            return "GOOGLE_DRIVE_ARQUIVO", m.group(1), host
        q = urllib.parse.parse_qs(u.query)
        if u.path in ("/open", "/uc") and q.get("id"):
            return "GOOGLE_DRIVE_ARQUIVO", q["id"][0], host
        if u.path.startswith("/drive/folders/"):
            return "GOOGLE_DRIVE_PASTA", u.path.rsplit("/", 1)[-1], host
        return "GOOGLE_DRIVE_OUTRO", None, host
    if host.endswith("docs.google.com"):
        m = re.search(r"/d/([A-Za-z0-9_-]{10,})", u.path)
        return "GOOGLE_DOCS", m.group(1) if m else None, host
    if u.scheme in ("http", "https"):
        return "URL_EXTERNA", None, host
    return "OUTRO", None, host or None


def canonical(aba, id_origem, campo):
    return SAFE.sub("_", "%s__%s__%s" % (aba, id_origem, campo)) + ".pdf"


def pdf_structure(data):
    """Verificacao estrutural SEM bibliotecas externas e sem extrair conteudo:
    cabecalho %PDF-1.x/2.0, marcador %%EOF no final, `startxref` apontando para uma
    tabela xref ou para um objeto /XRef, ao menos um objeto /Type /Page (inclusive em
    object streams comprimidos) e ausencia de /Encrypt (PDF cifrado nao e aceito como
    documento verificavel). Nao le texto do documento."""
    out = {"cabecalho": False, "eof": False, "xref": False, "paginas": 0, "cifrado": False}
    out["cabecalho"] = re.match(rb"%PDF-(1\.[0-7]|2\.0)", data[:16]) is not None
    tail = data[-2048:]
    out["eof"] = b"%%EOF" in tail
    m = None
    for m in re.finditer(rb"startxref\s+(\d+)", tail):
        pass
    if m:
        off = int(m.group(1))
        if 0 < off < len(data):
            seg = data[off:off + 64]
            out["xref"] = seg.startswith(b"xref") or re.match(rb"\d+\s+\d+\s+obj", seg) is not None
    pages = len(re.findall(rb"/Type\s*/Page(?![a-zA-Z])", data))
    if not pages:
        for sm in re.finditer(rb"stream\r?\n", data):
            end = data.find(b"endstream", sm.end())
            if end < 0:
                break
            try:
                pages += len(re.findall(rb"/Type\s*/Page(?![a-zA-Z])", zlib.decompress(data[sm.end():end])))
            except zlib.error:
                continue
            if pages:
                break
    out["paginas"] = pages
    out["cifrado"] = re.search(rb"/Encrypt\s+\d+\s+\d+\s+R", tail + data[-65536:]) is not None
    out["ok"] = out["cabecalho"] and out["eof"] and out["xref"] and pages > 0 and not out["cifrado"]
    return out


def scan(directory):
    files = []
    if not directory or not os.path.isdir(directory):
        return files
    for name in sorted(os.listdir(directory)):
        p = os.path.join(directory, name)
        if not os.path.isfile(p) or name.startswith(".") or name in ("mapa.json",):
            continue
        size = os.path.getsize(p)
        if size > 4 * LIMIT:
            files.append({"nome": name, "bytes": size, "sha256": None, "pdf": False,
                          "tamanhoValido": False, "estrutura": None})
            continue
        with open(p, "rb") as f:
            data = f.read()
        pdf = data[:5] == b"%PDF-"
        files.append({"nome": name, "bytes": size, "sha256": hashlib.sha256(data).hexdigest(),
                      "pdf": pdf, "tamanhoValido": 5 <= size <= LIMIT,
                      "estrutura": pdf_structure(data) if pdf else None})
    return files


def config_value(con, company, key):
    for (dados,) in con.execute("SELECT dados_json FROM legado_linhas WHERE empresa_id=? AND aba='Configuracoes'",
                                (company,)):
        try:
            d = json.loads(dados)
        except ValueError:
            continue
        row = d
        if isinstance(d, dict) and isinstance(d.get("headers"), list) and isinstance(d.get("values"), list):
            row = dict(zip(d["headers"], d["values"]))  # formato legado_linhas.dados_json do F11
        if isinstance(row, dict) and row.get("Chave") == key:
            return row.get("Valor")
    return None


def run(a):
    con = open_db(a.db)
    refs = con.execute(
        "SELECT a.id,a.aba,a.campo,a.id_origem,a.localizador_original,a.estado,a.documento_versao_id,"
        "(SELECT l.linha_planilha FROM legado_linhas l WHERE l.empresa_id=a.empresa_id AND l.lote_id=a.lote_id "
        " AND l.aba=a.aba AND l.id_origem=a.id_origem) FROM legado_anexos_pendentes a "
        "WHERE a.empresa_id=? ORDER BY a.aba,a.id_origem,a.campo", (a.empresa,)).fetchall()
    files = scan(a.anexos)
    items, mapa, candidatos = [], [], set()
    for rid, aba, campo, id_origem, loc, estado, versao, linha in refs:
        tipo, drive_id, host = classify(loc)
        cand = {}
        for f in files:
            stem = f["nome"]
            if (drive_id and len(drive_id) >= 10 and drive_id in stem):
                cand.setdefault(f["sha256"], (f, "R1_ID_DRIVE_NO_NOME"))
            if stem == canonical(aba, id_origem, campo):
                cand.setdefault(f["sha256"], (f, "R2_NOME_CANONICO"))
        if estado == "VERIFICADO" and versao:
            situacao = "VERIFICADO_NO_BANCO"
        elif len(cand) > 1:
            situacao = "AMBIGUO_MULTIPLOS_ARQUIVOS"
        elif len(cand) == 1:
            f, regra = next(iter(cand.values()))
            if f["pdf"] and f["tamanhoValido"] and (f.get("estrutura") or {}).get("ok"):
                situacao = "ARQUIVO_LOCAL_VALIDADO"
                mapa.append({"aba": aba, "idOrigem": id_origem, "campo": campo, "arquivo": f["nome"],
                             "sha256": f["sha256"], "bytes": f["bytes"], "regra": regra})
            else:
                situacao = ("ARQUIVO_INVALIDO_ESTRUTURA_PDF" if f["pdf"] and f["tamanhoValido"]
                            else "ARQUIVO_INVALIDO_NAO_PDF_OU_TAMANHO")
        else:
            situacao = "NAO_RECUPERADO_SOMENTE_LINK"
        candidatos.update(f["nome"] for f, _ in cand.values())
        chosen = next(iter(cand.values()))[0] if len(cand) == 1 else None
        items.append({
            "referenciaId": rid, "aba": aba, "campo": campo, "idOrigem": id_origem,
            "linhaPlanilha": linha, "origem": "rows.json %s · aba %s · linha %s · campo %s" % (
                (a.rows_sha or "")[:12], aba, linha, campo),
            "tipoLocalizador": tipo, "hostLocalizador": host, "idArquivoDrive": drive_id,
            "localizadorOriginal": loc, "suportadoF11D": (aba, campo) in SUPPORTED,
            "estadoNoD1Local": estado, "estadoRecuperacao": situacao,
            "nomeCanonicoAceito": canonical(aba, id_origem, campo),
            "arquivoLocal": chosen["nome"] if chosen else None,
            "sha256Local": chosen["sha256"] if chosen else None,
            "bytesLocal": chosen["bytes"] if chosen else None,
            "estruturaPdf": chosen.get("estrutura") if chosen else None})
    # Um mesmo arquivo (SHA-256) nao pode comprovar duas referencias: sem adivinhacao.
    uso = {}
    for m in mapa:
        uso[m["sha256"]] = uso.get(m["sha256"], 0) + 1
    dup = {k for k, v in uso.items() if v > 1}
    if dup:
        mapa = [m for m in mapa if m["sha256"] not in dup]
        for it in items:
            if it["sha256Local"] in dup and it["estadoRecuperacao"] == "ARQUIVO_LOCAL_VALIDADO":
                it["estadoRecuperacao"] = "DUPLICIDADE_MESMO_ARQUIVO_EM_REFERENCIAS"
    usados = candidatos
    repetidos = {}
    for it in items:
        if it["idArquivoDrive"]:
            repetidos[it["idArquivoDrive"]] = repetidos.get(it["idArquivoDrive"], 0) + 1
    pastas = {k: bool(config_value(con, a.empresa, k)) for k in ("PlanilhaID", "PastaBoletosID", "PastaDocumentosID")}
    pastas_ids = {k: config_value(con, a.empresa, k) for k in pastas}
    con.close()
    by = lambda k: {v: sum(1 for i in items if i[k] == v) for v in sorted({i[k] for i in items}, key=str)}
    resumo = {
        "referencias": len(items), "porEstadoRecuperacao": by("estadoRecuperacao"),
        "porTipoLocalizador": by("tipoLocalizador"),
        "porAbaCampo": {"%s.%s" % k: sum(1 for i in items if (i["aba"], i["campo"]) == k)
                        for k in sorted({(i["aba"], i["campo"]) for i in items})},
        "suportadasF11D": sum(1 for i in items if i["suportadoF11D"]),
        "idsDriveDistintos": len(repetidos), "idsDriveRepetidos": sum(1 for v in repetidos.values() if v > 1),
        "arquivosNaEntrada": len(files), "pdfsNaEntrada": sum(1 for f in files if f["pdf"]),
        "pdfsEstruturaValida": sum(1 for f in files if (f.get("estrutura") or {}).get("ok")),
        "arquivosSemReferencia": sum(1 for f in files if f["nome"] not in usados),
        "shaDistintosNoMapa": len({m["sha256"] for m in mapa}),
        "bytesMaximoNoMapa": max([m["bytes"] for m in mapa] or [0]), "limiteF11D": LIMIT,
        "mapaGerado": len(mapa), "configuracoesDrivePresentes": pastas,
        "fontesVerificadas": json.loads(a.fontes) if a.fontes else []}
    os.makedirs(a.saida, exist_ok=True)
    inv = {"formato": "f11e-inventario-documental-1", "privado": True,
           "aviso": "Contem localizadores e IDs reais. Nao versionar nem enviar a servicos externos.",
           "resumo": resumo, "configuracoesDrive": pastas_ids, "itens": items, "arquivosEntrada": files}
    with open(os.path.join(a.saida, "inventario-documental.json"), "w", encoding="utf-8") as f:
        json.dump(inv, f, ensure_ascii=False, indent=1)
    cols = ["referenciaId", "aba", "campo", "idOrigem", "linhaPlanilha", "tipoLocalizador", "idArquivoDrive",
            "localizadorOriginal", "suportadoF11D", "estadoNoD1Local", "estadoRecuperacao", "nomeCanonicoAceito",
            "arquivoLocal", "sha256Local"]
    with open(os.path.join(a.saida, "inventario-documental.csv"), "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        w.writerows(items)
    with open(os.path.join(a.saida, "mapa.gerado.json"), "w", encoding="utf-8") as f:
        json.dump(mapa, f, ensure_ascii=False, indent=1)
    print(json.dumps({"resumo": resumo}, ensure_ascii=False))
    return 0


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--db", required=True)
    p.add_argument("--empresa", required=True)
    p.add_argument("--anexos", default="")
    p.add_argument("--saida", required=True)
    p.add_argument("--rows-sha", default="")
    p.add_argument("--fontes", default="")
    return run(p.parse_args())


if __name__ == "__main__":
    sys.exit(main())
