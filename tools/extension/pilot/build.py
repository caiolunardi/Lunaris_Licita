"""Generate a sideload and a separate store draft from audited static files."""
import hashlib, json, base64, struct, zlib, zipfile, sys
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[2]
src = root / "extension/chrome"


def icon(size):
    # Geometric L in the Licita palette, RGBA.
    def chunk(key, data):
        return struct.pack(">I", len(data)) + key + data + struct.pack(">I", zlib.crc32(key + data))

    def pixel(x, y):
        u, v = (x + .5) / size, (y + .5) / size
        if max(0, abs(u-.5)-.28)**2 + max(0, abs(v-.5)-.28)**2 > .22**2:
            return bytes(4)
        if .31 < u < .46 and .2 < v < .78 or .31 < u < .73 and .64 < v < .78:
            return bytes([255]*4)
        return bytes([23, 59, 104, 255])

    raw = b"".join(b"\0" + b"".join(pixel(x, y) for x in range(size)) for y in range(size))
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">2I5B", size, size, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def build(out):
    out.mkdir(parents=True, exist_ok=True)
    files = {"worker.mjs": (root / "extension/pilot/worker.mjs").read_bytes()}
    for name in ("pncp-content.js", "compras-content.js"):
        data = (src / name).read_text(encoding="utf-8")
        assert data.count("Consultar no Licita") == 1
        files[name] = data.replace("Consultar no Licita", "Importar no Licita").encode()
    proto = (src / "protocol.mjs").read_text(encoding="utf-8")
    parts = [proto[proto.index(a):proto.index(b)] for a,b in [
        ("export function pncpId(", "export function publicStatus("),
        ("export const COMPRAS_ORIGIN=", "// Private review")]]
    files["portal.mjs"] = ('const fail=code=>new Error(code);\n' + ''.join(parts)).encode()
    icons = {str(i): f"icon{i}.png" for i in (16, 32, 48, 128)}
    files.update({name: icon(int(n)) for n, name in icons.items()})
    manifest = dict(manifest_version=3, name="Lunaris Licita", version="0.6.0",
                    description="Abra o edital do PNCP ou do Compras.gov.br no Licita e escolha os PDFs para o Drive da empresa. Requer conta ativa.",
                    icons=icons, action={"default_title": "Abrir Lunaris Licita"},
                    background={"service_worker":"worker.mjs","type":"module"},
                    content_scripts=json.loads((src / "manifest.json").read_text())["content_scripts"])
    for flavour in ("Loja", "Brave"):
        if flavour == "Brave":
            manifest["key"] = (here.parent / "hml-next/documents-public.b64").read_text().strip()
            digest = hashlib.sha256(base64.b64decode(manifest["key"])).hexdigest()
            assert ''.join(chr(97+int(c,16)) for c in digest[:32]) == "pjbdiomghcbjofgkhgkelakeibnmnbjp"
        files["manifest.json"] = json.dumps(manifest, ensure_ascii=False, indent=2).encode()
        dest = out / ("LICITA_Piloto_" + flavour + ".zip")
        with zipfile.ZipFile(dest, "w") as z:
            for name, data in sorted(files.items()):
                z.writestr(zipfile.ZipInfo(name), data, compress_type=zipfile.ZIP_DEFLATED)
        with zipfile.ZipFile(dest) as z:
            assert z.testzip() is None
        print(dest.name, hashlib.sha256(dest.read_bytes()).hexdigest())


if __name__ == "__main__":
    build(Path(sys.argv[1]))
