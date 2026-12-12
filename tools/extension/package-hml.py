#!/usr/bin/env python3
"""Deterministic, unpacked Chrome build for isolated H1/H2 checks only."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import runpy

lab = runpy.run_path(str(Path(__file__).with_name("package-lab.py")))
root = lab["ROOT"]
overlay = root / "extension" / "hml"
api = "https://licita-ext-api-hml.lunaris.dev.br"
auth = "https://licita-ext-auth-hml.lunaris.dev.br"

def build(out):
    files = lab["source_files"]()
    for name in ("documents.html", "documents.mjs", "target.mjs", "document-actions.mjs"):
        source = overlay / name
        if source.is_symlink() or not source.is_file():
            raise ValueError(name)
        files[name] = source.read_bytes()
    key = (overlay / "public-key.b64").read_text("ascii").strip()
    digest = hashlib.sha256(base64.b64decode(key, validate=True)).hexdigest()
    client = "".join(chr(97 + int(c, 16)) for c in digest[:32])
    target = files["target.mjs"].decode()
    pin = 'EXTENSION_ID="' + client + '"'
    if (pin not in target or pin not in (root / "web/hml/shared.mjs").read_text()
            or 'AUTH_ORIGIN="' + auth + '"' not in target
            or 'API_ORIGIN="' + api + '"' not in target or "READ_ONLY=true" not in target):
        raise ValueError("Unreviewed HML target")
    m = json.loads(files["manifest.json"])
    m.update(name="Lunaris Licita — Homologação", key=key,
             description="Consulta de contratações e anexos em homologação. Escrita desabilitada.",
             host_permissions=[api + "/*"],
             content_security_policy={"extension_pages":
                "script-src 'self'; object-src 'none'; connect-src " + api + "; base-uri 'none';"})
    m["action"]["default_title"] = "Lunaris Licita · HML"
    files["manifest.json"] = (json.dumps(m, ensure_ascii=False, indent=2) + chr(10)).encode()
    for name, old, new in [
        ("popup.html", "Extensão · laboratório local", "Homologação · Somente consulta"),
        ("popup.html", "Ambiente de laboratório · Escrita documental somente quando autorizada",
         "Dados de teste · Sem escrita no Drive"),
        ("popup.mjs", "Serviço local indisponível", "Homologação indisponível"),
        ("review.html", "Consulta privada — Lunaris Licita", "Consulta privada — Homologação")
    ]:
        if old.encode() not in files[name]:
            raise ValueError("Review HML labels")
        files[name] = files[name].replace(old.encode(), new.encode())
    for data in files.values():
        if any(marker in data for marker in (b"licita.local.test", b"licita.lunaris.dev.br",
                                             b"PRIVATE KEY", b"CF-Access-Client-Secret")):
            raise ValueError("Unexpected HML content")
    lab["archive"](out, files, "hml", "H1_H2_READ_ONLY")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    build(parser.parse_args().out)
