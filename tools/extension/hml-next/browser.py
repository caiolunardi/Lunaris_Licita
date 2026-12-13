"""Offline Chromium smoke test. External navigation is intercepted, DNS disabled."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit,parse_qs
from zipfile import ZipFile
from playwright.sync_api import sync_playwright

here=Path(__file__).resolve().parent
root=here.parents[2]
cases=json.loads((root/"tests/fixtures/r164d2-public-cases.json").read_text())
api="licita-ext-api-hml.lunaris.dev.br"

def check(pw,phase,base):
    read=phase=="H2"
    expected="cmkpblfelhlaknkgieinkbjehklcbkec" if read else "pjbdiomghcbjofgkhgkelakeibnmnbjp"
    hashes=[]
    for index in ("one","two"):
        out=base/index
        subprocess.run([sys.executable,here/"build.py",phase,"--out",out],check=True,stdout=subprocess.DEVNULL)
        archive,=out.glob("*.zip")
        hashes.append(hashlib.sha256(archive.read_bytes()).hexdigest())
    assert hashes[0]==hashes[1]
    if read:
        assert hashes[0]=="29abef2fa5eee6e35bc324d4a39fe9de987d210e62b4c7ca8a050039e2f926f6"
    ext=base/"extension"
    with ZipFile(archive) as files:
        assert files.testzip() is None
        files.extractall(ext)
    context=pw.chromium.launch_persistent_context(str(base/"profile"),headless=True,
        executable_path=os.getenv("CHROMIUM") or pw.chromium.executable_path,
        args=["--disable-extensions-except="+str(ext),"--load-extension="+str(ext),
              "--disable-background-networking","--disable-component-update","--disable-sync",
              "--no-proxy-server","--host-resolver-rules=MAP * ~NOTFOUND"])
    context.set_default_timeout(6000)
    calls=[]
    company="h0-a" if read else "hml-doc"
    def fake(route):
        url=urlsplit(route.request.url)
        if url.hostname in ["pncp.gov.br","cnetmobile.estaleiro.serpro.gov.br"] and route.request.resource_type=="document":
            body="<main><h1>Teste</h1></main>"
            if url.hostname=="cnetmobile.estaleiro.serpro.gov.br":
                body="""<style>header{height:0;overflow:hidden}header h1{position:absolute;
                clip:rect(0,0,0,0);width:1px;height:1px}</style>
                <header><h1>Compras eletrônicas</h1></header><main>
                <app-cabecalho-compra><div><p class="titulo">Acompanhar Contratação</p></div>
                </app-cabecalho-compra></main>"""
            return route.fulfill(status=200,content_type="text/html; charset=utf-8",body=body)
        if url.path=="/favicon.ico":
            return route.fulfill(status=204)
        calls.append(url.path)
        if url.hostname==api and url.path=="/api/v1/extension/pncp/preview":
            return route.fulfill(json={"importacaoDisponivel":False,"documentImportAvailable":not read,
                "cobertura":{"arquivos":"completa"},"contratacao":{
                "identidade":{"numeroControlePncp":cases[0]["pncpId"]},
                "documentos":[{"sequencialDocumento":n,"titulo":"Teste "+str(n),"ativo":True,
                "urlOficial":"https://pncp.gov.br/pncp-api/v1/orgaos/00396895000125/compras/2026/49/arquivos/"+str(n)}
                for n in (1,2)]}})
        return route.abort()
    context.route("**/*",fake)
    try:
        worker=next(iter(context.service_workers),None) or context.wait_for_event("serviceworker")
        assert worker.evaluate("chrome.runtime.id")==expected
        assert worker.evaluate("chrome.identity.getRedirectURL()")=="https://"+expected+".chromiumapp.org/"
        prefix="chrome-extension://"+expected+"/"
        page=context.new_page()
        page.goto(prefix+"popup.html")
        page.get_by_text("Desconectado.",exact=True).wait_for()
        assert page.locator("#company").input_value()==("" if read else company)
        if read:
            for name in ("pncpId","compraId"):
                def url(c):
                    if name=="compraId":
                        base="https://cnetmobile.estaleiro.serpro.gov.br/comprasnet-web/public/"
                        return base+("compras/acompanhamento-compra?compra=" if c==cases[0] else
                                     "landing?destino=acompanhamento-compra&compra=")+c[name]
                    cnpj,_,rest=c[name].split("-")
                    seq,year=rest.split("/")
                    return f"https://pncp.gov.br/app/editais/{cnpj}/{year}/{int(seq)}"
                for i,item in enumerate(cases):
                    if not i:
                        page.goto(url(item))
                    else:
                        page.evaluate("""u=>{history.pushState({},'',u);
                            document.querySelector('main').innerHTML='<h1>Outro edital</h1>'}""",url(item))
                    button=page.get_by_role("button",name="Consultar no Licita")
                    button.wait_for()
                    assert button.count()==1
                    if name=="compraId":
                        where="main > [data-lunaris-compras]" if i else "main p.titulo + [data-lunaris-compras]"
                        assert page.locator(where).is_visible()
                        assert page.locator("header button").count()==0
                    with context.expect_page() as opened:
                        button.click()
                    review=opened.value
                    review.wait_for_url(prefix+"review.html*")
                    assert parse_qs(urlsplit(review.url).query)=={name:[item[name]]}
                    assert review.locator("#identity").inner_text()==item[name]
                    assert company not in page.locator("body").inner_text()
                    review.close()
            assert not calls,calls
        worker.evaluate("""companyId=>chrome.storage.session.set({'licita.session':
            {token:'x'.repeat(43),expires:Date.now()+60000,companyId}})""",company)
        page.goto(prefix+"documents.html?pncpId="+cases[0]["pncpId"])
        box=page.locator("#list input").first
        box.check()
        assert page.locator("#list input:checked").count()==1
        if read:
            assert page.locator("#import").count()==0
        else:
            assert page.locator("#import").is_enabled()
            for button in ("reconcile","recover-seq","abandon"):
                assert page.locator("#"+button).is_visible()==(phase=="H4")
            page.on("dialog",lambda d:d.dismiss())
            page.locator("#import").click()
        assert calls==["/api/v1/extension/pncp/preview"],calls
        print(phase,"Chromium MV3 OK",hashes[0],flush=True)
    finally:
        context.close()

if __name__=="__main__":
    with TemporaryDirectory() as tmp,sync_playwright() as pw:
        for phase in ("H2","H3","H4"):
            check(pw,phase,Path(tmp)/phase)
