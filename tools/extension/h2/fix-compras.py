"""Build a local one-file update and matching read-only H2 result checker."""
from pathlib import Path
import gzip, hashlib, json, subprocess, sys, tempfile, zipfile
here = Path(__file__).resolve().parent
root = here.parents[2]
target = Path(sys.argv[1]).resolve()
if target.exists() or root in target.parents or target.suffix != ".zip":
    raise ValueError("New zip outside checkout required")
def sha(b):
    return hashlib.sha256(b).hexdigest()
with tempfile.TemporaryDirectory() as tmp:
    source = Path(tmp)/"source.zip"
    subprocess.run([sys.executable,here/"package.py",source],check=True)
    with zipfile.ZipFile(source) as archive:
        payload = archive.read("h2.gz")
        launcher = archive.read("H2.mjs").decode()
inventory = json.loads(gzip.decompress(payload))["extension"]
if sha(json.dumps(inventory,sort_keys=True).encode()) != "95ed3a302ffb26141acd4c3e615c14fbe58c70e3f31c4f7c08777a970831400c":
    raise ValueError("Use commit 2f695b5 for the Compras-only repair, or fix-pncp.py for the following update.")
# Restrict the packaged CLI even if called directly.
marker = ' const success='
assert launcher.count(marker)==1
launcher = launcher.replace(marker, ' check(mode==="resultado"||mode==="local","MODO_INVALIDO");\n'+marker).encode()
fix = (here/"atualizar.mjs").read_text(encoding="utf8").replace("__SHA__",sha(payload)).replace("__RESULT__",sha(launcher))
name = "compras-content.js"
script = (root/"extension/chrome"/name).read_bytes()
assert sha(script)==json.loads(gzip.decompress(payload))["extension"][name]
files = {"Atualizar.mjs":fix.encode(),"Resultado.mjs":launcher,"h2.gz":payload,name:script}
with zipfile.ZipFile(target,"x") as out:
    for n,b in files.items():
        out.writestr(zipfile.ZipInfo(n),b,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
with zipfile.ZipFile(target) as z:
    assert z.testzip() is None and all(z.read(n)==b for n,b in files.items())
print(target.name,sha(target.read_bytes()))
