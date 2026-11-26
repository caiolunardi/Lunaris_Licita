#!/usr/bin/env python3
"""F11E R155 - auditoria independente PRE-RELEASE sobre o export POS-importacao (local, sem rede).

Entradas (somente leitura): backup PRE-importacao (BK1-BK9 aprovado), export POS-importacao do D1 PROD,
pacote de promocao e snapshot privado. Nada e enviado para fora do conteiner; a saida contem apenas
contagens, codigos, nomes de tabelas/campos e prefixos de hash.

  P  preservacao: r155_comparar.py (pre x pos, todas as tabelas, linha a linha);
  I  infraestrutura: integrity_check, foreign_key_check, ledger = repositorio, esquema pos = esquema pre;
  D  documentos: as 17 referencias do pacote, uma a uma (estado, versao, SHA-256, localizacao Drive,
     vinculo, duplicidade), intencoes F11D abertas;
  S  estado: job CONFERENCIA 1486/1486, empresa inativa, sem RELEASE, sem notificacao nao-legado;
  A  auditor.py (independente do importador) no RECORTE da empresa alvo: copia descartavel do export
     sem as demais empresas (a preservacao delas e provada por P).
"""
import argparse, hashlib, json, os, re, shutil, sqlite3, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import backup_check as bc  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))


def sha_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def one(con, sql, *a):
    return con.execute(sql, a).fetchone()


