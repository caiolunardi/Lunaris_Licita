#!/usr/bin/env python3
"""F11E R155 - auditoria local da preservacao: backup PRE-importacao x export POS-importacao.

Restaura os dois dumps em SQLite descartaveis (sem rede) e compara TODAS as tabelas de
aplicacao linha a linha (por rowid/conteudo). Classifica cada diferenca:
  - linhas novas da empresa importada (empresa_id = alvo) ou de tabelas F11 de controle;
  - qualquer linha removida ou alterada fora da empresa alvo => DIVERGENCIA (dados preexistentes);
  - unica alteracao admitida em linha preexistente: empresas.ativo 1 -> 0 da empresa alvo.
Saida: apenas contagens, nomes de tabelas/colunas e hashes; nunca valores.
"""
import argparse, hashlib, json, os, sqlite3, sys, tempfile, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import backup_check as bc  # noqa: E402

CONTROL = {"f11_migracao_jobs", "f11_migracao_passos", "f11_intencoes_documentais", "d1_migrations"}


def rows(con, t):
    cols = [r[1] for r in con.execute('PRAGMA table_info("%s")' % t)]
    out = {}
    for r in con.execute('SELECT * FROM "%s"' % t):
        d = dict(zip(cols, r))
        key = hashlib.sha256(json.dumps([d.get(c) for c in cols if c in ("id", "rowid")] or list(r), default=str).encode()).hexdigest()
        out.setdefault(key, []).append(d)
    return cols, out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pre", required=True)
    ap.add_argument("--pos", required=True)
    ap.add_argument("--empresa", required=True)
    ap.add_argument("--saida", required=True)
    a = ap.parse_args()
    tmp = tempfile.mkdtemp(prefix="f11e-r155-cmp-")
    try:
        pre = bc.restore(a.pre, "sql", os.path.join(tmp, "pre.sqlite"))
        pos = bc.restore(a.pos, "sql", os.path.join(tmp, "pos.sqlite"))
        tabs = lambda c: sorted(r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table'") if bc.is_app_table(r[0]))
        tp, tq = tabs(pre), tabs(pos)
        res = {"formato": "f11e-r155-preservacao-1", "tabelasPre": len(tp), "tabelasPos": len(tq),
               "tabelasSomenteEmUmLado": sorted(set(tp) ^ set(tq)), "tabelas": {}, "divergencias": []}
        for t in sorted(set(tp) & set(tq)):
            cols, A = rows(pre, t)
            _, B = rows(pos, t)
            has_emp = "empresa_id" in cols
            removidas = alteradas = novas_alvo = novas_outras = 0
            alter_admitidas = 0
            for k, la in A.items():
                lb = B.get(k)
                if lb is None:
                    removidas += len(la)
                    continue
                for ra, rb in zip(la, lb):
                    if ra != rb:
                        diffcols = sorted(c for c in cols if ra.get(c) != rb.get(c))
                        if t == "empresas" and ra.get("id") == a.empresa and diffcols in (["ativo"], ["ativo", "atualizado_em"], ["ativo", "atualizado_em", "versao"], ["ativo", "versao"]) and ra.get("ativo") == 1 and rb.get("ativo") == 0:
                            alter_admitidas += 1
                        else:
                            alteradas += 1
                            res["divergencias"].append({"tabela": t, "tipo": "alterada", "colunas": diffcols,
                                                        "empresaAlvo": ra.get("empresa_id", ra.get("id")) == a.empresa})
            for k, lb in B.items():
                if k in A:
                    continue
                for rb in lb:
                    if (has_emp and rb.get("empresa_id") == a.empresa) or t in CONTROL:
                        novas_alvo += 1
                    else:
                        novas_outras += 1
            if removidas:
                res["divergencias"].append({"tabela": t, "tipo": "removidas", "n": removidas})
            if novas_outras:
                res["divergencias"].append({"tabela": t, "tipo": "novas_fora_da_empresa", "n": novas_outras})
            res["tabelas"][t] = {"pre": sum(map(len, A.values())), "pos": sum(map(len, B.values())), "removidas": removidas,
                                 "alteradas": alteradas, "alteracoesAdmitidas": alter_admitidas,
                                 "novasEmpresaOuControle": novas_alvo, "novasFora": novas_outras}
        ic = [r[0] for r in pos.execute("PRAGMA integrity_check")]
        fk = pos.execute("PRAGMA foreign_key_check").fetchall()
        res["posIntegrity"] = ic[:3]
        res["posFkViolacoes"] = len(fk)
        res["empresaAlvoAtivaPos"] = (pos.execute("SELECT ativo FROM empresas WHERE id=?", (a.empresa,)).fetchone() or [None])[0]
        res["aprovado"] = (not res["divergencias"] and not res["tabelasSomenteEmUmLado"] and ic == ["ok"] and not fk
                           and res["empresaAlvoAtivaPos"] == 0)
        open(a.saida, "w", encoding="utf-8").write(json.dumps(res, indent=1))
        print("F11E_R155_PRESERVACAO " + json.dumps({"aprovado": res["aprovado"], "divergencias": len(res["divergencias"]),
              "tabelas": len(res["tabelas"]), "fk": len(fk), "integrity": ic[:1], "empresaAtiva": res["empresaAlvoAtivaPos"]}))
        pos.close(); pre.close()
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
