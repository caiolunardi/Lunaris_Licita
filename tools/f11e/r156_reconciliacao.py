#!/usr/bin/env python3
"""F11E R156 - reconciliacao COMPLEMENTAR, linha a linha, do excedente de operacoes/eventos (local, sem rede).

NAO altera o auditor (auditor.py) nem o resultado original 29/30 da R155: o auditor continua contando
TODAS as linhas da empresa em operacoes/eventos_auditoria. Esta reconciliacao prova, individualmente, a
origem de cada linha da empresa alvo nessas duas tabelas, em tres classes:

  HISTORICO_LEGADO      id = dest_id(empresa, aba, id_origem) de uma linha da fonte (Operacoes/Historico),
                        origem_dado LEGADO; toda linha da fonte deve estar presente exatamente uma vez;
  PREEXISTENTE_NATIVO   linha NATIVO da empresa ja presente, identica coluna a coluna, no backup PRE-importacao;
  GERADO_MIGRACAO       F11D: operacao F11_RECONCILIAR_DOCUMENTO CONCLUIDA/NATIVO que e a operacao da versao
                        de documento de UMA das referencias do pacote (bijecao), e o evento do gatilho
                        trg_versao_estado_evento ('verif_*', DOCUMENTO_VERSAO/VERIFICAR_ESTADO) da versao de UMA
                        referencia, com a mesma operacao (bijecao).

Qualquer linha fora dessas classes (inexplicada), duplicidade (duas linhas para a mesma referencia/linha de
fonte), perda (linha da fonte ou preexistente ausente) ou LEGADO nao esperado REPROVA.
"""
import argparse, hashlib, json, os, shutil, sqlite3, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import auditor  # noqa: E402  (somente dest_id/load_source; o auditor nao e modificado)

TABS = (("Operacoes", "operacoes"), ("Historico", "eventos_auditoria"))


def _rows(con, table, company):
    con.row_factory = sqlite3.Row
    return {r["id"]: dict(r) for r in con.execute('SELECT * FROM "%s" WHERE empresa_id=?' % table, (company,))}