def cols(con, t):
    return [r[1] for r in con.execute('PRAGMA table_info("%s")' % t)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pre", required=True)
    ap.add_argument("--pos", required=True)
    ap.add_argument("--pos-sha256", required=True)
    ap.add_argument("--pacote", required=True)
    ap.add_argument("--fonte", required=True)
    ap.add_argument("--migrations", default="migrations")
    ap.add_argument("--saida", required=True)
    a = ap.parse_args()
    os.makedirs(a.saida, exist_ok=True)
    pkg = json.load(open(os.path.join(a.pacote, "pacote.json"), encoding="utf-8"))
    emp = pkg["destino"]["empresaId"]
    imp = pkg["importacao"]
    checks = []

    def ok(i, nome, cond, **obs):
        checks.append({"id": i, "nome": nome, "status": "PASS" if cond else "FAIL", "observado": obs})

    ok("G0", "Export POS integro (SHA-256 declarado)", sha_file(a.pos) == a.pos_sha256)
    # P - preservacao
    pres_path = os.path.join(a.saida, "preservacao.json")
    r = subprocess.run([sys.executable, "-B", os.path.join(HERE, "r155_comparar.py"), "--pre", a.pre, "--pos", a.pos,
                        "--empresa", emp, "--saida", pres_path], capture_output=True, text=True)
    pres = json.load(open(pres_path, encoding="utf-8")) if r.returncode == 0 and os.path.exists(pres_path) else {}
    ok("P1", "Dados preexistentes preservados: nenhuma linha removida/alterada fora da empresa alvo, nenhuma linha nova em outra empresa",
       pres.get("aprovado") is True, divergencias=len(pres.get("divergencias", [None])), tabelas=len(pres.get("tabelas", {})),
       somenteEmUmLado=pres.get("tabelasSomenteEmUmLado"))
    tmp = tempfile.mkdtemp(prefix="f11e-r155-aud-")
    try:
        con = bc.restore(a.pos, "sql", os.path.join(tmp, "pos.sqlite"))
        con.row_factory = sqlite3.Row
        ic = [x[0] for x in con.execute("PRAGMA integrity_check")]
        fk = con.execute("PRAGMA foreign_key_check").fetchall()
        ok("I1", "PRAGMA integrity_check = ok", ic == ["ok"], resultado=ic[:2])
        ok("I2", "Zero violacoes de chave estrangeira (banco inteiro)", len(fk) == 0, violacoes=len(fk))
        repo = sorted(f for f in os.listdir(a.migrations) if re.match(r"^\d{4}_.*\.sql$", f))
        led = [x[0] for x in con.execute("SELECT name FROM d1_migrations ORDER BY id")]
        ok("I3", "Ledger d1_migrations M001-M018 = repositorio (prefixo exato, sem pendentes)",
           led == repo and len(led) == 18, ledger=len(led), repositorio=len(repo))
        pre = bc.restore(a.pre, "sql", os.path.join(tmp, "pre.sqlite"))
        sch = lambda c: sorted((x[0], x[1], re.sub(r"\s+", " ", x[2] or "").strip()) for x in
                               c.execute("SELECT type,name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'"))
        ok("I4", "Esquema POS identico ao esquema PRE homologado (M001-M018)", sch(con) == sch(pre), objetos=len(sch(con)))
        pre_ops = one(pre, "SELECT COUNT(*) FROM operacoes WHERE empresa_id=?", emp)[0]
        pre_evs = one(pre, "SELECT COUNT(*) FROM eventos_auditoria WHERE empresa_id=?", emp)[0]
        pre.close()
        # S - estado
        job = one(con, "SELECT id,estado,cursor,total_statements FROM f11_migracao_jobs WHERE empresa_id=?", emp)
        njobs = one(con, "SELECT COUNT(*) FROM f11_migracao_jobs WHERE empresa_id=?", emp)[0]
        passos = one(con, "SELECT COUNT(*),MIN(inicio),MAX(fim) FROM f11_migracao_passos WHERE empresa_id=?", emp)
        ok("S1", "Job unico em CONFERENCIA com cursor 1486/1486", njobs == 1 and job and job["estado"] == "CONFERENCIA" and
           job["cursor"] == job["total_statements"] == imp["statements"], jobs=njobs, passos=passos[0], passoInicio=passos[1], passoFim=passos[2],
           estado=job and job["estado"], cursor=job and job["cursor"], total=job and job["total_statements"])
        at = one(con, "SELECT ativo FROM empresas WHERE id=?", emp)
        ok("S2", "Empresa alvo INATIVA (RELEASE nao executado)", at is not None and at[0] == 0, ativo=at and at[0])
        rel = one(con, "SELECT COUNT(*) FROM f11_migracao_passos WHERE empresa_id=? AND upper(fase) LIKE '%RELEASE%'", emp)[0] \
            if "fase" in cols(con, "f11_migracao_passos") and "empresa_id" in cols(con, "f11_migracao_passos") else None
        ok("S3", "Nenhum passo de RELEASE registrado e job nao LIBERADO", (rel in (0, None)) and job and job["estado"] != "LIBERADO",
           passosRelease=rel)
        nn = one(con, "SELECT COUNT(*) FROM notificacoes_envios WHERE empresa_id=? AND COALESCE(origem_dado,'NATIVO')<>'LEGADO'", emp)[0] \
            if "origem_dado" in cols(con, "notificacoes_envios") else one(con, "SELECT COUNT(*) FROM notificacoes_envios WHERE empresa_id=?", emp)[0]
        ta = one(con, "SELECT COUNT(*) FROM tarefas_assincronas WHERE empresa_id=?", emp)[0] if "empresa_id" in cols(con, "tarefas_assincronas") else None
        ok("S4", "Nenhuma notificacao historica disparada (0 envios nao-legado, 0 tarefas assincronas da empresa)",
           nn == 0 and ta in (0, None), enviosNaoLegado=nn, tarefasAssincronas=ta)
        # D - documentos
        docs = []
        for d in pkg.get("documentos", []):
            row = one(con, "SELECT a.estado,a.documento_versao_id,v.sha256,v.tamanho_bytes,v.mime_type,v.estado_integridade,v.documento_id,"
                           "v.numero_versao FROM legado_anexos_pendentes a LEFT JOIN documento_versoes v ON v.id=a.documento_versao_id "
                           "AND v.empresa_id=a.empresa_id WHERE a.empresa_id=? AND a.aba=? AND a.id_origem=? AND a.campo=?",
                      emp, d["aba"], d["idOrigem"], d["campo"])
            loc = one(con, "SELECT COUNT(*),SUM(provedor='DRIVE' AND status='VERIFICADO' AND drive_file_id IS NOT NULL AND hash_verificado=?) "
                           "FROM documento_localizacoes WHERE empresa_id=? AND versao_id=?", d["sha256"], emp, row and row["documento_versao_id"]) if row else (0, 0)
            vin = one(con, "SELECT COUNT(*) FROM documento_vinculos WHERE empresa_id=? AND documento_id=? AND ativo=1",
                      emp, row and row["documento_id"])[0] if row else 0
            dup = one(con, "SELECT COUNT(*) FROM documento_versoes WHERE empresa_id=? AND sha256=?", emp, d["sha256"])[0]
            cur = one(con, "SELECT versao_corrente_id FROM documentos WHERE id=? AND empresa_id=?", row and row["documento_id"], emp) if row else None
            e = {"aba": d["aba"], "campo": d["campo"], "sha12": d["sha256"][:12],
                 "estado": row and row["estado"], "shaConfere": bool(row and row["sha256"] == d["sha256"]),
                 "tamanhoConfere": bool(row and (d.get("bytes") is None or row["tamanho_bytes"] == d["bytes"])),
                 "pdf": bool(row and row["mime_type"] == "application/pdf"),
                 "integridade": row and row["estado_integridade"], "versao": row and row["numero_versao"],
                 "versaoCorrente": bool(cur and row and cur[0] == row["documento_versao_id"]),
                 "localizacoesDrive": loc[1] or 0, "localizacoes": loc[0], "vinculosAtivos": vin, "versoesMesmoSha": dup}
            e["ok"] = (e["estado"] == "VERIFICADO" and e["shaConfere"] and e["tamanhoConfere"] and e["pdf"] and
                       e["integridade"] == "VERIFICADO" and e["versaoCorrente"] and e["localizacoesDrive"] == 1 and
                       e["localizacoes"] == 1 and e["vinculosAtivos"] >= 1 and e["versoesMesmoSha"] >= 1)
            docs.append(e)
        dupv = one(con, "SELECT COUNT(*) FROM (SELECT documento_versao_id FROM legado_anexos_pendentes WHERE empresa_id=? "
                        "AND documento_versao_id IS NOT NULL GROUP BY documento_versao_id HAVING COUNT(*)>1)", emp)[0]
        shad = one(con, "SELECT COUNT(*) FROM (SELECT sha256 FROM documento_versoes WHERE empresa_id=? GROUP BY sha256 HAVING COUNT(*)>1)", emp)[0]
        pend = one(con, "SELECT COUNT(*) FROM legado_anexos_pendentes WHERE empresa_id=? AND estado<>'VERIFICADO'", emp)[0]
        tot = one(con, "SELECT COUNT(*) FROM legado_anexos_pendentes WHERE empresa_id=?", emp)[0]
        intents = one(con, "SELECT COUNT(*) FROM operacoes WHERE empresa_id=? AND tipo='F11_RECONCILIAR_DOCUMENTO' AND estado<>'CONCLUIDA' "
                           "AND estado<>'CONCLUIDO'", emp)[0]
        intents_p = one(con, "SELECT COUNT(*) FROM operacoes WHERE empresa_id=? AND tipo='F11_RECONCILIAR_DOCUMENTO' AND estado='PENDENTE'", emp)[0]
        estados_op = [dict(x) for x in con.execute("SELECT estado,COUNT(*) AS n FROM operacoes WHERE empresa_id=? "
                                                    "AND tipo='F11_RECONCILIAR_DOCUMENTO' GROUP BY estado", (emp,))]
        ok("D1", "17/17 referencias do pacote verificadas (estado, SHA-256, tamanho, PDF, versao corrente, Drive, vinculo)",
           len(docs) == imp["anexos"] == 17 and all(x["ok"] for x in docs), verificados=sum(x["ok"] for x in docs), total=len(docs))
        ok("D2", "Zero referencias pendentes", pend == 0 and tot == 17, pendentes=pend, total=tot)
        ok("D3", "Zero intencoes F11D abertas", intents_p == 0, pendentes=intents_p, porEstado=estados_op)
        ok("D4", "Zero divergencias de SHA-256", all(x["shaConfere"] for x in docs), divergentes=sum(not x["shaConfere"] for x in docs))
        ok("D5", "Zero duplicidades indevidas (versao compartilhada entre referencias)", dupv == 0,
           versoesCompartilhadas=dupv, shaRepetidoEntreVersoes=shad)
        ops_nat = [dict(x) for x in con.execute("SELECT tipo,estado,origem_dado,COUNT(*) AS n FROM operacoes WHERE empresa_id=? "
                                                "AND COALESCE(origem_dado,'NATIVO')<>'LEGADO' GROUP BY tipo,estado,origem_dado", (emp,))]
        evs_nat = [dict(x) for x in con.execute("SELECT tipo_entidade,acao,origem_dado,COUNT(*) AS n FROM eventos_auditoria WHERE empresa_id=? "
                                                "AND COALESCE(origem_dado,'NATIVO')<>'LEGADO' GROUP BY tipo_entidade,acao,origem_dado", (emp,))]
        con.close()
        # A - auditor independente no recorte da empresa alvo
        sl = os.path.join(tmp, "recorte.sqlite")
        shutil.copyfile(os.path.join(tmp, "pos.sqlite"), sl)
        c2 = sqlite3.connect(sl)
        c2.execute("PRAGMA foreign_keys=OFF")
        # Copia descartavel: os gatilhos de protecao (ex.: R4 sem exclusao fisica) sao removidos SO aqui,
        # para recortar as outras empresas; o banco POS restaurado (P/I/D/S) segue intacto.
        trig = c2.execute("SELECT name,sql FROM sqlite_master WHERE type='trigger'").fetchall()
        for (tg, _sql) in trig:
            c2.execute('DROP TRIGGER "%s"' % tg)
        tabs = [x[0] for x in c2.execute("SELECT name FROM sqlite_master WHERE type='table'") if bc.is_app_table(x[0])]
        removed = {}
        for t in tabs:
            if "empresa_id" in cols(c2, t):
                n = c2.execute('DELETE FROM "%s" WHERE empresa_id IS NOT NULL AND empresa_id<>?' % t, (emp,)).rowcount
                if n:
                    removed[t] = n
        removed["empresas"] = c2.execute("DELETE FROM empresas WHERE id<>?", (emp,)).rowcount
        orf_alvo, rounds = 0, 0
        while rounds < 20:
            v = c2.execute("PRAGMA foreign_key_check").fetchall()
            if not v:
                break
            rounds += 1
            for (t, rid, _p, _i) in v:
                if rid is None:
                    continue
                if "empresa_id" in cols(c2, t):
                    e2 = c2.execute('SELECT empresa_id FROM "%s" WHERE rowid=?' % t, (rid,)).fetchone()
                    if e2 and e2[0] == emp:
                        orf_alvo += 1
                        continue
                c2.execute('DELETE FROM "%s" WHERE rowid=?' % t, (rid,))
                removed[t] = removed.get(t, 0) + 1
        for (_tg, tsql) in trig:  # recria os gatilhos: o recorte mantem o esquema homologado M001-M018
            c2.execute(tsql)
        c2.commit(); c2.close()
        ok("A0", "Recorte da empresa alvo sem orfaos da empresa alvo", orf_alvo == 0, orfaosDaEmpresaAlvo=orf_alvo,
           tabelasRecortadas=len(removed))
        aud_path = os.path.join(a.saida, "auditoria-recorte.json")
        args = [sys.executable, "-B", os.path.join(HERE, "auditor.py"), "--db", sl, "--fonte", os.path.join(a.fonte, "rows.json"),
                "--manifest", os.path.join(a.fonte, "manifest.json"), "--empresa", emp, "--fingerprint", imp["fingerprint"],
                "--migrations", a.migrations, "--saida", aud_path]
        if os.path.exists(os.path.join(a.fonte, "Boletos.xlsx")):
            args += ["--xlsx", os.path.join(a.fonte, "Boletos.xlsx")]
        r2 = subprocess.run(args, capture_output=True, text=True)
        aud = json.load(open(aud_path, encoding="utf-8")) if os.path.exists(aud_path) else {}
        res = aud.get("resumo", {})
        ac = aud.get("checks", [])
        fails = [c["id"] for c in ac if c.get("status") == "FAIL"]
        fin = aud.get("financeiro", {})
        # O auditor foi escrito para o banco local (so dados importados). Em PROD, F11D grava, para a MESMA empresa,
        # operacoes NATIVO 'F11_RECONCILIAR_DOCUMENTO' (uma por PDF) e os eventos de auditoria correspondentes; o check
        # D1 conta TODAS as linhas da empresa. A excecao so e aceita se: todas as linhas da fonte foram encontradas,
        # o excedente e exatamente o numero de linhas NAO-LEGADO e todas as operacoes NAO-LEGADO sao F11D concluidas.
        pa = aud.get("porAba", {})
        div = {k: v for k, v in pa.items() if v.get("situacao") == "DIVERGE"}
        n_ops = sum(x["n"] for x in ops_nat)
        n_evs = sum(x["n"] for x in evs_nat)
        # Linhas nativas da empresa que ja existiam no backup PRE (cadastro da empresa/primeiro acesso) sao
        # preservadas (provado por P1) e tambem entram na contagem do auditor.
        f11d_ops = sum(x["n"] for x in ops_nat if x["tipo"] == "F11_RECONCILIAR_DOCUMENTO" and x["estado"] == "CONCLUIDA")
        f11d_evs = sum(x["n"] for x in evs_nat if x["tipo_entidade"] == "DOCUMENTO_VERSAO" and x["acao"] == "VERIFICAR_ESTADO")
        so_f11d = (f11d_ops == len(docs) and n_ops == f11d_ops + pre_ops and f11d_evs == len(docs) and n_evs == f11d_evs + pre_evs)
        expl = (set(div) <= {"Operacoes", "Historico"} and all(v.get("encontrados") == v.get("fonte") for v in div.values())
                and (("Operacoes" not in div) or div["Operacoes"]["destino"] - div["Operacoes"]["fonte"] == n_ops)
                and (("Historico" not in div) or div["Historico"]["destino"] - div["Historico"]["fonte"] == n_evs) and so_f11d)
        ok("A1b", "Excedente do D1 do auditor = linhas nativas F11D (1 operacao + 1 evento por PDF) + nativas preexistentes no backup PRE; fonte 100% encontrada",
           expl, abasDivergentes={k: {x: v.get(x) for x in ("fonte", "encontrados", "destino")} for k, v in div.items()},
           operacoesNaoLegado=ops_nat, eventosNaoLegado=evs_nat, preexistentesNoBackupPre={"operacoes": pre_ops, "eventos": pre_evs})
        fails_rest = [f for f in fails if not (f == "D1" and expl)]
        crit_rest = [c for c in ac if c.get("status") == "FAIL" and c.get("critico") and c["id"] in fails_rest]
        ok("A1", "Auditor independente: 0 falhas (D1 somente se explicado por A1b), documentos APROVADO", r2.returncode == 0 and
           not fails_rest and not crit_rest and res.get("documentos") == "APROVADO",
           checks=len(ac), aprovados=sum(c.get("status") == "PASS" for c in ac), falhas=fails, falhasNaoExplicadas=fails_rest, resumo=res)
        ok("A2", "Fonte 486 registros / 21 abas / 350 campos", aud.get("fonte", {}).get("registros") == 486 and
           aud.get("fonte", {}).get("abas") == 21 and aud.get("fonte", {}).get("campos") == 350,
           fonte={k: aud.get("fonte", {}).get(k) for k in ("registros", "abas", "campos")})
        out = {"formato": "f11e-r155-auditoria-pre-release-1", "empresaSha12": hashlib.sha256(emp.encode()).hexdigest()[:12],
               "pacote": pkg["pacoteFingerprint"], "fingerprintConteudo": imp["fingerprint"], "checks": checks,
               "documentos": docs, "recorte": {"linhasRemovidasPorTabela": removed, "rodadasOrfaos": rounds},
               "auditor": {"resumo": res, "checks": [{"id": c["id"], "status": c["status"], "nome": c.get("nome") or c.get("titulo")} for c in ac],
                           "financeiro": fin}, "preservacao": {k: pres.get(k) for k in ("aprovado", "tabelasPre", "tabelasPos", "posFkViolacoes", "posIntegrity", "divergencias")},
               "limites": ["Auditor executado no recorte da empresa alvo (copia descartavel do export POS); a preservacao das demais empresas e provada por P1 sobre o banco inteiro.",
                           "Conteudo dos PDFs no Google Drive nao e baixado nesta auditoria: SHA-256 e tamanho sao os verificados pelo servidor F11D (hash_verificado) e conferidos contra o pacote."],
               "aprovado": all(c["status"] == "PASS" for c in checks)}
        json.dump(out, open(os.path.join(a.saida, "auditoria-pre-release.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
        print("F11E_R155_AUDITORIA " + json.dumps({"aprovado": out["aprovado"], "checks": [c["id"] + ":" + c["status"] for c in checks],
                                                  "auditor": {"checks": len(ac), "pass": sum(c.get("status") == "PASS" for c in ac), "falhas": fails},
                                                  "financeiro": fin.get("resumo", fin) if isinstance(fin, dict) else None}, ensure_ascii=False, default=str)[:3000])
        sys.exit(0 if out["aprovado"] else 5)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
