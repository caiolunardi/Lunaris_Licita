#!/usr/bin/env python3
"""F11E — prova de backup D1 PROD integro e RESTAURAVEL (somente local).

SHA-256 isolado prova apenas que o arquivo nao mudou desde que alguem calculou
o hash; nao prova que e um backup do D1 certo, completo ou restauravel. Este
verificador independente exige, em conjunto:

  BK1 arquivo presente, nao vazio, SHA-256 igual ao declarado e ao dos metadados;
  BK2 formato aceito (dump SQL do `wrangler d1 export` ou arquivo SQLite) sem
      comandos perigosos (ATTACH, VACUUM INTO, load_extension, PRAGMA writable_schema);
  BK3 restauracao COMPLETA num SQLite descartavel local (diretorio temporario);
  BK4 PRAGMA integrity_check = ok e PRAGMA foreign_key_check vazio;
  BK5 historico d1_migrations = prefixo exato das migrations do repositorio, num
      estado admitido (padrao: M001-M015, o estado PROD pre-F11 observado na R148);
  BK6 esquema restaurado identico ao gerado pelas migrations registradas;
  BK7 identidade: metadados do export com nome e UUID do D1 PROD do wrangler.jsonc,
      data do export dentro da janela e comando de export coerente;
  BK8 conteudo: contagens por tabela iguais as contagens lidas (somente leitura)
      no momento do export e registradas nos metadados;
  BK9 empresa de destino presente, ATIVA e vazia nas tabelas exigidas pelo BEGIN.

Nunca contata a Cloudflare, nunca escreve no arquivo de backup e apaga somente o
diretorio temporario que ele mesmo criou.
"""
import argparse, datetime, hashlib, json, os, re, shutil, sqlite3, sys, tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from auditor import _strip_sql_comments  # noqa: E402

SQLITE_MAGIC = b"SQLite format 3\x00"
DANGEROUS = re.compile(r"\b(ATTACH\s+DATABASE|ATTACH\s+'|VACUUM\s+INTO|load_extension|"
                       r"PRAGMA\s+writable_schema)\b", re.I)
SCHEMA_Q = ("SELECT type,name,COALESCE(sql,'') FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' "
            "AND name NOT LIKE '_cf_%' AND name<>'d1_migrations'")
IDENT = re.compile(r"^[a-z0-9_]+$")


def sha_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def norm(s):
    return re.sub(r"\s+", " ", _strip_sql_comments(s)).strip()


class Report:
    def __init__(self):
        self.checks = []

    def check(self, cid, title, ok, **detail):
        self.checks.append({"id": cid, "titulo": title, "status": "PASS" if ok else "FAIL",
                            "detalhe": detail})
        return ok


def restore(path, kind, dst):
    con = sqlite3.connect(dst)
    con.execute("PRAGMA foreign_keys=OFF")
    if kind == "sql":
        with open(path, "r", encoding="utf-8") as f:
            sql = f.read()
        con.executescript(sql)
    else:
        src = sqlite3.connect("file:%s?mode=ro" % path, uri=True)
        src.backup(con)
        src.close()
    con.commit()
    return con


