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
      estado admitido (pre-F11: M001-M014 observado na R153 ou M001-M015; pos-R154:
      M001-M018 somente se igual a TODAS as migrations do repositorio, sem pendentes) e IGUAL ao
      historico lido no D1 remoto antes e depois do export;
  BK6 esquema restaurado identico ao gerado pelas migrations registradas E ao esquema
      remoto (sqlite_master) inventariado antes e depois do export;
  BK7 identidade e temporalidade: formato f11e-backup-d1-2, nome e UUID do D1 PROD do
      wrangler.jsonc, comando `wrangler d1 export <nome> --remote`, versao do Wrangler,
      codigo de saida 0, inicio<=fim, idade <= janela, tamanho do arquivo = metadados;
  BK8 cobertura INTEGRAL: o conjunto de tabelas de aplicacao restauradas e EXATAMENTE o
      inventario remoto pre e pos-export (exclusoes so _cf_* e sqlite_*, justificadas);
      para TODAS as tabelas, contagem e impressao digital de conteudo (lib/fingerprint)
      iguais as lidas no remoto antes E depois do export (pre != pos => alteracao
      concorrente => reprovado; sem impressao digital => sem evidencia => reprovado);
  BK9 empresa de destino (identificada no remoto) presente, ATIVA e vazia nas tabelas
      exigidas pelo BEGIN, igual a declarada nos metadados. Modo explicito --modo-bk9 pre-release
      (R156): empresa INATIVA, job unico em CONFERENCIA com cursor completo, lote em CONFERENCIA,
      todos os anexos VERIFICADOS e nenhum job LIBERADO; exige ledger completo.

