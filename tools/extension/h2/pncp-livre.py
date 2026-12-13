"""H2 read-only PNCP update. No Access or D1 profile in the archive."""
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
        guide = archive.read("Roteiro.html")
marker = ' const success='
assert launcher.count(marker)==1
guard = """ check(["local","ampliar","resultado"].includes(mode),"MODO_INVALIDO");
 if(mode==="resultado")check(lstatSync(join(folder,"H2-pncp.json")).isFile(),"SEM_RECIBO_PNCP");
"""
launcher = launcher.replace(marker,guard+marker).encode()
fix = (here/"atualizar-livre.mjs").read_text(encoding="utf8").replace("__SHA__",sha(payload)).replace("__RESULT__",sha(launcher))
name = "document-actions.mjs"
script = (root/"extension/hml"/name).read_bytes()
assert sha(script)==json.loads(gzip.decompress(payload))["extension"][name]
files = {"Atualizar.mjs":fix.encode(),"PNCP.mjs":launcher,"h2.gz":payload,name:script,"Roteiro.html":guide}
with zipfile.ZipFile(target,"x") as out:
    for n,b in files.items():
        out.writestr(zipfile.ZipInfo(n),b,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
with zipfile.ZipFile(target) as z:
    assert z.testzip() is None and all(z.read(n)==b for n,b in files.items())
print(target.name,sha(target.read_bytes()))