def run(a):
    rep = Report()
    out = {"formato": "f11e-verificacao-backup-1", "aprovado": False, "checks": rep.checks,
           "arquivoSha256": None, "d1Id": a.d1_id, "d1Nome": a.d1_nome, "empresa": a.empresa,
           "estadoMigrations": None, "restauradoEm": "SQLite descartavel local (removido ao final)"}
    meta = {}
    try:
        with open(a.metadados, "r", encoding="utf-8") as f:
            meta = json.load(f)
    except Exception as e:  # noqa: BLE001
        rep.check("BK7", "Metadados do export legiveis", False, erro=type(e).__name__)
        return out
    present = os.path.isfile(a.backup) and os.path.getsize(a.backup) > 0
    digest = sha_file(a.backup) if present else None
    if not rep.check("BK1", "Arquivo presente, nao vazio e SHA-256 conferido (declarado e metadados)",
                     present and digest == a.sha256 and digest == meta.get("arquivoSha256"),
                     bytes=os.path.getsize(a.backup) if present else 0,
                     shaDeclaradoConfere=digest == a.sha256,
                     shaMetadadosConfere=digest == meta.get("arquivoSha256")):
        return out
    out["arquivoSha256"] = digest
    with open(a.backup, "rb") as f:
        head = f.read(1 << 16)
    kind = "sqlite" if head.startswith(SQLITE_MAGIC) else "sql"
    ok_fmt = True
    if kind == "sql":
        try:
            with open(a.backup, "r", encoding="utf-8") as f:
                text = f.read()
            ok_fmt = bool(re.search(r"\bCREATE\s+TABLE\b", text, re.I)) and not DANGEROUS.search(text)
        except UnicodeDecodeError:
            ok_fmt = False
    if not rep.check("BK2", "Formato de backup aceito e sem comandos perigosos", ok_fmt, tipo=kind):
        return out
    tmp = tempfile.mkdtemp(prefix="f11e-backup-restaurado-")
    try:
        try:
            con = restore(a.backup, kind, os.path.join(tmp, "restaurado.sqlite"))
            restored = True
            err = None
        except Exception as e:  # noqa: BLE001
            restored, err = False, (type(e).__name__ + ": " + str(e))[:160]
        if not rep.check("BK3", "Restauracao completa em SQLite descartavel local", restored, erro=err):
            return out
        ic = [r[0] for r in con.execute("PRAGMA integrity_check").fetchall()]
        fk = con.execute("PRAGMA foreign_key_check").fetchall()
        rep.check("BK4", "PRAGMA integrity_check = ok e foreign_key_check vazio",
                  ic == ["ok"] and not fk, integrity=ic[:3], violacoesFk=len(fk))
        repo = sorted(n for n in os.listdir(a.migrations) if re.match(r"^\d{4}_.*\.sql$", n))
        try:
            applied = [r[0] for r in con.execute("SELECT name FROM d1_migrations ORDER BY id")]
        except sqlite3.Error:
            applied = None
        allowed = [int(x) for x in a.estados_migrations.split(",")]
        prefix_ok = applied is not None and applied == repo[:len(applied)]
        out["estadoMigrations"] = ("M001-M%03d" % len(applied)) if applied else None
        rep.check("BK5", "Historico d1_migrations = prefixo exato do repositorio, em estado admitido",
                  prefix_ok and len(applied) in allowed, aplicadas=len(applied or []),
                  admitidos=["M001-M%03d" % k for k in allowed], prefixoExato=prefix_ok)
        ref = sqlite3.connect(":memory:")
        for name in (applied or []):
            with open(os.path.join(a.migrations, name), "r", encoding="utf-8") as f:
                ref.executescript(f.read())
        A = {(t, n): norm(s) for t, n, s in ref.execute(SCHEMA_Q)}
        B = {(t, n): norm(s) for t, n, s in con.execute(SCHEMA_Q)}
        diff = sorted(set(A) ^ set(B)) + sorted(k for k in A if k in B and A[k] != B[k])
        rep.check("BK6", "Esquema restaurado identico ao das migrations registradas",
                  bool(applied) and not diff, objetos=len(B), esperado=len(A),
                  divergentes=["%s:%s" % k for k in diff[:10]])
        when = meta.get("exportadoEm")
        try:
            age_h = (datetime.datetime.now(datetime.timezone.utc) -
                     datetime.datetime.fromisoformat(str(when).replace("Z", "+00:00"))).total_seconds() / 3600
        except Exception:  # noqa: BLE001
            age_h = None
        cmd = str(meta.get("comando", ""))
        ident_ok = (meta.get("formato") == "f11e-backup-d1-1" and meta.get("d1Nome") == a.d1_nome and
                    meta.get("d1Id") == a.d1_id and age_h is not None and -0.1 <= age_h <= a.max_idade_horas and
                    re.match(r"^(npx(\.cmd)? )?wrangler d1 export " + re.escape(a.d1_nome) + r" --remote\b", cmd) is not None)
        rep.check("BK7", "Identidade do export: nome/UUID do D1 PROD, janela de tempo e comando",
                  ident_ok, d1NomeConfere=meta.get("d1Nome") == a.d1_nome, d1IdConfere=meta.get("d1Id") == a.d1_id,
                  idadeHoras=None if age_h is None else round(age_h, 2), maxHoras=a.max_idade_horas,
                  comandoConfere=bool(re.match(r"^(npx(\.cmd)? )?wrangler d1 export " + re.escape(a.d1_nome) + r" --remote\b", cmd)))
        counts = meta.get("contagens") or {}
        bad = []
        tables = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        for t, n in sorted(counts.items()):
            if not IDENT.match(t) or t not in tables:
                bad.append(t)
                continue
            got = con.execute("SELECT COUNT(*) FROM %s" % t).fetchone()[0]
            if got != n:
                bad.append(t)
        rep.check("BK8", "Contagens restauradas = contagens lidas no momento do export",
                  len(counts) >= 3 and not bad and "empresas" in counts, tabelas=len(counts),
                  divergentes=bad[:10])
        company = con.execute("SELECT ativo FROM empresas WHERE id=?", (a.empresa,)).fetchone()
        busy = []
        for t in [x for x in a.tabelas_vazias.split(",") if x]:
            if not IDENT.match(t):
                busy.append(t)
                continue
            if t not in tables:
                continue  # tabelas F11 ainda inexistentes em PROD pre-M016
            if con.execute("SELECT COUNT(*) FROM %s WHERE empresa_id=?" % t, (a.empresa,)).fetchone()[0]:
                busy.append(t)
        rep.check("BK9", "Empresa de destino presente, ATIVA e vazia no backup",
                  company is not None and company[0] == 1 and not busy,
                  empresaPresente=company is not None, ativa=None if company is None else company[0],
                  tabelasOcupadas=busy[:10])
        con.close()
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    out["aprovado"] = len(rep.checks) == 9 and all(c["status"] == "PASS" for c in rep.checks)
    return out


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--backup", required=True)
    p.add_argument("--sha256", required=True)
    p.add_argument("--metadados", required=True)
    p.add_argument("--migrations", default="migrations")
    p.add_argument("--empresa", required=True)
    p.add_argument("--d1-id", required=True)
    p.add_argument("--d1-nome", default="lunaris-licita-prod")
    p.add_argument("--estados-migrations", default="15")
    p.add_argument("--max-idade-horas", type=float, default=24.0)
    p.add_argument("--tabelas-vazias", default="")
    p.add_argument("--saida", required=True)
    a = p.parse_args()
    out = run(a)
    with open(a.saida, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print("F11E_BACKUP " + ("APROVADO" if out["aprovado"] else "REPROVADO") + " " +
          ",".join(c["id"] + "=" + c["status"] for c in out["checks"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
