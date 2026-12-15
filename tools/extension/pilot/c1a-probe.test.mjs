import test from "node:test";
import assert from "node:assert/strict";
import {catalogEntries,classify,readBounded} from "./c1a-probe.mjs";
const id="00394452000103-1-026170/2026",url="https://pncp.gov.br/pncp-api/v1/orgaos/00394452000103/compras/2026/26170/arquivos/1";
test("sonda C1A usa catálogo oficial exato e recusa URL alheia",()=>{
 const doc={sequencialDocumento:1,url,statusAtivo:true};
 assert.equal(catalogEntries(id,[doc]).length,1);
 for(const d of [{...doc,url:"https://evil.invalid"},{...doc,url:url+"?x=1"},{...doc,statusAtivo:false},{...doc,url:url.replace("/26170/","/26171/")}])assert.equal(catalogEntries(id,[d]).length,0);
 assert.equal(catalogEntries(id,[doc,doc]).length,0);
});
test("sonda C1A distingue PDF realista, truncamento, formato e limite",async()=>{
 const [entry]=catalogEntries(id,[{sequencialDocumento:1,url}]);
 const response=(s,mime="application/octet-stream")=>new Response(s,{headers:{"content-type":mime}});
 const ok=await classify(id,entry,response("%PDF-1.5\nsynthetic\n%%EOF"));
 assert.equal(ok.result,"PDF");assert.equal(ok.integrityConflict,false);
 const bad=await classify(id,entry,response("%PDF-1.5\ntruncated"));assert.equal(bad.integrityConflict,true);
 assert.equal((await classify(id,entry,response("%PDF-1.5\n%%EOF","text/html"))).integrityConflict,true);
 assert.equal((await classify(id,entry,response("PKarchive"))).result,"NON_PDF");
 await assert.rejects(readBounded(response("abcdef"),5),/TOO_LARGE/);
});