def reconcile(pos, pre, company, source_ids, refs):
    """pos/pre: conexoes sqlite (export POS e backup PRE). source_ids: {aba: [id_origem,...]} da fonte.
    refs: [{aba,idOrigem,campo}] do pacote. Retorna dict com aprovado e o detalhe por linha (somente codigos)."""
    out = {"tabelas": {}, "falhas": []}
    fail = lambda code, **k: out["falhas"].append(dict(codigo=code, **k))
    # Versoes/operacoes das referencias F11D do pacote (pela tabela de pendencias, nao pelo excedente).
    ref_versions = {}
    for d in refs:
        r = pos.execute("SELECT a.documento_versao_id,v.operacao_id FROM legado_anexos_pendentes a "
                        "LEFT JOIN documento_versoes v ON v.id=a.documento_versao_id AND v.empresa_id=a.empresa_id "
                        "WHERE a.empresa_id=? AND a.aba=? AND a.id_origem=? AND a.campo=?",
                        (company, d["aba"], d["idOrigem"], d["campo"])).fetchall()
        if len(r) != 1 or not r[0][0] or not r[0][1]:
            fail("referencia_sem_versao_ou_operacao", aba=d["aba"], campo=d["campo"])
            continue
        ref_versions[r[0][0]] = r[0][1]
    if len(set(ref_versions.values())) != len(ref_versions):
        fail("operacao_compartilhada_entre_referencias")
    op_of_version = dict(ref_versions)
    ref_ops = set(ref_versions.values())
    for tab, table in TABS:
        rows = _rows(pos, table, company)
        prev = _rows(pre, table, company)
        expected = {}
        for sid in source_ids.get(tab, []):
            did = auditor.dest_id(company, tab, sid)
            if did in expected:
                fail("id_origem_duplicado_na_fonte", aba=tab)
            expected[did] = sid
        cls, matched_ref = {}, {}
        for rid, row in rows.items():
            if rid in expected:
                cls[rid] = "HISTORICO_LEGADO" if row.get("origem_dado") == "LEGADO" else "INEXPLICADA"
                if cls[rid] != "HISTORICO_LEGADO":
                    fail("historico_sem_origem_legado", tabela=table)
                continue
            if row.get("origem_dado") == "LEGADO":
                cls[rid] = "INEXPLICADA"
                fail("legado_nao_esperado", tabela=table)
                continue
            if rid in prev and prev[rid] == row:
                cls[rid] = "PREEXISTENTE_NATIVO"
                continue
            key = None
            if table == "operacoes":
                if (row.get("tipo") == "F11_RECONCILIAR_DOCUMENTO" and row.get("estado") == "CONCLUIDA"
                        and rid in ref_ops and rid not in prev):
                    key = rid
            else:
                v = row.get("entidade_id_texto")
                if (str(rid).startswith("verif_") and row.get("tipo_entidade") == "DOCUMENTO_VERSAO"
                        and row.get("acao") == "VERIFICAR_ESTADO" and v in op_of_version
                        and row.get("operacao_id") == op_of_version[v] and rid not in prev):
                    key = v
            if key is None:
                cls[rid] = "INEXPLICADA"
                fail("linha_inexplicada", tabela=table)
                continue
            if key in matched_ref:
                cls[rid] = "DUPLICADA"
                fail("duplicidade_para_mesma_referencia", tabela=table)
                continue
            matched_ref[key] = rid
            cls[rid] = "GERADO_MIGRACAO"
        missing_hist = [sid for did, sid in expected.items() if did not in rows]
        missing_pre = [rid for rid in prev if rid not in rows]
        changed_pre = [rid for rid in prev if rid in rows and rows[rid] != prev[rid]]
        if missing_hist:
            fail("historico_ausente", tabela=table, n=len(missing_hist))
        if missing_pre:
            fail("preexistente_ausente", tabela=table, n=len(missing_pre))
        if changed_pre:
            fail("preexistente_alterada", tabela=table, n=len(changed_pre))
        gen = sum(1 for c in cls.values() if c == "GERADO_MIGRACAO")
        if gen != len(ref_versions) or len(matched_ref) != len(ref_versions):
            fail("bijecao_referencias_incompleta", tabela=table, gerados=gen, referencias=len(ref_versions))
        cnt = {}
        for c in cls.values():
            cnt[c] = cnt.get(c, 0) + 1
        out["tabelas"][table] = {"aba": tab, "total": len(rows), "fonte": len(expected), "porClasse": cnt,
                                 "excedente": len(rows) - len(expected),
                                 "excedenteExplicado": cnt.get("PREEXISTENTE_NATIVO", 0) + cnt.get("GERADO_MIGRACAO", 0),
                                 "ausentesDaFonte": len(missing_hist), "preexistentesNoPre": len(prev),
                                 "preexistentesAusentes": len(missing_pre), "preexistentesAlteradas": len(changed_pre),
                                 "geradosPorReferencia": len(matched_ref),
                                 "tiposNativos": sorted({(r.get("tipo") or r.get("tipo_entidade") or "") + "/" +
                                                         (r.get("estado") or r.get("acao") or "")
                                                         for k, r in rows.items() if cls.get(k) != "HISTORICO_LEGADO"})}
    out["referencias"] = len(refs)
    out["referenciasComVersao"] = len(ref_versions)
    out["aprovado"] = not out["falhas"] and len(ref_versions) == len(refs)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pre", required=True)
    ap.add_argument("--pos", required=True)
    ap.add_argument("--pacote", required=True)
    ap.add_argument("--fonte", required=True)
    ap.add_argument("--saida", required=True)
    a = ap.parse_args()
    import backup_check as bc
    pkg = json.load(open(os.path.join(a.pacote, "pacote.json"), encoding="utf-8"))
    company = pkg["destino"]["empresaId"]
    _book, recs, _per_tab, issues = auditor.load_source(os.path.join(a.fonte, "rows.json"))
    if issues:
        print("F11E_R156_RECONCILIACAO fonte com problemas: " + json.dumps(issues[:5]))
        return 7
    source_ids = {}
    for r in recs:
        source_ids.setdefault(r["tab"], []).append(r["id"])
    tmp = tempfile.mkdtemp(prefix="f11e-r156-rec-")
    try:
        pos = bc.restore(a.pos, "sql", os.path.join(tmp, "pos.sqlite"))
        pre = bc.restore(a.pre, "sql", os.path.join(tmp, "pre.sqlite"))
        res = reconcile(pos, pre, company, source_ids, pkg.get("documentos", []))
        pos.close(); pre.close()
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    res.update({"formato": "f11e-r156-reconciliacao-excedente-1",
                "empresaSha12": hashlib.sha256(company.encode()).hexdigest()[:12],
                "pacote": pkg["pacoteFingerprint"], "resultadoOriginalR155": "auditor 29/30 (D1 FAIL preservado; ver A1b)"})
    os.makedirs(os.path.dirname(os.path.abspath(a.saida)), exist_ok=True)
    json.dump(res, open(a.saida, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print("F11E_R156_RECONCILIACAO " + json.dumps({"aprovado": res["aprovado"], "falhas": res["falhas"][:10],
          "tabelas": {t: {k: v[k] for k in ("total", "fonte", "excedente", "excedenteExplicado", "porClasse")}
                      for t, v in res["tabelas"].items()}}, ensure_ascii=False))
    return 0 if res["aprovado"] else 6


if __name__ == "__main__":
    sys.exit(main())
