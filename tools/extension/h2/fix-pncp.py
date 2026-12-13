"""Build the local PNCP update after the Compras repair and matching read-only H2 result checker."""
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
if json.loads(gzip.decompress(payload))["extension"]["document-actions.mjs"] != "d6e5b1176ee3b43a9bed866d7eb1358a5ddc0c54e26c112b156adf5df7841ea1":
    raise ValueError("For the previous PNCP repair use commit ca9e82d. For H2 open reads use pncp-livre.py.")
# Restrict the packaged CLI even if called directly.
marker = ' const success='
assert launcher.count(marker)==1
launcher = launcher.replace(marker, ' check(mode==="resultado"||mode==="local","MODO_INVALIDO");\n'+marker).encode()
fix = (here/"atualizar-pncp.mjs").read_text(encoding="utf8").replace("__SHA__",sha(payload)).replace("__RESULT__",sha(launcher))
files = {"Atualizar.mjs":fix.encode(),"Resultado.mjs":launcher,"h2.gz":payload}
expected = json.loads(gzip.decompress(payload))["extension"]
for name,source in (("document-actions.mjs","hml"),("documents.mjs","hml"),("session.mjs","chrome"),("review.mjs","chrome")):
    script = (root/"extension"/source/name).read_bytes()
    assert sha(script)==expected[name]
    files[name]=script
with zipfile.ZipFile(target,"x") as out:
    for n,b in files.items():
        out.writestr(zipfile.ZipInfo(n),b,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
with zipfile.ZipFile(target) as z:
    assert z.testzip() is None and all(z.read(n)==b for n,b in files.items())
print(target.name,sha(target.read_bytes()))
