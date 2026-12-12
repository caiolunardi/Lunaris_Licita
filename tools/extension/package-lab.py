#!/usr/bin/env python3
"""Build an offline laboratory ZIP; no credentials, production host or deployment."""
import argparse
import hashlib
import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[2]
EXT = ROOT / "extension" / "chrome"
FILES = (
    "manifest.json", "worker.mjs", "protocol.mjs", "session.mjs",
    "popup.html", "popup.css", "popup.mjs",
    "pncp-content.js", "compras-content.js",
    "documents.html", "documents.css", "documents.mjs",
    "review.html", "review.mjs", "target.mjs", "document-actions.mjs",
)

def source_files():
    if {p.name for p in EXT.iterdir()} != set(FILES):
        raise ValueError("Extension inventory changed; review allowlist")
    contents = {}
    for name in sorted(FILES):
        p = EXT / name
        if p.is_symlink() or not p.is_file():
            raise ValueError("Unexpected file type")
        contents[name] = p.read_bytes()
    m = json.loads(contents["manifest.json"])
    if (m["manifest_version"] != 3 or m["host_permissions"] != ["https://licita.local.test/*"]
            or m["permissions"] != ["identity", "storage"] or m.get("externally_connectable")
            or m.get("web_accessible_resources")):
        raise ValueError("Not approved laboratory manifest")
    return contents

def archive(out, contents, flavor, scope):
    out = Path(out).resolve()
    if out == ROOT or ROOT in out.parents:
        raise ValueError("Package output must be outside repository")
    out.mkdir(parents=True, exist_ok=True)
    m = json.loads(contents["manifest.json"])
    name = "lunaris-licita-" + flavor + "-" + m["version"] + ".zip"
    target = out / name
    with zipfile.ZipFile(target, "w") as z:
        for path, data in contents.items():
            info = zipfile.ZipInfo(path, (1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            z.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    digest = hashlib.sha256(target.read_bytes()).hexdigest()
    evidence = {"scope": scope, "version": m["version"], "archive": name,
                "sha256": digest,
                "files": {p: hashlib.sha256(b).hexdigest() for p, b in contents.items()}}
    (out / "SHA256SUMS.txt").write_text(digest + "  " + name + "\n", encoding="utf-8")
    (out / "inventory.json").write_text(json.dumps(evidence, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(evidence))

def build(out):
    archive(out, source_files(), "lab", "LAB_ONLY")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    build(parser.parse_args().out)
