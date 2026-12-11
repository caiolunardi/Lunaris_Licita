#!/usr/bin/env python3
"""HF01 read-only diagnostic of a LOCAL restored SQLite copy (not a live D1).
Only aggregate counts, no IDs, content, credentials or Drive calls.
Does not classify every anomaly as a defect or authorize remediation.
"""
import argparse
import json
from pathlib import Path
import sqlite3

def inspect(path):
    path = Path(path).resolve(strict=True)
    if not path.is_file():
        raise ValueError("Expected existing SQLite file")
    with sqlite3.connect(path.as_uri() + "?mode=ro", uri=True) as db:
        db.execute("PRAGMA query_only=ON")
        db.execute("BEGIN")
        integrity = [r[0] for r in db.execute("PRAGMA integrity_check")]
        if integrity != ["ok"]:
            raise ValueError("SQLite integrity check failed")
        fk = sum(1 for _ in db.execute("PRAGMA foreign_key_check"))
        queries = {
            "f8_completed_version_operations": """
                SELECT count(*) FROM operacoes WHERE tipo='NOVA_VERSAO_DOCUMENTO' AND estado='CONCLUIDA'""",
            "versions_beyond_current_pointer": """
                SELECT count(*) FROM documento_versoes v
                JOIN documentos d ON d.id=v.documento_id AND d.empresa_id=v.empresa_id
                JOIN documento_versoes c ON c.id=d.versao_corrente_id AND c.documento_id=d.id AND c.empresa_id=d.empresa_id
                JOIN operacoes o ON o.id=v.operacao_id AND o.empresa_id=v.empresa_id
                WHERE o.tipo='NOVA_VERSAO_DOCUMENTO' AND o.estado='CONCLUIDA'
                AND v.numero_versao>c.numero_versao
                AND EXISTS(SELECT 1 FROM documento_localizacoes l WHERE l.versao_id=v.id AND l.empresa_id=v.empresa_id AND l.provedor='DRIVE')""",
            "completed_version_operations_missing_version": """
                SELECT count(*) FROM operacoes o WHERE o.tipo='NOVA_VERSAO_DOCUMENTO' AND o.estado='CONCLUIDA'
                AND NOT EXISTS(SELECT 1 FROM documento_versoes v WHERE v.operacao_id=o.id AND v.empresa_id=o.empresa_id)""",
            "drive_versions_without_verified_matching_location": """
                SELECT count(*) FROM documento_versoes v
                JOIN operacoes o ON o.id=v.operacao_id AND o.empresa_id=v.empresa_id
                WHERE o.tipo='NOVA_VERSAO_DOCUMENTO' AND o.estado='CONCLUIDA'
                AND EXISTS(SELECT 1 FROM documento_localizacoes l WHERE l.versao_id=v.id AND l.empresa_id=v.empresa_id AND l.provedor='DRIVE')
                AND NOT EXISTS(SELECT 1 FROM documento_localizacoes l WHERE l.versao_id=v.id AND l.empresa_id=v.empresa_id
                AND l.provedor='DRIVE' AND l.status='VERIFICADO' AND l.hash_verificado=v.sha256 AND l.tamanho_verificado=v.tamanho_bytes
                AND l.operacao_id=o.id AND v.estado_integridade='VERIFICADO')""",
            "version_operations_without_current_pointer": """
                SELECT count(*) FROM documento_versoes v JOIN documentos d ON d.id=v.documento_id AND d.empresa_id=v.empresa_id
                JOIN operacoes o ON o.id=v.operacao_id AND o.empresa_id=v.empresa_id
                WHERE o.tipo='NOVA_VERSAO_DOCUMENTO' AND o.estado='CONCLUIDA' AND d.versao_corrente_id IS NULL"""
        }
        counts = {k: db.execute(q).fetchone()[0] for k,q in queries.items()}
        return {"scope":"LOCAL_RESTORED_SQLITE_READ_ONLY","integrity_check":"ok","foreign_key_violations":fk,
                "counts":counts,"remote_inspected":False,"drive_inspected":False,"repair_authorized":False,
                "note":"Indicators for manual review only. A zero count does not establish Drive integrity or absence of historical failures."}
if __name__ == "__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("sqlite_copy")
    a=p.parse_args()
    print(json.dumps(inspect(a.sqlite_copy),indent=2))
