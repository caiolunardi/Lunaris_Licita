import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pncpId,pncpMessage,reviewMessage,publicStatus,randomSecret} from "../../extension/chrome/protocol.mjs";
import {createController} from "../../extension/chrome/session.mjs";
const id="a".repeat(32),ctl="11222333000144-1-000001/2026",sender={id,url:"https://pncp.gov.br/app/editais/11222333000144/2026/1",frameId:0,tab:{id:1}};
test("R164B: permissões PNCP restritas e nenhum acesso produtivo",()=>{
 const m=JSON.parse(readFileSync("extension/chrome/manifest.json","utf8"));
 assert.deepEqual(m.host_permissions,["https://licita.local.test/*"]);assert.deepEqual(m.permissions,["identity","storage"]);assert.deepEqual(m.content_scripts.filter(s=>s.js.includes("pncp-content.js")),[{matches:["https://pncp.gov.br/app/*"],js:["pncp-content.js"],run_at:"document_idle",all_frames:false}]);
});
test("R164B: identidade canônica e limites",()=>{
 assert.equal(pncpId("11222333000144-1-1/2026"),ctl);
 for(const x of ["11222333000144-2-1/2026","11222333000144-1-0/2026","11222333000144-1-1/1999","https://evil.invalid","11222333000144-1-100000000/2026"])assert.throws(()=>pncpId(x));
});
test("R164B: origem, frame, remetente, esquema e importação",()=>{
 const m={type:"pncp-review",pncpId:ctl};assert.equal(pncpMessage(m,sender,id),true);assert.equal(pncpMessage({type:"pncp-status",pncpIds:[ctl]},sender,id),false);
 for(const s of [{...sender,url:"https://pncp.gov.br.evil.invalid/app/editais"},{...sender,url:"https://pncp.gov.br/api/"},{...sender,frameId:1},{...sender,id:"b".repeat(32)},{...sender,tab:undefined}])assert.equal(pncpMessage(m,s,id),false);
 for(const x of [{...m,companyId:"e2"},{...m,pncpId:"11222333000144-1-2/2026"},{type:"pncp-import",pncpId:ctl},{type:"pncp-open",pncpId:"https://evil.invalid"}])assert.equal(pncpMessage(x,sender,id),false);
});
test("R164B: projeção de status não expõe ID interno ou token",()=>{
 const result=publicStatus({importacaoDisponivel:false,items:[{pncpId:ctl,estado:"VINCULADA",licitacaoId:"private",token:"secret"}]},[ctl]);assert.deepEqual(result,[{pncpId:ctl,estado:"VINCULADA"}]);
 for(const v of [{importacaoDisponivel:true,items:[]},{importacaoDisponivel:false,items:[{pncpId:ctl,estado:"NAO_CADASTRADA"}]},{importacaoDisponivel:false,items:[]}])assert.throws(()=>publicStatus(v,[ctl]));
});
test("R164B: controlador consulta somente IDs e abre URL local validada",async()=>{
 const token=randomSecret(),stored={"licita.session":{token,expires:999999,companyId:"e1"}},requests=[],opened=[];
 const chrome={runtime:{id,getURL:p=>"chrome-extension://"+id+"/"+p},storage:{session:{setAccessLevel:async()=>{},get:async()=>stored,remove:async k=>delete stored[k]}},tabs:{create:async o=>opened.push(o.url)}};
 const fetchFn=async(url,o)=>{requests.push({url,o});assert.equal(o.headers.authorization,"Bearer "+token);if(url.endsWith("/me"))return Response.json({companyId:"e1",userId:"u1",role:"OPERADOR"});return Response.json({importacaoDisponivel:false,items:[{pncpId:ctl,estado:"VINCULADA",licitacaoId:"private"}]});};
 const dispatch=createController({chrome,fetchFn,now:()=>1});
 const privateSender={...sender,url:chrome.runtime.getURL("review.html")+"?"+new URLSearchParams({pncpId:ctl})};
 assert.deepEqual(await dispatch({type:"pncp-review",pncpId:ctl},sender),{ok:true});assert.equal(requests.length,0);assert.equal(opened.shift(),privateSender.url);
 assert.equal((await dispatch({type:"pncp-status",pncpIds:[ctl]},sender)).error,"forbidden");
 const r=await dispatch({type:"pncp-status",pncpIds:[ctl]},privateSender);assert.deepEqual(r,{ok:true,items:[{pncpId:ctl,estado:"VINCULADA"}]});
 assert.deepEqual(JSON.parse(requests[0].o.body),{pncpIds:[ctl]});
 assert.deepEqual(await dispatch({type:"pncp-open",pncpId:ctl},privateSender),{ok:true,opened:true});
 const u=new URL(opened[0]);assert.equal(u.origin,"https://licita.local.test");assert.equal(u.pathname,"/extensao/receber");assert.equal(u.searchParams.get("companyId"),"e1");assert.equal(u.searchParams.get("pncpId"),ctl);assert.ok(!u.href.includes(token));
 assert.equal((await dispatch({type:"pncp-open",pncpId:"https://evil.invalid"},sender)).error,"forbidden");assert.equal(opened.length,1);
});
test("R164B: sem sessão, navegação pública neutra sem consulta",async()=>{
 const opened=[];const chrome={runtime:{id,getURL:p=>"chrome-extension://"+id+"/"+p},tabs:{create:async x=>opened.push(x.url)},storage:{session:{setAccessLevel:async()=>{},get:async()=>({}),remove:async()=>{}}}};
 const d=createController({chrome,fetchFn:async()=>assert.fail("unexpected fetch")});
 assert.deepEqual(await d({type:"pncp-review",pncpId:ctl},sender),{ok:true});assert.equal(opened.length,1);
 const review={...sender,url:opened[0]};assert.equal((await d({type:"pncp-status",pncpIds:[ctl]},review)).error,"unauthorized");
 assert.equal((await d({type:"pncp-open",pncpId:ctl},sender)).error,"forbidden");
});
