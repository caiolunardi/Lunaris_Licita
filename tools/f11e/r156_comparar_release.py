#!/usr/bin/env python3
"""F11E R156 - compara dois estados do banco (ANTES x DEPOIS do RELEASE), linha a linha, todas as tabelas
de aplicacao (local, sem rede). Entradas .sql (export wrangler) ou .sqlite, somente leitura.

O RELEASE oficial so pode alterar, para a empresa alvo:
  empresas            ativo 0 -> 1 (somente esta coluna, somente esta empresa);
  f11_migracao_jobs   estado CONFERENCIA -> LIBERADO e atualizado_em (job da empresa);
  lotes_migracao      estado CONFERENCIA -> APROVADO, conferencia -> VALIDADO (lote = job).
Qualquer outra diferenca (linha nova, removida ou alterada em qualquer tabela/empresa; notificacao, operacao,
evento, documento, financeiro) REPROVA. A saida contem somente nomes de tabelas, colunas e contagens.
"""
import argparse, json, os, shutil, sqlite3, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import backup_check as bc  # noqa: E402

ALLOWED = {
    "empresas": ({"ativo"}, lambda b, a, emp, job: b["id"] == emp and b["ativo"] == 0 and a["ativo"] == 1),
    "f11_migracao_jobs": ({"estado", "atualizado_em"}, lambda b, a, emp, job: b["empresa_id"] == emp and
                          b["estado"] == "CONFERENCIA" and a["estado"] == "LIBERADO"),
    "lotes_migracao": ({"estado", "conferencia"}, lambda b, a, emp, job: b["empresa_id"] == emp and b["id"] == job and
                       b["estado"] == "CONFERENCIA" and a["estado"] == "APROVADO" and a["conferencia"] == "VALIDADO"),
}


def open_any(path, tmp, name):
    with open(path, "rb") as f:
        head = f.read(16)
    if head.startswith(b"SQLite format 3"):
        dst = os.path.join(tmp, name + ".sqlite")
        src = sqlite3.connect("file:%s?mode=ro" % path, uri=True)
        con = sqlite3.connect(dst)
        src.backup(con)
        src.close()
        return con
    return bc.restore(path, "sql", os.path.join(tmp, name + ".sqlite"))


def table_rows(con, t):
    info = con.execute('PRAGMA table_info("%s")' % t).fetchall()
    cols = [r[1] for r in info]
    pk = [r[1] for r in sorted(info, key=lambda r: r[5]) if r[5] > 0]
    con.row_factory = sqlite3.Row
    rows = [dict(r) for r in con.execute('SELECT * FROM "%s"' % t)]
    con.row_factory = None
    if pk:
        return cols, {tuple(r[c] for c in pk): r for r in rows}
    out = {}
    for r in rows:
        k = tuple(r[c] for c in cols)
        out[k] = out.get(k, 0) + 1
    return cols, out


def compare(before, after, company):
    job = before.execute("SELECT id FROM f11_migracao_jobs WHERE empresa_id=?", (company,)).fetchone()
    job = job[0] if job else None
    tb = {r[0] for r in before.execute("SELECT name FROM sqlite_master WHERE type='table'") if bc.is_app_table(r[0])}
    ta = {r[0] for r in after.execute("SELECT name FROM sqlite_master WHERE type='table'") if bc.is_app_table(r[0])}
    res = {"tabelas": len(tb | ta), "somenteEmUmLado": sorted(tb ^ ta), "diferencas": {}, "permitidas": {}, "naoPermitidas": {}}
    for t in sorted(tb & ta):
        cb, rb = table_rows(before, t)
        ca, ra = table_rows(after, t)
        if cb != ca:
            res["naoPermitidas"][t] = {"colunasDivergentes": True}
            continue
        if rb == ra:
            continue
        added = [k for k in ra if k not in rb]
        removed = [k for k in rb if k not in ra]
        changed = [k for k in rb if k in ra and rb[k] != ra[k]]
        ok_changes, bad_changes, cols_changed = 0, 0, set()
        for k in changed:
            b, a = rb[k], ra[k]
            if not isinstance(b, dict):
                bad_changes += 1
                continue
            diff = {c for c in cb if b[c] != a[c]}
            cols_changed |= diff
            rule = ALLOWED.get(t)
            if rule and diff <= rule[0] and rule[1](b, a, company, job):
                ok_changes += 1
            else:
                bad_changes += 1
        d = {"adicionadas": len(added), "removidas": len(removed), "alteradas": len(changed),
             "colunasAlteradas": sorted(cols_changed)}
        res["diferencas"][t] = d
        if added or removed or bad_changes:
            res["naoPermitidas"][t] = d
        else:
            res["permitidas"][t] = d
    # O RELEASE precisa ter acontecido exatamente nas tres tabelas (uma linha cada).
    esperado = {t: 1 for t in ALLOWED}
    obtido = {t: res["permitidas"].get(t, {}).get("alteradas", 0) for t in ALLOWED}
    res["releaseAplicado"] = obtido == esperado
    res["releaseAlteracoes"] = obtido
    res["aprovado"] = not res["naoPermitidas"] and not res["somenteEmUmLado"] and res["releaseAplicado"]
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--antes", required=True)
    ap.add_argument("--depois", required=True)
    ap.add_argument("--empresa", required=True)
    ap.add_argument("--saida", required=True)
    a = ap.parse_args()
    tmp = tempfile.mkdtemp(prefix="f11e-r156-cmp-")
    try:
        b = open_any(a.antes, tmp, "antes")
        d = open_any(a.depois, tmp, "depois")
        res = compare(b, d, a.empresa)
        res["depoisIntegrity"] = [x[0] for x in d.execute("PRAGMA integrity_check")][:2]
        res["depoisFkViolacoes"] = len(d.execute("PRAGMA foreign_key_check").fetchall())
        res["aprovado"] = res["aprovado"] and res["depoisIntegrity"] == ["ok"] and res["depoisFkViolacoes"] == 0
        b.close(); d.close()
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    res["formato"] = "f11e-r156-comparacao-release-1"
    json.dump(res, open(a.saida, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print("F11E_R156_COMPARACAO_RELEASE " + json.dumps({"aprovado": res["aprovado"], "release": res["releaseAlteracoes"],
          "naoPermitidas": res["naoPermitidas"], "somenteEmUmLado": res["somenteEmUmLado"]}, ensure_ascii=False)[:1500])
    return 0 if res["aprovado"] else 8


if __name__ == "__main__":
    sys.exit(main())
