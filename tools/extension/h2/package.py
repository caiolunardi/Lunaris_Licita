"""Profile-free, deterministic ZIP. Use in the original Windows H1 folder."""
import gzip, hashlib, json, subprocess, sys, tempfile, zipfile
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[2]
dest = Path(sys.argv[1]).resolve()
if root in dest.parents or dest.exists() or dest.suffix != ".zip":
    raise ValueError("Choose a new ZIP outside Git")
sha = lambda data: hashlib.sha256(data).hexdigest()
with tempfile.TemporaryDirectory() as tmp:
    kit = Path(tmp)/"kit.zip"
    subprocess.run([sys.executable, here.parent/"h1/windows/package.py", "--out", kit], check=True)
    with zipfile.ZipFile(kit) as archive:
        assert "h1-local.json" not in archive.namelist()
        payload = json.loads(gzip.decompress(archive.read("h1.gz")))
for name in ["tools/extension/h2/"+f+".mjs" for f in ("run","plan","h2.test")]+[
        "web/hml/"+f+".mjs" for f in ("next/h2","next/portals","h1-check","h2-api")]:
    path = root/name
    assert not path.is_symlink() and path.resolve().is_relative_to(root)
    payload["files"][name] = path.read_text(encoding="utf8")
data = gzip.compress(json.dumps(payload,ensure_ascii=False).encode(),mtime=0)
script = (here/"launcher.mjs").read_text(encoding="utf8").replace("__SHA__",sha(data))
files = {"h2.gz":data,"H2.mjs":script.encode(),"Roteiro.html":(here/"Roteiro.html").read_text(encoding="utf8").encode()}
with zipfile.ZipFile(dest,"x") as z:
    for name,content in files.items():
        z.writestr(zipfile.ZipInfo(name),content,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
with zipfile.ZipFile(dest) as z:
    assert z.testzip() is None and all(z.read(n)==v for n,v in files.items())
print(dest.name,sha(dest.read_bytes()))
