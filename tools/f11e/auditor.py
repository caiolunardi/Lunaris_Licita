#!/usr/bin/env python3
"""F11E - auditor INDEPENDENTE do importador F11 (fonte x destino).

Nao importa nenhum modulo JavaScript do importador: le o snapshot privado
(rows.json/XLSX) e o arquivo SQLite do D1 local (somente leitura) e confere
contagens, identificadores, preservacao dos 350 campos, valores financeiros
em centavos, datas, chaves estrangeiras, isolamento por empresa, esquema,
checkpoints e anexos. A saida contem apenas contagens, codigos, abas, linhas,
nomes de campos e hashes; nunca valores pessoais ou URLs completas.
"""
import argparse, datetime, hashlib, json, math, os, re, sqlite3, sys
from decimal import Decimal, InvalidOperation

VERSION = "f11e-auditor-1"
IDS = {"Boletos": "BoletoID", "Compras": "CompraID", "Configuracoes": "Chave",
       "ContasReceber": "ContaReceberID", "ContasRecorrentes": "RecorrenciaID",
       "CotacoesPrecos": "CotacaoPrecoID", "Empenhos": "EmpenhoID", "Envios": "EnvioID",
       "Fornecedores": "FornecedorID", "Historico": "EventoID", "ItensCompra": "ItemCompraID",
       "ItensEmpenho": "ItemEmpenhoID", "ItensEnvio": "ItemEnvioID",
       "ItensLicitacao": "ItemLicitacaoID", "ItensNotaFiscal": "ItemNotaFiscalID",
       "Licitacoes": "LicitacaoID", "NotasFiscais": "NotaFiscalID",
       "NotificacoesEnvios": "EnvioID", "Operacoes": "OperacaoID", "Orgaos": "OrgaoID",
       "Recebimentos": "RecebimentoID"}
TAB_TABLE = {"Orgaos": "orgaos", "Fornecedores": "fornecedores", "Licitacoes": "licitacoes",
             "ItensLicitacao": "licitacao_itens", "ContasRecorrentes": "recorrencias",
             "Boletos": "titulos_pagar", "Operacoes": "operacoes", "Historico": "eventos_auditoria",
             "Configuracoes": None, "NotificacoesEnvios": "notificacoes_envios",
             "Empenhos": "empenhos", "ItensEmpenho": "empenho_itens", "Compras": "compras",
             "ItensCompra": "compra_itens", "Envios": "envios", "ItensEnvio": "envio_itens",
             "NotasFiscais": "notas_fiscais", "ItensNotaFiscal": "nota_fiscal_itens",
             "ContasReceber": "contas_receber", "Recebimentos": "recebimentos",
             "CotacoesPrecos": "cotacoes_precos"}
ATTACH_FIELDS = {"Arquivo", "ArquivoURL", "ArquivoPedidoURL", "ArquivoNFFornecedorURL",
                 "ArquivoEditalURL", "ArquivoPropostaURL", "ArquivoDespachoURL",
                 "ArquivoEntregaURL", "ArquivoPDFURL", "ArquivoXMLURL",
                 "ComprovantePagamentoURL", "ComprovanteURL"}
F11D_SUPPORTED = {("Boletos", "Arquivo"), ("Boletos", "ComprovantePagamentoURL"),
                  ("Licitacoes", "ArquivoPropostaURL")}
EXPECTED_TABS, EXPECTED_FIELDS = 21, 350
EXCEL_EPOCH = datetime.date(1899, 12, 30)
BATCH = 16


# ---------------------------------------------------------------- utilitarios
def js_num(v):
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, int):
        return str(v)
    if isinstance(v, float):
        if not math.isfinite(v):
            return "null"
        if v.is_integer() and abs(v) < 1e21:
            return str(int(v))
        r = repr(v)
        m = re.match(r"^(-?[0-9.]+)e([+-])0*([0-9]+)$", r)
        return (m.group(1) + "e" + m.group(2) + m.group(3)) if m else r
    raise TypeError("not a number")


def js_stringify(o):
    """Equivalente a JSON.stringify do V8 para os tipos do snapshot."""
    if o is None:
        return "null"
    if isinstance(o, bool) or isinstance(o, (int, float)):
        return js_num(o)
    if isinstance(o, str):
        return json.dumps(o, ensure_ascii=False)
    if isinstance(o, list):
        return "[" + ",".join(js_stringify(x) for x in o) + "]"
    if isinstance(o, dict):
        return "{" + ",".join(json.dumps(k, ensure_ascii=False) + ":" + js_stringify(v)
                              for k, v in o.items()) + "}"
    raise TypeError(type(o).__name__)


def sha(s):
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def sha_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def empty(v):
    return v is None or v == ""


def clean(v):
    if isinstance(v, str):
        return v.strip()
    if v is None:
        return ""
    return js_num(v) if isinstance(v, (int, float, bool)) else str(v)


def money_cents(v, places=2):
    """Valor decimal (numero ou texto BR) -> inteiro escalado; None se vazio."""
    if empty(v):
        return None
    if isinstance(v, bool):
        raise ValueError("bool")
    s = js_num(v) if isinstance(v, (int, float)) else str(v).strip()
    s = re.sub(r"^R\$", "", s, flags=re.I).replace(" ", "")
    if "," in s:
        s = s.replace(".", "").replace(",", ".")
    try:
        d = Decimal(s)
    except InvalidOperation:
        raise ValueError("decimal")
    scaled = d * (10 ** places)
    if scaled != scaled.to_integral_value():
        raise ValueError("precision")
    return int(scaled)


