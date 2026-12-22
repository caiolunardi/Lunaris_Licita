"""Build 0.9.0 without overwriting the submitted 0.6 package."""
import base64
import hashlib
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import build

src = build.root / "extension/prospect"
out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
with TemporaryDirectory() as tmp:
    build.build(Path(tmp))
    with ZipFile(Path(tmp) / "LICITA_Piloto_Loja.zip") as z:
        files = {name: z.read(name) for name in z.namelist()}

for name in ["panel.html", "panel.css", "panel.mjs", "worker.mjs", "client.mjs", "queue.mjs"]:
    files[name] = (src / name).read_bytes()
manifest = json.loads(files["manifest.json"])
manifest.update(
    version="0.9.0", minimum_chrome_version="116",
    description="Importe editais do PNCP e do Compras.gov.br no Licita. Escolha os arquivos para a pasta da empresa. Requer conta ativa.",
    permissions=["identity", "storage", "sidePanel", "alarms"],
    host_permissions=["https://licita.lunaris.dev.br/*"],
    side_panel={"default_path": "panel.html"},
    content_security_policy={"extension_pages":
        "default-src 'self'; object-src 'none'; base-uri 'none'; connect-src https://licita.lunaris.dev.br"})
for flavour in ("Loja", "Manual"):
    if flavour == "Manual":
        key = (src / "store-public.b64").read_text().strip()
        digest = hashlib.sha256(base64.b64decode(key, validate=True)).hexdigest()
        if ''.join(chr(97+int(c,16)) for c in digest[:32]) != "ogomjlkpncpcecpkpgmkobgaikkflgjp":
            raise ValueError("ID da loja divergente")
        manifest["key"] = key
    files["manifest.json"] = json.dumps(manifest, ensure_ascii=False, indent=2).encode()
    dest = out / ("Lunaris_Licita_0.9.0_" + flavour + ".zip")
    with ZipFile(dest, "w") as z:
        for name, data in sorted(files.items()):
            z.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
    with ZipFile(dest) as z:
        if z.testzip() is not None:
            raise ValueError("ZIP inválido")
    print(dest.name, hashlib.sha256(dest.read_bytes()).hexdigest())
