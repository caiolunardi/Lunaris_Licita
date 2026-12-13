"""Build a profile-free, single-file follow-up for the installed H1 kit."""
import base64
import hashlib
from pathlib import Path
import subprocess
import sys
import tempfile
from zipfile import ZipFile

here = Path(__file__).resolve().parent
dest = Path(sys.argv[1]).resolve()
if dest.exists() or here.parents[3] in dest.parents or dest.suffix != ".mjs":
    raise ValueError("Choose a new .mjs outside the checkout")
with tempfile.TemporaryDirectory() as tmp:
    kit = Path(tmp)/"kit.zip"
    subprocess.run([sys.executable, here/"package.py", "--out", kit], check=True)
    with ZipFile(kit) as archive:
        assert "h1-local.json" not in archive.namelist()
        source = archive.read("iniciar.mjs").decode()
        bundle = base64.b64encode(archive.read("h1.gz")).decode()


def edit(old, new):
    global source
    if source.count(old) != 1:
        raise ValueError("Review launcher changes")
    source = source.replace(old, new)


edit('const folder=dirname(fileURLToPath(import.meta.url));', 'const folder=process.cwd();')
edit(next(x for x in source.splitlines() if x.startswith("const modes=")),
     'const modes={local:"local",corrigir:"corrigir-origem",resultado:"resultado-origem"};')
edit('const data=read("h1.gz");', 'const data=Buffer.from("'+bundle+'","base64");')
edit(' const success={verificar:', ' const success={corrigir:"H1_ORIGEM_PRONTA",verificar:')
edit('  events.push(clean);','''  if(mode==="corrigir"&&clean.etapa==="H1_PUBLICADO"&&clean.componente==="auth"&&/^[a-f0-9]{64}$/.test(clean.sha256)){
   writeFileSync(join(folder,"H1-origem-recibo.json"),JSON.stringify({sha256:clean.sha256}),{flag:"wx"});
  }
  events.push(clean);''')
edit('  await remote();','''  if(mode==="corrigir"&&readdirSync(folder).includes("H1-origem-recibo.json"))throw Error("JA_PUBLICADO");
  if(mode==="resultado")writeFileSync(join(tmp,"origem.json"),read("H1-origem-recibo.json"));
  await remote();''')
edit('({MODO:', '({JA_PUBLICADO:"Recibo existente. Use resultado.",MODO:')
dest.write_bytes(source.encode())
print(dest.name, hashlib.sha256(dest.read_bytes()).hexdigest())
