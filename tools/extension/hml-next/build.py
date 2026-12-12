"""Generate isolated review candidates. No publication, network or secrets."""
import argparse,base64,hashlib,json,runpy
from pathlib import Path

here=Path(__file__).resolve().parent
lab=runpy.run_path(str(here.parent/"package-lab.py"))
root=lab["ROOT"]
def build(phase,out):
    if phase=="H2":
        return runpy.run_path(str(here.parent/"package-hml.py"))["build"](out)
    if phase not in ("H3","H4"):
        raise ValueError("Unexpected stage")
    files=lab["source_files"]()
    def edit(name,old,new):
        if files[name].count(old.encode())!=1:
            raise ValueError("Review overlay in "+name)
        files[name]=files[name].replace(old.encode(),new.encode())
    key=(here/"documents-public.b64").read_text().strip()
    client="".join(chr(97+int(c,16)) for c in hashlib.sha256(base64.b64decode(key,validate=True)).hexdigest()[:32])
    if 'clientId="'+client+'"' not in (root/"web/hml/next/documents.mjs").read_text(encoding="utf-8"):
        raise ValueError("Wrong callback")
    api="https://licita-ext-api-hml.lunaris.dev.br"
    auth="https://licita-ext-auth-hml.lunaris.dev.br"
    files["target.mjs"]=(f'export const EXTENSION_ID="{client}",READ_ONLY=false,AUTH_ORIGIN="{auth}",API_ORIGIN="{api}";\n').encode()
    manifest=json.loads(files["manifest.json"])
    manifest.update(name="Lunaris Licita · "+phase+" · Drive de teste",key=key,
                    version="0.5.11" if phase=="H3" else "0.5.12",
                    description="Homologação isolada de anexos públicos no Drive de teste.",
                    host_permissions=[api+"/*"],content_security_policy={"extension_pages":
                    "script-src 'self'; object-src 'none'; connect-src "+api+"; base-uri 'none';"})
    manifest["action"]["default_title"]="Licita · "+phase+" · Teste"
    files["manifest.json"]=(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n").encode()
    edit("protocol.mjs",'READ_ONLY&&redirect!==','redirect!==')
    edit("protocol.mjs",'typeof companyId!=="string"','companyId!=="hml-doc"')
    blocked=["pncp-open","compras-open"]
    if phase=="H3":
        blocked.extend(["documents-reconcile","documents-pending","documents-abandon"])
    edit("session.mjs",'''if(READ_ONLY&&(chrome.runtime.id!==EXTENSION_ID||
    (typeof m?.type==="string"&&m.type.startsWith("documents-")&&m.type!=="documents-list")))''',
         'if(chrome.runtime.id!==EXTENSION_ID||'+json.dumps(blocked)+'.includes(m?.type))')
    edit("review.html",'id="open"','id="open" hidden')
    edit("review.html","Consulta privada — Lunaris Licita</h1>","Homologação · "+phase+"</h1>")
    edit("popup.html","Extensão · laboratório local","Homologação · "+phase)
    edit("popup.html",'id="company"','id="company" value="hml-doc" readonly')
    edit("popup.html","Ambiente de laboratório · Escrita documental somente quando autorizada","Dados fictícios · Drive exclusivo de teste")
    edit("popup.mjs","Serviço local indisponível","Homologação indisponível")
    edit("documents.html","Documentos da contratação",phase+" · Anexos para o Drive de teste")
    edit("documents.mjs","para a pasta da licitação?","para o Drive exclusivo de teste?")
    edit("documents.mjs","resultado não confirmado. Use Consultar resultado antes de tentar recuperar.",
         "a operação pode continuar por até 2 minutos. Use Consultar resultado antes de repetir.")
    if phase=="H3":
        for button in ("reconcile","recover-seq","abandon"):
            edit("documents.html",'id="'+button+'"','id="'+button+'" hidden')
        edit("documents.html","Recuperar uma pendência pode reenviar os mesmos bytes com o mesmo identificador.",
             "Se houver dúvida, consulte o resultado e pare. Recuperação disponível na H4.")
    for data in files.values():
        if any(x in data for x in (b"licita.local.test",b"licita.lunaris.dev.br",b"PRIVATE KEY",b"CF-Access-Client-Secret")):
            raise ValueError("Unexpected content")
    lab["archive"](out,files,phase.lower(),"REVIEW_ONLY_"+phase)
if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("phase",choices=["H2","H3","H4"])
    parser.add_argument("--out",required=True)
    args=parser.parse_args()
    build(args.phase,args.out)