def excel_date(v):
    if empty(v):
        return None
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return (EXCEL_EPOCH + datetime.timedelta(days=math.floor(v + 1e-8))).isoformat()
    s = str(v).strip()
    m = re.match(r"^(\d{2})/(\d{2})/(\d{4})$", s)
    if m:
        return "%s-%s-%s" % (m.group(3), m.group(2), m.group(1))
    if re.match(r"^\d{4}-\d{2}-\d{2}$", s):
        return s
    raise ValueError("date")


def excel_timestamp(v):
    if empty(v):
        return None
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        day = excel_date(v)
        ms = round((v - math.floor(v)) * 86400000)
        secs = (ms // 1000) % 86400
        return "%sT%02d:%02d:%02d-03:00" % (day, secs // 3600, (secs % 3600) // 60, secs % 60)
    return str(v).strip()


def yes(v):
    return v is True or v == 1 or str(v).upper() in ("SIM", "S")


def dest_id(company, tab, sid):
    return "f11_" + sha(js_stringify(["f11-d1-tenant-id-v2", company, tab, sid]))[:60]


def url_kind(u):
    u = u.lower()
    if u.startswith("drive://"):
        return "drive-uri"
    if "drive.google.com" in u or "docs.google.com" in u:
        return "google-drive-https"
    return "https"


# --------------------------------------------------------------- estrutura
class Audit:
    def __init__(self):
        self.checks, self.divergences = [], []

    def check(self, cid, group, title, ok, critical=True, observed=None, expected=None,
              status=None, note=None):
        st = status or ("PASS" if ok else ("FAIL" if critical else "ALERTA"))
        self.checks.append({"id": cid, "grupo": group, "titulo": title, "status": st,
                            "critico": bool(critical), "observado": observed,
                            "esperado": expected, "nota": note})
        return ok

    def div(self, check, tab=None, line=None, field=None, code="divergencia"):
        if len(self.divergences) < 2000:
            self.divergences.append({"check": check, "aba": tab, "linha": line,
                                     "campo": field, "codigo": code})


def load_source(path):
    book = json.load(open(path, encoding="utf-8"))
    recs, per_tab, issues = [], {}, []
    for tab in sorted(book):
        sheet = book[tab]
        headers, rows = sheet["headers"], sheet["rows"]
        idx = headers.index(IDS[tab]) if IDS.get(tab) in headers else -1
        seen, n = set(), 0
        for at, src in enumerate(rows):
            values = src if isinstance(src, list) else (src or {}).get("values")
            line = at + 2 if isinstance(src, list) else (src or {}).get("line", at + 2)
            full = [values[i] if i < len(values) else None for i in range(len(headers))]
            if all(empty(x) for x in full):
                continue
            sid = clean(full[idx]) if idx >= 0 else ""
            if not sid or len(sid) > 256:
                issues.append({"aba": tab, "linha": line, "codigo": "missing_stable_id"})
                continue
            if sid in seen:
                issues.append({"aba": tab, "linha": line, "codigo": "duplicate_stable_id"})
                continue
            seen.add(sid)
            n += 1
            recs.append({"tab": tab, "id": sid, "line": line, "headers": headers,
                         "values": full, "row": dict(zip(headers, full))})
        per_tab[tab] = {"linhas": n, "campos": len(headers), "brutas": len(rows)}
    return book, recs, per_tab, issues


def xlsx_compare(xlsx, book, audit):
    try:
        import openpyxl
    except Exception:
        audit.check("B5", "Fonte", "XLSX original comparado celula a celula com rows.json",
                    False, critical=False, note="openpyxl indisponivel")
        return None
    wb = openpyxl.load_workbook(xlsx, read_only=True, data_only=True)
    stats = {"abas": 0, "celulas": 0, "iguais": 0, "divergentes": 0, "abasAusentes": [],
             "cabecalhosAusentes": 0, "linhasXlsx": 0, "linhasJson": 0}

    def norm(v):
        if isinstance(v, datetime.datetime):
            d = v - datetime.datetime(1899, 12, 30)
            return d.days + d.seconds / 86400 + d.microseconds / 86400e6
        if isinstance(v, datetime.date):
            return float((v - EXCEL_EPOCH).days)
        if isinstance(v, datetime.time):
            return (v.hour * 3600 + v.minute * 60 + v.second) / 86400
        if v == "":
            return None
        return v

    def same(a, b):
        a, b = norm(a), norm(b)
        if a is None or b is None:
            return a is None and b is None
        if isinstance(a, bool) or isinstance(b, bool):
            return a == b
        if isinstance(a, (int, float)) and isinstance(b, (int, float)):
            return abs(a - b) <= 1e-6 * max(1.0, abs(a), abs(b))
        return str(a) == str(b)

    for tab, sheet in book.items():
        if tab not in wb.sheetnames:
            stats["abasAusentes"].append(tab)
            continue
        stats["abas"] += 1
        ws = wb[tab]
        rows = list(ws.iter_rows(values_only=True))
        if not rows:
            continue
        head = [str(h).strip() if h is not None else "" for h in rows[0]]
        cols = []
        for h in sheet["headers"]:
            cols.append(head.index(h) if h in head else None)
            if h not in head:
                stats["cabecalhosAusentes"] += 1
        data = rows[1:]
        while data and all(c is None or c == "" for c in data[-1]):
            data.pop()
        stats["linhasXlsx"] += len(data)
        stats["linhasJson"] += len(sheet["rows"])
        for i, jrow in enumerate(sheet["rows"]):
            xrow = data[i] if i < len(data) else ()
            for j, h in enumerate(sheet["headers"]):
                jv = jrow[j] if j < len(jrow) else None
                c = cols[j]
                xv = xrow[c] if (c is not None and c < len(xrow)) else None
                if c is None:
                    # Cabecalho renomeado na planilha (ex.: Fornecedores coluna A).
                    xv = xrow[j] if j < len(xrow) else None
                stats["celulas"] += 1
                if same(jv, xv):
                    stats["iguais"] += 1
                else:
                    stats["divergentes"] += 1
                    audit.div("B5", tab, i + 2, h, "xlsx_difere_de_rows_json")
    ok = (not stats["abasAusentes"] and stats["divergentes"] == 0
          and stats["linhasXlsx"] == stats["linhasJson"])
    audit.check("B5", "Fonte", "XLSX original comparado celula a celula com rows.json", ok,
                critical=False, observed=stats,
                note="Divergencia aqui exige revisao humana da exportacao; nao bloqueia sozinha "
                     "porque rows.json e o artefato com hash aprovado no manifesto.")
    return stats


def _strip_sql_comments(sql):
    out, i, n, q = [], 0, len(sql), None
    while i < n:
        c = sql[i]
        if q:
            out.append(c)
            if c == q:
                if i + 1 < n and sql[i + 1] == q:
                    out.append(sql[i + 1])
                    i += 1
                else:
                    q = None
        elif c in ("'", '"', "`"):
            q = c
            out.append(c)
        elif c == "-" and sql.startswith("--", i):
            j = sql.find("\n", i)
            i = n if j < 0 else j
            out.append(" ")
            continue
        elif c == "/" and sql.startswith("/*", i):
            j = sql.find("*/", i + 2)
            i = n if j < 0 else j + 2
            out.append(" ")
            continue
        else:
            out.append(c)
        i += 1
    return "".join(out)


def _diff_window(k, x, y):
    i = 0
    while i < min(len(x), len(y)) and x[i] == y[i]:
        i += 1
    return {"objeto": "%s:%s" % k, "posicao": i, "migrations": x[max(0, i - 60):i + 120],
            "local": y[max(0, i - 60):i + 120]}


def schema_compare(con, migrations, audit):
    ref = sqlite3.connect(":memory:")
    for name in sorted(os.listdir(migrations)):
        if re.match(r"^\d{4}_.*\.sql$", name):
            ref.executescript(open(os.path.join(migrations, name), encoding="utf-8").read())
    q = ("SELECT type,name,tbl_name,COALESCE(sql,'') FROM sqlite_master WHERE name NOT LIKE "
         "'sqlite_%' AND name NOT LIKE '_cf_%' AND name<>'d1_migrations'")
    # Comentarios SQL nao alteram semantica; o aplicador local (mesmo divisor usado pelos
    # testes D1 do repositorio) os remove. Strings literais sao preservadas.
    norm = lambda s: re.sub(r"\s+", " ", _strip_sql_comments(s)).strip()
    a = {(t, n): norm(s) for t, n, _, s in ref.execute(q)}
    b = {(t, n): norm(s) for t, n, _, s in con.execute(q)}
    missing = sorted(k for k in a if k not in b)
    extra = sorted(k for k in b if k not in a)
    changed = sorted(k for k in a if k in b and a[k] != b[k])
    kinds = {}
    for t, _ in a:
        kinds[t] = kinds.get(t, 0) + 1
    audit.check("I1", "Esquema", "Esquema local identico ao das migrations M001-M018 "
                "(tabelas, indices, triggers, views)", not missing and not extra and not changed,
                observed={"objetos": len(b), "ausentes": len(missing), "extras": len(extra),
                          "diferentes": len(changed),
                          "objetosDiferentes": ["%s:%s" % k for k in (missing + extra + changed)][:20],
                          "amostraDiferenca": [_diff_window(k, a[k], b[k]) for k in changed[:4]]},
                expected={"objetos": len(a), "porTipo": kinds})
    for k in missing + extra + changed:
        audit.div("I1", None, None, k[1], "schema_" + k[0])
    return {"objetosEsperados": len(a), "porTipo": kinds}


def digest(con):
    out, h = {}, hashlib.sha256()
    tables = [r[0] for r in con.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' "
        "AND name NOT LIKE '_cf_%' ORDER BY name")]
    for t in tables:
        th = hashlib.sha256()
        n = 0
        for row in con.execute('SELECT * FROM "%s" ORDER BY rowid' % t):
            th.update(json.dumps(row, ensure_ascii=False, default=str).encode())
            n += 1
        out[t] = n
        h.update((t + ":" + th.hexdigest()).encode())
    return {"digest": h.hexdigest(), "tabelas": len(tables), "linhas": sum(out.values()),
            "porTabela": out}


_SNAPSHOTS = []


def open_db(path):
    """Abre uma COPIA do banco (incluindo -wal/-shm, se existirem).

    O D1 local (workerd) usa journal WAL; abrir o arquivo principal com
    immutable=1 ignoraria transacoes ainda nao transferidas do WAL. A copia
    garante leitura consistente sem jamais escrever no banco original.
    """
    import atexit
    import shutil
    import tempfile
    tmp = tempfile.mkdtemp(prefix="f11e-auditor-")
    if not _SNAPSHOTS:
        atexit.register(lambda: [shutil.rmtree(d, ignore_errors=True) for d in _SNAPSHOTS])
    _SNAPSHOTS.append(tmp)
    dst = os.path.join(tmp, "auditado.sqlite")
    shutil.copyfile(path, dst)
    for suffix in ("-wal", "-shm"):
        if os.path.exists(path + suffix):
            shutil.copyfile(path + suffix, dst + suffix)
    con = sqlite3.connect(dst)
    con.execute("PRAGMA query_only=ON")
    return con


# ------------------------------------------------------------------- auditoria
def run(args):
    audit = Audit()
    book, recs, per_tab, src_issues = load_source(args.fonte)
    company = args.empresa
    by_tab = {}
    for r in recs:
        by_tab.setdefault(r["tab"], []).append(r)
    fields = sum(len(s["headers"]) for s in book.values())
    rows_sha = sha_file(args.fonte)

    # ---------- A/B: fonte e proveniencia
    manifest = json.load(open(args.manifest, encoding="utf-8")) if args.manifest else {}
    audit.check("B1", "Fonte", "21 abas e 350 campos do contrato legado",
                len(book) == EXPECTED_TABS and fields == EXPECTED_FIELDS,
                observed={"abas": len(book), "campos": fields},
                expected={"abas": EXPECTED_TABS, "campos": EXPECTED_FIELDS})
    audit.check("B2", "Fonte", "SHA-256 do rows.json igual ao manifesto privado",
                manifest.get("rows_json_sha256") == rows_sha,
                observed=rows_sha, expected=manifest.get("rows_json_sha256"))
    if args.xlsx and os.path.exists(args.xlsx):
        xsha = sha_file(args.xlsx)
        audit.check("B3", "Fonte", "SHA-256 do XLSX original igual ao manifesto privado",
                    manifest.get("source_xlsx_sha256") == xsha, observed=xsha,
                    expected=manifest.get("source_xlsx_sha256"))
    counts = manifest.get("counts") or {}
    audit.check("B4", "Fonte", "Contagem por aba igual ao manifesto e registros com ID estavel",
                all(counts.get(t, 0) == per_tab[t]["linhas"] for t in per_tab)
                and not src_issues and manifest.get("records_with_primary_key") == len(recs),
                observed={"registros": len(recs), "problemas": len(src_issues)},
                expected={"registros": manifest.get("records_with_primary_key")})
    for i in src_issues:
        audit.div("B4", i["aba"], i["linha"], IDS.get(i["aba"]), i["codigo"])
    xstats = xlsx_compare(args.xlsx, book, audit) if args.xlsx and os.path.exists(args.xlsx) else None

    con = open_db(args.db)
    con.row_factory = sqlite3.Row
    one = lambda q, *p: con.execute(q, p).fetchone()
    cols = lambda t: [r[1] for r in con.execute('PRAGMA table_info("%s")' % t)]

    # ---------- K: job / checkpoints
    jobs = con.execute("SELECT * FROM f11_migracao_jobs WHERE empresa_id=?", (company,)).fetchall()
    job = jobs[0] if len(jobs) == 1 else None
    lot = job["id"] if job else None
    if job:
        exp_lot = "l" + sha("f11|" + company + "|" + job["fingerprint"])[:62]
        audit.check("K1", "Checkpoints", "Um unico job F11 da empresa, lote deterministico e "
                    "fingerprint aprovado", job["id"] == exp_lot and
                    (not args.fingerprint or job["fingerprint"] == args.fingerprint),
                    observed={"jobs": len(jobs), "estado": job["estado"]},
                    expected={"fingerprint": args.fingerprint})
        total = job["total_statements"]
        audit.check("K2", "Checkpoints", "Cursor final = total de statements e estado CONFERENCIA",
                    job["cursor"] == total and job["estado"] in ("CONFERENCIA", "LIBERADO"),
                    observed={"cursor": job["cursor"], "estado": job["estado"]},
                    expected={"cursor": total, "estado": "CONFERENCIA"})
        steps = con.execute("SELECT id,numero,inicio,fim FROM f11_migracao_passos WHERE "
                            "empresa_id=? AND job_id=? ORDER BY inicio", (company, lot)).fetchall()
        contiguous = all(s["inicio"] == k * BATCH and s["fim"] == min(total, k * BATCH + BATCH)
                         and s["numero"] == k for k, s in enumerate(steps))
        audit.check("K3", "Checkpoints", "Passos NEXT contiguos, sem lacunas nem duplicidade",
                    contiguous and len(steps) == math.ceil(total / BATCH),
                    observed={"passos": len(steps)},
                    expected={"passos": math.ceil(total / BATCH), "tamanhoLote": BATCH})
        audit.check("K4", "Checkpoints", "total_registros do job = registros da fonte",
                    job["total_registros"] == len(recs),
                    observed=job["total_registros"], expected=len(recs))
    else:
        audit.check("K1", "Checkpoints", "Um unico job F11 da empresa", False,
                    observed={"jobs": len(jobs)}, expected={"jobs": 1})

    # ---------- C: legado_linhas / referencias (preservacao integral)
    ll = {}
    dup = 0
    for r in con.execute("SELECT * FROM legado_linhas WHERE empresa_id=?", (company,)):
        k = (r["aba"], r["id_origem"])
        dup += k in ll
        ll[k] = r
    missing = extra = bad_json = bad_hash = bad_dest = bad_line = 0
    keys = set()
    for r in recs:
        k = (r["tab"], r["id"])
        keys.add(k)
        row = ll.get(k)
        if row is None:
            missing += 1
            audit.div("C1", r["tab"], r["line"], IDS[r["tab"]], "registro_ausente_no_destino")
            continue
        data = json.loads(row["dados_json"])
        if data.get("headers") != r["headers"] or js_stringify(data.get("values")) != \
                js_stringify(r["values"]):
            bad_json += 1
            audit.div("C2", r["tab"], r["line"], None, "campos_originais_divergentes")
        if row["sha256"] != sha(js_stringify([r["tab"], r["headers"], r["values"]])):
            bad_hash += 1
            audit.div("C3", r["tab"], r["line"], None, "hash_linha_divergente")
        if row["linha_planilha"] != r["line"]:
            bad_line += 1
            audit.div("C2", r["tab"], r["line"], None, "linha_planilha_divergente")
        exp = None if r["tab"] == "Configuracoes" else dest_id(company, r["tab"], r["id"])
        if row["id_destino"] != exp:
            bad_dest += 1
            audit.div("C4", r["tab"], r["line"], None, "id_destino_nao_deterministico")
    extra = len([k for k in ll if k not in keys])
    audit.check("C1", "Registros", "Todos os registros da fonte no destino, sem perdas, "
                "extras ou duplicados", missing == 0 and extra == 0 and dup == 0,
                observed={"destino": len(ll), "ausentes": missing, "extras": extra,
                          "duplicados": dup}, expected={"fonte": len(recs)})
    audit.check("C2", "Registros", "350 campos preservados byte a byte (cabecalhos, valores, "
                "nulos e vazios) e linha original", bad_json == 0 and bad_line == 0,
                observed={"divergentes": bad_json, "linhaDivergente": bad_line})
    audit.check("C3", "Registros", "Hash SHA-256 de cada linha recalculado de forma independente",
                bad_hash == 0, observed={"divergentes": bad_hash})
    audit.check("C4", "Identificadores", "IDs deterministicos por empresa (f11-d1-tenant-id-v2) "
                "recalculados", bad_dest == 0, observed={"divergentes": bad_dest})
    refs = con.execute("SELECT tipo_origem,id_origem_estavel,id_destino,estado FROM "
                       "migracao_referencias WHERE empresa_id=? AND lote_id=?",
                       (company, lot)).fetchall()
    rk = {(r[0], r[1]): r for r in refs}
    ref_bad = sum(1 for r in recs if (r["tab"], r["id"]) not in rk) + max(0, len(refs) - len(recs))
    audit.check("C5", "Identificadores", "Uma referencia origem->destino por registro",
                ref_bad == 0 and len(rk) == len(refs),
                observed={"referencias": len(refs), "divergentes": ref_bad},
                expected={"referencias": len(recs)})

    # ---------- D: tabelas de dominio por aba
    per_tab_report = {}
    dom_fail = 0
    for tab in sorted(book):
        table = TAB_TABLE[tab]
        n_src = per_tab[tab]["linhas"]
        rep = {"fonte": n_src, "legado_linhas": sum(1 for k in ll if k[0] == tab),
               "tabela": table, "destino": None, "situacao": "ARQUIVADO" if table is None else None}
        if table:
            total_company = one('SELECT COUNT(*) FROM "%s" WHERE empresa_id=?' % table, company)[0]
            found = 0
            for r in by_tab.get(tab, []):
                if one('SELECT 1 FROM "%s" WHERE id=? AND empresa_id=?' % table,
                       dest_id(company, tab, r["id"]), company):
                    found += 1
                else:
                    audit.div("D1", tab, r["line"], None, "linha_de_dominio_ausente")
            rep["destino"] = total_company
            rep["encontrados"] = found
            ok = found == n_src and total_company == n_src
            rep["situacao"] = "CONFERE" if ok else "DIVERGE"
            dom_fail += not ok
        else:
            ok = rep["legado_linhas"] == n_src
            rep["situacao"] = "ARQUIVADO_CONFERE" if ok else "DIVERGE"
            dom_fail += not ok
        per_tab_report[tab] = rep
    audit.check("D1", "Registros", "Contagem por aba = linhas na tabela de destino da empresa",
                dom_fail == 0, observed={"abasDivergentes": dom_fail})

    # ---------- E/F/G: financeiro, datas e quantidades
    fin = {"titulos": 0, "nominalFonteCent": 0, "nominalDestinoCent": 0,
           "baixasReconhecidasFonte": 0, "baixasFonteCent": 0, "baixasDestino": 0,
           "baixasDestinoCent": 0, "pagosSemDadosCompletos": 0, "cancelados": 0,
           "divergenciasValor": 0, "divergenciasData": 0, "recorrenciasCent": 0,
           "itensLicitacaoValoresConferidos": 0, "notificacoesTotalCentavos": 0}
    tp = "titulos_pagar"
    for r in by_tab.get("Boletos", []):
        row = r["row"]
        did = dest_id(company, "Boletos", r["id"])
        db = one("SELECT * FROM titulos_pagar WHERE id=? AND empresa_id=?", did, company)
        fin["titulos"] += 1
        try:
            nominal = money_cents(row.get("Valor"))
            paid_cent = money_cents(row.get("ValorPago"))
            venc = excel_date(row.get("Vencimento"))
            pago_em = excel_date(row.get("Pago em"))
        except ValueError as e:
            audit.div("E1", "Boletos", r["line"], None, "valor_ou_data_ilegivel_" + str(e))
            fin["divergenciasValor"] += 1
            continue
        fin["nominalFonteCent"] += nominal or 0
        if yes(row.get("Cancelado")):
            fin["cancelados"] += 1
        if db is None:
            continue
        fin["nominalDestinoCent"] += db["valor_nominal_cent"] or 0
        if db["valor_nominal_cent"] != nominal:
            fin["divergenciasValor"] += 1
            audit.div("E1", "Boletos", r["line"], "Valor", "valor_nominal_divergente")
        if db["vencimento"] != venc:
            fin["divergenciasData"] += 1
            audit.div("F1", "Boletos", r["line"], "Vencimento", "data_divergente")
        if db["data_pagamento_legado"] != pago_em:
            fin["divergenciasData"] += 1
            audit.div("F1", "Boletos", r["line"], "Pago em", "data_divergente")
        if db["valor_pago_legado_cent"] != paid_cent:
            fin["divergenciasValor"] += 1
            audit.div("E1", "Boletos", r["line"], "ValorPago", "valor_pago_divergente")
        paid = yes(row.get("Pago"))
        if paid and paid_cent and paid_cent > 0 and pago_em:
            fin["baixasReconhecidasFonte"] += 1
            fin["baixasFonteCent"] += paid_cent
            bid = "baixa_" + sha(js_stringify([company, r["id"], "QUITACAO"]))[:56]
            b = one("SELECT * FROM titulo_baixas WHERE id=? AND empresa_id=?", bid, company)
            if (b is None or b["valor_pago_cent"] != paid_cent or b["titulo_id"] != did
                    or b["data_pagamento"] != pago_em):
                fin["divergenciasValor"] += 1
                audit.div("E2", "Boletos", r["line"], "ValorPago", "baixa_divergente_ou_ausente")
        elif paid:
            fin["pagosSemDadosCompletos"] += 1
            audit.div("E3", "Boletos", r["line"], "Pago", "pago_sem_valor_ou_data")
    b = one("SELECT COUNT(*),COALESCE(SUM(valor_pago_cent),0) FROM titulo_baixas WHERE "
            "empresa_id=? AND tipo='QUITACAO' AND origem_dado='LEGADO'", company)
    fin["baixasDestino"], fin["baixasDestinoCent"] = b[0], b[1]
    for r in by_tab.get("ContasRecorrentes", []):
        db = one("SELECT * FROM recorrencias WHERE id=? AND empresa_id=?",
                 dest_id(company, "ContasRecorrentes", r["id"]), company)
        try:
            v = money_cents(r["row"].get("Valor"))
            first = excel_date(r["row"].get("PrimeiroVencimento"))
        except ValueError:
            fin["divergenciasValor"] += 1
            continue
        fin["recorrenciasCent"] += v or 0
        if db is None or db["valor_atual_cent"] != v:
            fin["divergenciasValor"] += 1
            audit.div("E1", "ContasRecorrentes", r["line"], "Valor", "valor_divergente")
        if db is None or db["primeiro_vencimento"] != first:
            fin["divergenciasData"] += 1
            audit.div("F1", "ContasRecorrentes", r["line"], "PrimeiroVencimento", "data_divergente")
    for r in by_tab.get("ItensLicitacao", []):
        db = one("SELECT * FROM licitacao_itens WHERE id=? AND empresa_id=?",
                 dest_id(company, "ItensLicitacao", r["id"]), company)
        row = r["row"]
        pairs = [("ValorPropostaUnitario", "valor_proposta_unit_cent", 2),
                 ("ValorFinalUnitario", "valor_final_unit_cent", 2),
                 ("QuantidadePrevista", "quantidade_prevista_mil", 3),
                 ("QuantidadeGanha", "quantidade_ganha_mil", 3)]
        for src, col, places in pairs:
            try:
                v = money_cents(row.get(src), places)
            except ValueError:
                v = "ilegivel"
            if db is None or db[col] != v:
                fin["divergenciasValor"] += 1
                audit.div("G1", "ItensLicitacao", r["line"], src, "valor_ou_quantidade_divergente")
            else:
                fin["itensLicitacaoValoresConferidos"] += 1
    for r in by_tab.get("NotificacoesEnvios", []):
        db = one("SELECT total_centavos FROM notificacoes_envios WHERE id=? AND empresa_id=?",
                 dest_id(company, "NotificacoesEnvios", r["id"]), company)
        v = r["row"].get("TotalCentavos")
        fin["notificacoesTotalCentavos"] += v if isinstance(v, int) else 0
        if db is None or db[0] != v:
            fin["divergenciasValor"] += 1
            audit.div("E1", "NotificacoesEnvios", r["line"], "TotalCentavos", "valor_divergente")
    audit.check("E1", "Financeiro", "Valor nominal de cada boleto em centavos e soma total",
                fin["nominalFonteCent"] == fin["nominalDestinoCent"] and
                not [d for d in audit.divergences if d["check"] in ("E1",)],
                observed={"destinoCent": fin["nominalDestinoCent"]},
                expected={"fonteCent": fin["nominalFonteCent"], "titulos": fin["titulos"]})
    audit.check("E2", "Financeiro", "Baixas reconhecidas (pago + valor + data) e somatorio",
                fin["baixasReconhecidasFonte"] == fin["baixasDestino"] and
                fin["baixasFonteCent"] == fin["baixasDestinoCent"] and
                not [d for d in audit.divergences if d["check"] == "E2"],
                observed={"baixas": fin["baixasDestino"], "cent": fin["baixasDestinoCent"]},
                expected={"baixas": fin["baixasReconhecidasFonte"], "cent": fin["baixasFonteCent"]})
    audit.check("E3", "Financeiro", "Nenhum boleto marcado como pago sem valor e data",
                fin["pagosSemDadosCompletos"] == 0, observed=fin["pagosSemDadosCompletos"],
                expected=0)
    audit.check("F1", "Datas", "Vencimentos, pagamentos e primeiros vencimentos (serial Excel)",
                fin["divergenciasData"] == 0, observed={"divergencias": fin["divergenciasData"]})
    audit.check("G1", "Quantidades", "Valores unitarios e quantidades dos itens de licitacao",
                not [d for d in audit.divergences if d["check"] == "G1"],
                observed={"conferidos": fin["itensLicitacaoValoresConferidos"]})
    ts_bad = ts_ok = 0
    for tab in ("Orgaos", "Fornecedores", "Licitacoes", "ItensLicitacao", "ContasRecorrentes",
                "Boletos"):
        table = TAB_TABLE[tab]
        if "criado_em" not in cols(table):
            continue
        for r in by_tab.get(tab, []):
            db = one('SELECT criado_em,atualizado_em FROM "%s" WHERE id=?' % table,
                     dest_id(company, tab, r["id"]))
            for src, col in (("CriadoEm", "criado_em"), ("AtualizadoEm", "atualizado_em")):
                if src not in r["row"]:
                    continue
                try:
                    exp = excel_timestamp(r["row"][src])
                except ValueError:
                    exp = "ilegivel"
                if db is None or db[col] != exp:
                    ts_bad += 1
                    audit.div("F2", tab, r["line"], src, "timestamp_divergente")
                else:
                    ts_ok += 1
    audit.check("F2", "Datas", "Carimbos CriadoEm/AtualizadoEm convertidos com hora civil -03:00",
                ts_bad == 0, observed={"conferidos": ts_ok, "divergentes": ts_bad})
    req = {"titulos_pagar": ["tipo", "valor_nominal_cent"], "licitacoes": ["orgao_id", "numero"],
           "licitacao_itens": ["licitacao_id", "numero_item"], "orgaos": ["nome"],
           "fornecedores": ["nome"], "recorrencias": ["dia_vencimento", "primeiro_vencimento"],
           "notificacoes_envios": ["preferencia_id", "data_referencia", "horario"]}
    nulls = 0
    for t, cs in req.items():
        for c in cs:
            nulls += one('SELECT COUNT(*) FROM "%s" WHERE empresa_id=? AND "%s" IS NULL' % (t, c),
                         company)[0]
    audit.check("H1", "Obrigatorios", "Campos obrigatorios preenchidos nas tabelas de dominio",
                nulls == 0, observed={"nulos": nulls})

    # ---------- I/J: esquema, integridade, isolamento
    schema = schema_compare(con, args.migrations, audit)
    integ = one("PRAGMA integrity_check")[0]
    fk = con.execute("PRAGMA foreign_key_check").fetchall()
    audit.check("I2", "Integridade", "PRAGMA integrity_check", integ == "ok", observed=integ,
                expected="ok")
    audit.check("I3", "Integridade", "PRAGMA foreign_key_check sem violacoes (FKs compostas "
                "por empresa)", len(fk) == 0, observed=len(fk), expected=0)
    leak = 0
    tables = [r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table' AND "
                                        "name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'")]
    with_company = [t for t in tables if "empresa_id" in cols(t)]
    for t in with_company:
        leak += one('SELECT COUNT(*) FROM "%s" WHERE empresa_id IS NOT NULL AND empresa_id<>?'
                    % t, company)[0]
    companies = one("SELECT COUNT(*) FROM empresas")[0]
    audit.check("J1", "Isolamento", "Todas as linhas pertencem a empresa operadora local",
                leak == 0 and companies == 1,
                observed={"linhasDeOutrasEmpresas": leak, "empresas": companies,
                          "tabelasComEmpresa": len(with_company)})

    # ---------- M: anexos
    verified_local = {}
    if args.anexos_verificados and os.path.exists(args.anexos_verificados):
        for a in json.load(open(args.anexos_verificados, encoding="utf-8")):
            verified_local[(a["aba"], a["idOrigem"], a["campo"])] = a
    src_refs = []
    for r in recs:
        for f, v in r["row"].items():
            if f in ATTACH_FIELDS and not empty(v):
                src_refs.append((r, f, str(v).strip()))
    pend = {(a["aba"], a["id_origem"], a["campo"]): a for a in con.execute(
        "SELECT * FROM legado_anexos_pendentes WHERE empresa_id=? AND lote_id=?", (company, lot))}
    atts, recovered, db_verified, mism = [], 0, 0, 0
    for r, f, url in src_refs:
        k = (r["tab"], r["id"], f)
        row = pend.get(k)
        st = "PENDENTE_SEM_ARQUIVO"
        if row is None or row["localizador_original"] != url:
            mism += 1
            st = "REFERENCIA_AUSENTE_NO_DESTINO"
        elif row["estado"] == "VERIFICADO":
            st = "VERIFICADO_NO_BANCO"
            db_verified += 1
        loc = verified_local.get(k)
        local = None
        if loc and os.path.exists(loc["caminho"]):
            fsha = sha_file(loc["caminho"])
            with open(loc["caminho"], "rb") as fh:
                magic = fh.read(5)
            local = {"sha256": fsha, "bytes": os.path.getsize(loc["caminho"]),
                     "pdf": magic == b"%PDF-", "confere": fsha == loc["sha256"]}
            if local["confere"] and local["pdf"] and st == "PENDENTE_SEM_ARQUIVO":
                st = "ARQUIVO_LOCAL_VERIFICADO"
                recovered += 1
        atts.append({"aba": r["tab"], "linha": r["line"], "campo": f, "situacao": st,
                     "tipoLocalizador": url_kind(url), "localizadorSha256_12": sha(url)[:12],
                     "suportadoF11D": (r["tab"], f) in F11D_SUPPORTED, "arquivoLocal": local})
    unsupported = sum(1 for a in atts if not a["suportadoF11D"])
    audit.check("M1", "Anexos", "Cada referencia documental da fonte registrada no destino",
                mism == 0 and len(pend) == len(src_refs),
                observed={"destino": len(pend), "divergentes": mism},
                expected={"fonte": len(src_refs)})
    pending = len(atts) - recovered - db_verified
    audit.check("M2", "Anexos", "PDFs reais recuperados e validados por SHA-256", pending == 0,
                status="PASS" if pending == 0 else "PENDENTE",
                observed={"verificadosNoBanco": db_verified, "arquivosLocaisVerificados": recovered,
                          "pendentes": pending},
                expected={"total": len(atts)},
                note="URL historica nao equivale a arquivo recuperado.")
    audit.check("M3", "Anexos", "Todos os campos documentais suportados pelo canal F11D",
                unsupported == 0, observed={"naoSuportados": unsupported},
                status="PASS" if unsupported == 0 else "PENDENTE")
    ativo = one("SELECT ativo FROM empresas WHERE id=?", company)
    locked = ativo is not None and ativo[0] == 0
    audit.check("N1", "Trava", "Empresa permanece INATIVA enquanto houver pendencia documental",
                locked or pending == 0, observed={"ativo": ativo[0] if ativo else None,
                                                  "pendencias": pending})

    crit = [c for c in audit.checks if c["status"] == "FAIL" and c["critico"]]
    alerts = [c for c in audit.checks if c["status"] in ("ALERTA",)]
    pend_c = [c for c in audit.checks if c["status"] == "PENDENTE"]
    data_ok = not crit
    return {
        "versao": VERSION, "geradoEm": datetime.datetime.utcnow().isoformat() + "Z",
        "empresa": company, "lote": lot,
        "fonte": {"rowsJsonSha256": rows_sha, "abas": len(book), "campos": fields,
                  "registros": len(recs), "porAba": per_tab, "xlsx": xstats},
        "porAba": per_tab_report, "financeiro": fin, "esquema": schema,
        "anexos": atts, "checks": audit.checks, "divergencias": audit.divergences,
        "conteudo": digest(con),
        "resumo": {"falhasCriticas": len(crit), "alertas": len(alerts), "pendencias": len(pend_c),
                   "dados": "APROVADO" if data_ok else "BLOQUEADO",
                   "documentos": "APROVADO" if pending == 0 and unsupported == 0 else
                   "BLOQUEADA_POR_FONTE",
                   "anexosPendentes": pending, "anexosTotal": len(atts)}}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--db", required=True)
    ap.add_argument("--digest-only", action="store_true")
    ap.add_argument("--fonte")
    ap.add_argument("--manifest")
    ap.add_argument("--xlsx")
    ap.add_argument("--empresa")
    ap.add_argument("--fingerprint")
    ap.add_argument("--migrations", default="migrations")
    ap.add_argument("--anexos-verificados")
    ap.add_argument("--saida")
    a = ap.parse_args()
    if a.digest_only:
        out = digest(open_db(a.db))
    else:
        if not (a.fonte and a.empresa):
            ap.error("--fonte e --empresa sao obrigatorios")
        out = run(a)
    text = json.dumps(out, ensure_ascii=False, indent=1)
    if a.saida:
        open(a.saida, "w", encoding="utf-8").write(text)
        r = out.get("resumo") or {"digest": out.get("digest")}
        print("F11E_AUDITOR " + json.dumps(r, ensure_ascii=False))
    else:
        print(text)


if __name__ == "__main__":
    main()