Nunca contata a Cloudflare, nunca escreve no arquivo de backup e apaga somente o
diretorio temporario que ele mesmo criou.
"""
import argparse, datetime, hashlib, json, os, re, shutil, sqlite3, sys, tempfile

META_FORMAT = "f11e-backup-d1-2"
EXCLUDED_PREFIXES = ("_cf_", "sqlite_")  # internas do provedor/SQLite (ver lib/fingerprint.mjs)


def is_app_table(name):
    return not name.lower().startswith(EXCLUDED_PREFIXES)


def table_fingerprint(con, table):
    """Mesma definicao de tools/f11e/lib/fingerprint.mjs (D1 remoto)."""
    if not re.match(r"^[A-Za-z_][A-Za-z0-9_]*$", table):
        raise ValueError("identificador invalido")
    cols = [r[1] for r in sorted(con.execute('PRAGMA table_info("%s")' % table).fetchall(), key=lambda r: r[0])]
    expr = "||char(31)||".join('quote("%s")' % c for c in cols)
    rows = sorted((r[0].encode("utf-8") for r in con.execute('SELECT %s AS r FROM "%s"' % (expr, table))))
    h = hashlib.sha256()
    for b in rows:
        h.update(str(len(b)).encode() + b":")
        h.update(b)
    return {"linhas": len(rows), "fingerprint": h.hexdigest()}


def inventory(con):
    names = sorted(r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'") if is_app_table(r[0]))
    return {t: table_fingerprint(con, t) for t in names}


def schema_hashes(con):
    out = []
    for t, n, s in con.execute("SELECT type,name,COALESCE(sql,'') FROM sqlite_master ORDER BY type,name"):
        if not is_app_table(n) or n.startswith("sqlite_autoindex"):
            continue
        out.append({"type": t, "name": n,
                    "sqlSha256": hashlib.sha256(re.sub(r"\s+", " ", s).strip().encode()).hexdigest()})
    return out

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
    out = {"formato": "f11e-verificacao-backup-2", "aprovado": False, "checks": rep.checks,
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
    if not rep.check("BK1", "Arquivo presente, nao vazio e SHA-256 conferido (declarado, metadados e segunda copia privada)",
                     present and digest == a.sha256 and digest == meta.get("arquivoSha256") and
                     meta.get("copiaShaConfere") is True,
                     segundaCopiaConfere=meta.get("copiaShaConfere") is True,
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
        # Migrations aplicadas FORA do ledger (ex.: `d1 execute --file`, R114/M015): so admitidas
        # quando declaradas explicitamente, contiguas ao prefixo do ledger e ausentes do ledger.
        fora = [x for x in a.migrations_fora_do_ledger.split(",") if x]
        fora_ok = applied is not None and fora == repo[len(applied):len(applied) + len(fora)] and not set(fora) & set(applied)
        # R155: estado M001-M018 (ledger reconciliado na R154) so e admitido COMPLETO: igual a todas
        # as migrations do repositorio, sem pendentes e sem migration fora do ledger.
        completo = applied is not None and applied == repo
        estado_ok = applied is not None and len(applied) in allowed and (len(applied) < 18 or (completo and not fora))
        out["migrationsForaDoLedger"] = fora
        out["ledgerCompleto"] = completo
        out["modoBk9"] = a.modo_bk9
        remote_m = meta.get("migrations")
        remote_ok = isinstance(remote_m, list) and applied == remote_m and meta.get("migrationsPre") == remote_m
        out["estadoMigrations"] = ("M001-M%03d" % len(applied)) if applied else None
        out["migrationsAplicadas"] = list(applied or [])
        rep.check("BK5", "Historico d1_migrations = prefixo exato do repositorio, em estado admitido e igual ao remoto (pre e pos)",
                  prefix_ok and fora_ok and estado_ok and remote_ok, aplicadas=len(applied or []), ledgerCompleto=completo,
                  foraDoLedgerDeclaradas=fora, foraDoLedgerContiguas=fora_ok,
                  admitidos=["M001-M%03d" % k for k in allowed], prefixoExato=prefix_ok,
                  igualAoRemoto=remote_ok)
        ref = sqlite3.connect(":memory:")
        for name in (applied or []) + (fora if fora_ok else []):
            with open(os.path.join(a.migrations, name), "r", encoding="utf-8") as f:
                ref.executescript(f.read())
        A = {(t, n): norm(s) for t, n, s in ref.execute(SCHEMA_Q)}
        B = {(t, n): norm(s) for t, n, s in con.execute(SCHEMA_Q)}
        diff = sorted(set(A) ^ set(B)) + sorted(k for k in A if k in B and A[k] != B[k])
        mine = schema_hashes(con)
        key = lambda xs: sorted((x["type"], x["name"], x["sqlSha256"]) for x in (xs or []))
        remote_schema_ok = (bool(meta.get("esquemaRemoto")) and key(mine) == key(meta.get("esquemaRemoto")) and
                            key(meta.get("esquemaRemoto")) == key(meta.get("esquemaRemotoPre")))
        rdiff = sorted({(x["type"], x["name"]) for x in mine} ^ {(x["type"], x["name"]) for x in (meta.get("esquemaRemoto") or [])})
        rep.check("BK6", "Esquema restaurado identico ao das migrations registradas (+ declaradas fora do ledger) e ao esquema remoto (pre e pos)",
                  bool(applied) and not diff and remote_schema_ok, objetos=len(B), esperado=len(A),
                  referencia="M001-M%03d" % (len(applied or []) + (len(fora) if fora_ok else 0)),
                  divergentes=["%s:%s" % k for k in diff[:10]], igualAoRemoto=remote_schema_ok,
                  divergentesRemoto=["%s:%s" % k for k in rdiff[:10]])
        def ts(v):
            try:
                return datetime.datetime.fromisoformat(str(v).replace("Z", "+00:00"))
            except Exception:  # noqa: BLE001
                return None
        t0, t1 = ts(meta.get("exportadoEm")), ts(meta.get("exportFim"))
        now = datetime.datetime.now(datetime.timezone.utc)
        age_h = (now - t1).total_seconds() / 3600 if t1 else None
        cmd = str(meta.get("comando", ""))
        cmd_ok = re.match(r"^(npx(\.cmd)? )?wrangler d1 export " + re.escape(a.d1_nome) + r" --remote\b", cmd) is not None
        ident = {
            "formato": meta.get("formato") == META_FORMAT,
            "d1Nome": meta.get("d1Nome") == a.d1_nome,
            "d1Id": meta.get("d1Id") == a.d1_id,
            "comando": cmd_ok,
            "wranglerVersao": bool(re.match(r"^\d+\.\d+\.\d+", str(meta.get("wranglerVersao", "")))),
            "codigoSaida0": meta.get("codigoSaida") == 0,
            "inicioAntesDoFim": bool(t0 and t1 and t0 <= t1),
            "janela": age_h is not None and -0.1 <= age_h <= a.max_idade_horas,
            "tamanho": meta.get("bytes") == os.path.getsize(a.backup),
            "origemConsultasReais": "SOMENTE LEITURA" in str(meta.get("origem", "")),
        }
        out["exportFim"] = meta.get("exportFim")
        out["validoAte"] = (t1 + datetime.timedelta(hours=a.max_idade_horas)).isoformat() if t1 else None
        rep.check("BK7", "Identidade e temporalidade do export (formato v2, D1, comando, Wrangler, saida 0, janela, tamanho)",
                  all(ident.values()), idadeHoras=None if age_h is None else round(age_h, 2),
                  maxHoras=a.max_idade_horas, **ident)
        inv = meta.get("inventario") or {}
        pre = (inv.get("pre") or {}).get("tabelas") or {}
        pos = (inv.get("pos") or {}).get("tabelas") or {}
        mine_inv = inventory(con)
        R, P, Q = set(mine_inv), set(pre), set(pos)
        bad_names = [t for t in (P | Q) if not re.match(r"^[A-Za-z_][A-Za-z0-9_]*$", t) or not is_app_table(t)]
        ausentes = sorted((P | Q) - R)
        extras = sorted(R - (P | Q))
        conc = sorted(t for t in (P | Q) if pre.get(t) != pos.get(t))
        sem_fp = sorted(t for t in (P | Q) if not (isinstance(pre.get(t), dict) and pre[t].get("fingerprint")
                                                    and isinstance(pos.get(t), dict) and pos[t].get("fingerprint")))
        cont = sorted(t for t in R & P if mine_inv[t]["linhas"] != pre[t].get("linhas"))
        conteudo = sorted(t for t in R & P if mine_inv[t]["fingerprint"] != pre[t].get("fingerprint"))
        legacy_counts = meta.get("contagens") or {}
        cont_meta = sorted(t for t in R if legacy_counts.get(t) != mine_inv[t]["linhas"])
        exclusoes_ok = [e.get("padrao") for e in (meta.get("tabelasExcluidas") or [])] == ["_cf_*", "sqlite_*"] and all(
            e.get("motivo") for e in meta.get("tabelasExcluidas") or [])
        cover_ok = (bool(R) and "empresas" in R and R == P == Q and not bad_names and not conc and not sem_fp
                    and not cont and not conteudo and not cont_meta and exclusoes_ok)
        out["cobertura"] = {"restauradas": len(R), "inventarioRemoto": len(P | Q), "conferidas": len(R & P & Q) if cover_ok else
                            len([t for t in R & P & Q if t not in cont and t not in conteudo and t not in conc])}
        rep.check("BK8", "Cobertura integral: tabelas = inventario remoto pre/pos, contagens e conteudo identicos, sem alteracao concorrente",
                  cover_ok, tabelasRestauradas=len(R), inventarioPre=len(P), inventarioPos=len(Q),
                  ausentesNoBackup=ausentes[:10], extrasNoBackup=extras[:10], alteradasDuranteExport=conc[:10],
                  semImpressaoDigital=sem_fp[:10], contagemDivergente=cont[:10], conteudoDivergente=conteudo[:10],
                  contagensMetadadosDivergentes=cont_meta[:10], nomesInvalidos=bad_names[:10],
                  exclusoesJustificadas=exclusoes_ok,
                  linhasTotais=sum(v["linhas"] for v in mine_inv.values()))
        tables = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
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
        same_company = meta.get("empresa") == a.empresa
        if a.modo_bk9 == "pre-release":
            # R156: estado IMEDIATAMENTE anterior ao RELEASE (dados ja migrados). Modo explicito, so com
            # ledger completo; o modo padrao (pre-importacao: empresa ATIVA e vazia) nao muda.
            def q1(sql, *args):
                try:
                    return con.execute(sql, args).fetchone()
                except sqlite3.Error:
                    return None
            jobs = q1("SELECT COUNT(*) FROM f11_migracao_jobs WHERE empresa_id=?", a.empresa)
            job = q1("SELECT id,estado,cursor,total_statements,total_registros,fingerprint FROM f11_migracao_jobs WHERE empresa_id=?", a.empresa)
            lote = q1("SELECT estado FROM lotes_migracao WHERE id=? AND empresa_id=?", job[0] if job else None, a.empresa)
            anexos = q1("SELECT COUNT(*),SUM(estado='VERIFICADO') FROM legado_anexos_pendentes WHERE empresa_id=?"
                        + (" AND lote_id=?" if job else ""), *((a.empresa, job[0]) if job else (a.empresa,)))
            liberados = q1("SELECT COUNT(*) FROM f11_migracao_jobs WHERE estado='LIBERADO' AND empresa_id=?", a.empresa)
            exp = lambda v: (lambda x: v is None or x == v)
            ok = (company is not None and company[0] == 0 and same_company and out.get("ledgerCompleto") is True
                  and jobs is not None and jobs[0] == 1 and job is not None and job[1] == "CONFERENCIA"
                  and job[2] == job[3] and job[3] > 0 and exp(a.statements_esperados)(job[3])
                  and exp(a.registros_esperados)(job[4]) and (a.fingerprint_esperado in (None, "") or job[5] == a.fingerprint_esperado)
                  and lote is not None and lote[0] == "CONFERENCIA"
                  and anexos is not None and anexos[0] > 0 and anexos[0] == (anexos[1] or 0) and exp(a.anexos_esperados)(anexos[0])
                  and liberados is not None and liberados[0] == 0)
            rep.check("BK9", "Empresa de destino em estado PRE-RELEASE: INATIVA, job unico em CONFERENCIA com cursor completo, "
                      "lote em CONFERENCIA, anexos todos VERIFICADOS, RELEASE nao executado",
                      ok, modo="pre-release", empresaPresente=company is not None, ativa=None if company is None else company[0],
                      igualAosMetadados=same_company, jobs=jobs and jobs[0], estadoJob=job and job[1],
                      cursor=job and job[2], totalStatements=job and job[3], registros=job and job[4],
                      fingerprintConfere=bool(job and (a.fingerprint_esperado in (None, "") or job[5] == a.fingerprint_esperado)),
                      estadoLote=lote and lote[0], anexos=anexos and anexos[0], anexosVerificados=anexos and anexos[1],
                      jobsLiberados=liberados and liberados[0], ledgerCompleto=out.get("ledgerCompleto"))
        else:
            rep.check("BK9", "Empresa de destino (identificada no remoto) presente, ATIVA e vazia no backup",
                      company is not None and company[0] == 1 and not busy and same_company,
                      empresaPresente=company is not None, ativa=None if company is None else company[0],
                      tabelasOcupadas=busy[:10], igualAosMetadados=same_company)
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
    p.add_argument("--estados-migrations", default="14,15,18")
    p.add_argument("--migrations-fora-do-ledger", default="")
    p.add_argument("--max-idade-horas", type=float, default=24.0)
    p.add_argument("--tabelas-vazias", default="")
    p.add_argument("--modo-bk9", choices=["pre-importacao", "pre-release"], default="pre-importacao")
    p.add_argument("--statements-esperados", type=int, default=None)
    p.add_argument("--registros-esperados", type=int, default=None)
    p.add_argument("--anexos-esperados", type=int, default=None)
    p.add_argument("--fingerprint-esperado", default=None)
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
