"""Create the private H1 distribution or a profile-free CI fixture outside Git."""
from pathlib import Path
import argparse, gzip, hashlib, json, subprocess, sys, tempfile, zipfile

here = Path(__file__).resolve().parent
root = here.parents[3]
sha = lambda b: hashlib.sha256(b).hexdigest()
args = argparse.ArgumentParser()
args.add_argument("--out", type=Path, required=True)
args.add_argument("--profile", type=Path)
cfg = args.parse_args()
dest = cfg.out.resolve()
if dest == root or root in dest.parents or dest.exists():
    raise ValueError("Choose a new output path outside Git")
contents = {}
if cfg.profile:
    profile = json.loads(cfg.profile.read_bytes())
    data = json.dumps(profile, separators=(",", ":")).encode()
    if sha(data) != "df979fd368940caae198a3eb3bd040af5e669cb814016df3d10061e83af9a56e":
        raise ValueError("Unexpected profile")
    contents["h1-local.json"] = data
with tempfile.TemporaryDirectory() as tmp:
    subprocess.run([sys.executable, str(root/"tools/extension/package-hml.py"), "--out", tmp],
                   check=True, stdout=subprocess.DEVNULL)
    archive = Path(tmp)/"lunaris-licita-hml-0.5.10.zip"
    with zipfile.ZipFile(archive) as browser:
        extension = {n: browser.read(n) for n in browser.namelist()}
    if len(extension) != 16 or any(Path(n).name != n for n in extension):
        raise ValueError("Unexpected extension")
    if cfg.profile and sha(archive.read_bytes()) != "0b0124c81352cbab8a0785e50d2ee7990123a9ea9c982591e1be4f6c4dc5a02a":
        raise ValueError("Unexpected HML ZIP")
contents.update({"extensao/"+n: data for n, data in extension.items()})
# The project can contain unrelated tooling alongside the runtime. Ship
# only reviewed inputs, with the same content on LF and CRLF checkouts.
inventory = json.loads((here/"runtime.json").read_text(encoding="utf-8"))
files = {}
for name, digest in inventory.items():
    path = root/name
    if (not name.startswith(("web/", "tools/extension/", "migrations/")) or
            path.is_symlink() or not path.is_file() or root not in path.resolve().parents):
        raise ValueError("Invalid runtime file: "+name)
    text = path.read_text(encoding="utf-8")
    if sha(text.encode()) != digest:
        raise ValueError("Review changed input: "+name)
    files[name] = text
if len(files) != 65:
    raise ValueError("Review changed runtime inventory")
payload = {"files": files, "extension": {n:sha(data) for n,data in extension.items()}}
contents["h1.gz"] = gzip.compress(json.dumps(payload,ensure_ascii=False).encode(),mtime=0)
for name in ["ABRIR.cmd","GUIA.txt","iniciar.mjs","painel.mjs"]:
    text = (here/name).read_text(encoding="utf-8").replace("__DIGEST__",sha(contents["h1.gz"]))
    if name.endswith((".cmd",".txt")):
        text = text.replace("\n","\r\n")
    contents[name] = text.encode()
contents["SHA256SUMS.txt"] = "".join(sha(data)+"  "+n+"\n" for n,data in sorted(contents.items())).encode()
with zipfile.ZipFile(dest,"x") as out:
    for name,data in sorted(contents.items()):
        out.writestr(zipfile.ZipInfo(name),data,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
with zipfile.ZipFile(dest) as archive:
    assert archive.testzip() is None and all(archive.read(n)==data for n,data in contents.items())
print(len(contents),sha(dest.read_bytes()))
