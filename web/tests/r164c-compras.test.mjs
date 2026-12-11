import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compraId,compraFromUrl,comprasMessage,publicCompra,randomSecret} from "../../extension/chrome/protocol.mjs";
import {createController} from "../../extension/chrome/session.mjs";
import {parseCompraId} from "../src/extension/compras.mjs";
const id="a".repeat(32),buy="11320505003142026",ctl="11222333000144-1-000001/2026",list="https://cnetmobile.estaleiro.serpro.gov.br/comprasnet-web/public/compras",detail=list+"/acompanhamento-compra?compra="+buy;
const sender={id,url:detail,frameId:0,tab:{id:1}};
test("R164C: manifesto limita integração à superfície pública e sem novas permissões privilegiadas",()=>{
 const m=JSON.parse(readFileSync("extension/chrome/manifest.json","utf8"));
 assert.deepEqual(m.permissions,["identity","storage"]);assert.deepEqual(m.host_permissions,["https://licita.local.test/*"]);
 assert.deepEqual(m.content_scripts,[{matches:["https://pncp.gov.br/app/*"],js:["pncp-content.js"],run_at:"document_idle",all_frames:false},{matches:["https://cnetmobile.estaleiro.serpro.gov.br/comprasnet-web/public/compras*","https://cnetmobile.estaleiro.serpro.gov.br/comprasnet-web/public/landing*"],js:["compras-content.js"],run_at:"document_idle",all_frames:false}]);
 assert.equal(m.externally_connectable,undefined);
});
test("R164C: paridade da identidade Compras no cliente e backend; não é identidade PNCP",()=>{
 assert.equal(compraId(buy),buy);assert.deepEqual(parseCompraId(buy),{compraId:buy,uasg:"113205",modalidade:5,numero:314,ano:2026});assert.equal(compraFromUrl(detail),buy);
 for(const v of [ctl,Number(buy),"00000005003142026","11320500003142026","11320505000002026","11320505003141999",buy+"0"," "+buy]){assert.throws(()=>compraId(v));assert.throws(()=>parseCompraId(v));}
 for(const u of [detail+"&compra="+buy,detail+"&x=y",detail+"#hash",detail.replace("serpro.gov.br","serpro.gov.br.evil.invalid"),detail.replace("https:","http:"),list+"/outra?compra="+buy])assert.equal(compraFromUrl(u),null);
});
test("R164C: origem, frame, compra da rota, mensagens de escrita e campos extras",()=>{
 const m={type:"compras-review",compraId:buy};assert.ok(comprasMessage(m,sender,id));assert.equal(comprasMessage(m,{...sender,url:list},id),false);assert.equal(comprasMessage({type:"compras-status",compraId:buy},sender,id),false);
 for(const s of [{...sender,frameId:1},{...sender,id:"b".repeat(32)},{...sender,url:list+"/privado"},{...sender,url:detail.replace(buy,"11320505003152026")},{...sender,url:detail.replace("serpro.gov.br","serpro.gov.br.evil.invalid")}])assert.equal(comprasMessage(m,s,id),false);
 for(const m2 of [{...m,companyId:"e2"},{...m,pncpId:ctl},{...m,type:"documents-import"},{...m,type:"compras-import"},{...m,compraId:"https://evil.invalid"}])assert.equal(comprasMessage(m2,sender,id),false);
});
test("R164C: projeção mínima e falha fechada",()=>{
 const good={compraId:buy,pncpId:ctl,estado:"VINCULADA",importacaoDisponivel:false,licitacaoId:"secret",token:"secret"};
 assert.deepEqual(publicCompra(good,buy),{compraId:buy,pncpId:ctl,estado:"VINCULADA"});
 assert.deepEqual(publicCompra({compraId:buy,estado:"IDENTIDADE_NAO_CONFIRMADA",importacaoDisponivel:false},buy),{compraId:buy,estado:"IDENTIDADE_NAO_CONFIRMADA"});
 for(const x of [{...good,compraId:"other"},{...good,importacaoDisponivel:true},{...good,estado:"IDENTIDADE_NAO_CONFIRMADA"},{...good,pncpId:"https://evil.invalid"}])assert.throws(()=>publicCompra(x,buy));
});
test("R164C: controller resolve sempre no servidor e abre apenas destinos internos",async()=>{
 const token=randomSecret(),stored={"licita.session":{token,expires:999999,companyId:"e1"}},opened=[],calls=[];let confirmed=true;
 const chrome={runtime:{id,getURL:p=>"chrome-extension://"+id+"/"+p},storage:{session:{setAccessLevel:async()=>{},get:async()=>stored,remove:async k=>delete stored[k]}},tabs:{create:async o=>opened.push(o.url)}};
 const fetchFn=async(url,o)=>{calls.push(url);assert.equal(o.headers.authorization,"Bearer "+token);if(url.endsWith("/me"))return Response.json({companyId:"e1",userId:"u1",role:"OPERADOR"});assert.equal(url,"https://licita.local.test/api/v1/extension/compras/resolve");assert.deepEqual(JSON.parse(o.body),{compraId:buy});return Response.json(confirmed?{compraId:buy,pncpId:ctl,estado:"VINCULADA",importacaoDisponivel:false,licitacaoId:"secret"}:{compraId:buy,estado:"IDENTIDADE_NAO_CONFIRMADA",importacaoDisponivel:false});};
 const d=createController({chrome,fetchFn,now:()=>1});
 const review={...sender,url:chrome.runtime.getURL("review.html")+"?"+new URLSearchParams({compraId:buy})};
 assert.deepEqual(await d({type:"compras-review",compraId:buy},sender),{ok:true});assert.equal(calls.length,0);assert.equal(opened.shift(),review.url);
 assert.deepEqual(await d({type:"compras-status",compraId:buy},review),{ok:true,compra:{compraId:buy,pncpId:ctl,estado:"VINCULADA"}});
 assert.equal((await d({type:"compras-open",compraId:buy},review)).opened,true);
 const u=new URL(opened[0]);assert.equal(u.origin,"https://licita.local.test");assert.equal(u.pathname,"/extensao/receber");assert.equal(u.searchParams.get("pncpId"),ctl);assert.equal(u.searchParams.get("companyId"),"e1");assert.ok(!u.href.includes(token));
 assert.equal((await d({type:"compras-documents",compraId:buy},review)).opened,true);
 assert.equal(opened[1],"chrome-extension://"+id+"/documents.html?"+new URLSearchParams({pncpId:ctl}));
 confirmed=false;assert.equal((await d({type:"compras-documents",compraId:buy},review)).compra.estado,"IDENTIDADE_NAO_CONFIRMADA");assert.equal(opened.length,2);assert.equal(calls.filter(x=>x.endsWith("/resolve")).length,4);
});
