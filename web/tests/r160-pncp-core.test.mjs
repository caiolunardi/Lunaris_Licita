// R160 — núcleo PNCP: testes OFFLINE com fixtures públicas históricas do Órbita (capturadas em
// 01/08/2026; não provam disponibilidade atual da fonte — ver tools/pncp/verificar-api.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {webcrypto} from "node:crypto";
import {parseControlNumber,canonicalIdentity,identityKey,assertOfficialUrl,urlContractDetail,urlContractItems,
 urlTextSearch,urlOpenProposals,rejectArbitraryUrl,createPncpClient,PncpError,normalizeContract,decimalToCents,
 decimalToMil,dateFromSource,classifyParticipation,matchesTerm,parseTerms,orderBySpecificity,evaluateMatch,
 isLowSpecificity,parseTextSearchEnvelope,discoverByText,discover,listOpenProposals,fetchContract,
 createMemoryPncpCache,textSearchEnabled} from "../src/pncp/index.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const FX="web/tests/fixtures/pncp/";
const read=(c,f)=>existsSync(FX+c+"/"+f)?readFileSync(FX+c+"/"+f,"utf8"):null;
const CASES=["caso-00394700-2025-000163","caso-27174101-2025-000064","caso-43465459-2025-000782","caso-80881915-2026-000044-fechada"];
const json=(body,status=200,headers={})=>new Response(typeof body==="string"?body:JSON.stringify(body),
 {status,headers:{"content-type":"application/json",...headers}});
const noSleep={sleep:async()=>{}};

test("identidade canônica: numeroControlePNCP e trinca coerentes; divergência e lixo recusados",()=>{
 const id=parseControlNumber("27174101000135-1-000064/2025");
 assert.deepEqual(id,{cnpj:"27174101000135",sequencial:64,ano:2025,numeroControlePncp:"27174101000135-1-000064/2025"});
 assert.equal(identityKey(canonicalIdentity({cnpj:"27.174.101/0001-35",ano:2025,sequencial:64})),identityKey(id));
 assert.throws(()=>canonicalIdentity({cnpj:"27174101000135",ano:2025,sequencial:65,numeroControlePncp:"27174101000135-1-000064/2025"}),
  e=>e.codigo==="identidade_externa_ausente");
 for(const bad of ["","123","27174101000135-1-000064/25","https://pncp.gov.br/x","27174101000135-1-0/2025"])
  assert.throws(()=>parseControlNumber(bad),PncpError,bad);
});
test("URLs: só HTTPS no host oficial e caminhos da allowlist (SSRF)",()=>{
 assert.equal(urlContractDetail({cnpj:"27174101000135",ano:2025,sequencial:64}).url,
  "https://pncp.gov.br/api/consulta/v1/orgaos/27174101000135/compras/2025/64");
 assert.match(urlContractItems({cnpj:"27174101000135",ano:2025,sequencial:64},2).url,/itens\?pagina=2&tamanhoPagina=50$/);
 for(const u of ["http://pncp.gov.br/api/consulta/v1/x","https://pncp.gov.br.evil.com/api/consulta/v1/x",
  "https://pncp.gov.br:8443/api/consulta/v1/x","https://u:p@pncp.gov.br/api/consulta/v1/x",
  "https://pncp.gov.br/app/editais","https://pncp.gov.br/api/consulta/v1/../../etc","https://169.254.169.254/latest",
  "file:///etc/passwd"])
  assert.throws(()=>assertOfficialUrl(u),e=>e.codigo==="ssrf_bloqueado",u);
 assert.throws(()=>assertOfficialUrl("https://pncp.gov.br/api/consulta/v1/x",{search:true}),e=>e.codigo==="ssrf_bloqueado");
 assert.throws(()=>urlTextSearch({q:"https://evil.example"}),e=>e.codigo==="ssrf_bloqueado");
 assert.throws(()=>rejectArbitraryUrl("javascript:alert(1)"),e=>e.codigo==="ssrf_bloqueado");
 assert.throws(()=>urlOpenProposals({dataFinal:"2026-12-01"}),e=>e.codigo==="payload_invalido");
 assert.throws(()=>urlContractItems({cnpj:"27174101000135",ano:2025,sequencial:64},1,5),e=>e.codigo==="paginacao_inconsistente");
 assert.match(urlTextSearch({q:" ar  condicionado ",modalidades:"6,8",ufs:"SP"}).url,/q=ar\+condicionado.*modalidades=6%2C8&ufs=SP$/);
});
test("decimais exatos: centavos e milésimos sem arredondar; datas preservam o bruto",()=>{
 assert.equal(decimalToCents("386.67"),38667);assert.equal(decimalToCents("1366"),136600);
 assert.equal(decimalToCents("0.005"),null,"perderia precisão");assert.equal(decimalToMil("2.5"),2500);
 assert.equal(decimalToMil("0.0001"),null);assert.equal(decimalToCents("1e3"),null);
 assert.deepEqual(dateFromSource("2026-08-04T08:00:00"),{bruto:"2026-08-04T08:00:00",iso:"2026-08-04T08:00:00-03:00",timezoneFonte:"america_sao_paulo_documentado"});
 assert.equal(dateFromSource("ontem").iso,null);
});
test("participação: grupo/lote nunca vira lote integral; vários itens sem grupo pedem conferência",()=>{
 assert.equal(classifyParticipation([]).regra,"nao_aplicavel");
 assert.equal(classifyParticipation([{numeroItem:1}]).regra,"nao_aplicavel");
 const a=classifyParticipation([{numeroItem:1},{numeroItem:2}]);assert.equal(a.regra,"nao_confirmada");assert.equal(a.avisos[0].exigeRevisaoHumana,true);
 const b=classifyParticipation([{numeroItem:1,numeroGrupo:3},{numeroItem:2,numeroGrupo:3}]);
 assert.equal(b.regra,"nao_confirmada");assert.equal(b.evidencia.campoFonte,"numeroGrupo");
});
test("normalização das 4 fixtures oficiais: identidade, itens, valores, documentos e hash determinístico",async()=>{
 for(const c of CASES){
  const contratacao=JSON.parse(read(c,"contratacao.json")),itensTxt=read(c,"itens.json"),arqTxt=read(c,"arquivos.json");
  const raw={contratacao,itens:itensTxt?JSON.parse(itensTxt):[],arquivos:JSON.parse(arqTxt),
   rawTexts:{contratacao:read(c,"contratacao.json"),itens:itensTxt||"",arquivos:arqTxt}};
  const e=await normalizeContract(raw,{consultadoEm:"2026-08-01T22:52:01Z"});
  const id=e.contratacao.identidade;
  assert.equal(id.numeroControlePncp,contratacao.numeroControlePNCP,c);
  assert.equal(parseControlNumber(id.numeroControlePncp).cnpj,id.cnpjOrgao);
  assert.equal(e.contratacao.itens.length,raw.itens.length||(raw.itens.data||[]).length);
  assert.equal(e.contratacao.prazos.dataSessaoOuDisputa.bruto,null,"prazo de proposta não vira disputa");
  assert.ok(e.avisos.some(a=>a.codigo==="data_sessao_ausente"));
  for(const d of e.contratacao.documentos)if(d.urlOficial)assert.match(d.urlOficial,/^https:\/\/pncp\.gov\.br\//);
  const again=await normalizeContract(raw,{consultadoEm:"2026-08-01T22:52:01Z"});
  assert.equal(again.fonte.hashBrutoSha256,e.fonte.hashBrutoSha256);assert.match(e.fonte.hashBrutoSha256,/^[0-9a-f]{64}$/);
 }
 const c="caso-27174101-2025-000064";
 const e=await normalizeContract({contratacao:JSON.parse(read(c,"contratacao.json")),itens:JSON.parse(read(c,"itens.json")),arquivos:JSON.parse(read(c,"arquivos.json"))});
 const it=e.contratacao.itens[0];
 assert.deepEqual([it.numeroItem,it.quantidadeMil,it.valorUnitarioEstimadoCent],["1",25000,38667]);
 assert.equal(e.contratacao.valorTotalEstimadoCent,87994048);assert.equal(e.contratacao.regraParticipacao,"nao_confirmada");
 assert.equal(e.contratacao.documentos.length,4);
});
test("documento com URL fora do host oficial é ignorado com aviso (nunca baixado depois)",async()=>{
 const e=await normalizeContract({contratacao:{numeroControlePNCP:"27174101000135-1-000064/2025",orgaoEntidade:{cnpj:"27174101000135"},
  anoCompra:2025,sequencialCompra:64},itens:[],arquivos:[{sequencialDocumento:1,url:"https://evil.example/edital.pdf"},{sequencialDocumento:2}]});
 assert.equal(e.contratacao.documentos[0].urlOficial,null);
 assert.ok(e.avisos.some(a=>a.codigo==="documento_url_nao_oficial"));assert.ok(e.avisos.some(a=>a.codigo==="documento_sem_url"));
});
test("termos: expressão completa, sem acento, sem substring; negativos excluem; genéricos isolados",()=>{
 assert.ok(matchesTerm("Aquisição de AR-CONDICIONADO split","ar condicionado"));
 assert.ok(!matchesTerm("Tarifa de arcondicionado","ar condicionado"));
 assert.ok(!matchesTerm("parafuso","ar"));assert.ok(isLowSpecificity("TI"));assert.ok(!isLowSpecificity("ar condicionado"));
 assert.deepEqual(parseTerms("ar condicionado, Ar-Condicionado; split\n").terms,["ar condicionado","split"]);
 assert.deepEqual(orderBySpecificity(["split","condicionador de ar","ar condicionado"]),["condicionador de ar","ar condicionado","split"]);
 const m=evaluateMatch({objeto:"Aquisição de ar condicionado",itens:[{numeroItem:"2",descricao:"instalação"}],positivos:["ar condicionado"],negativos:["instalação"]});
 assert.equal(m.manter,false);assert.match(m.motivoExclusao,/item 2/);
});
test("cliente: retry só transitório, Retry-After respeitado, 403 sem repetição, timeout",async()=>{
 const waits=[];let n=0;
 let c=createPncpClient({fetchFn:async()=>++n<3?json({},503):json({ok:1}),sleep:async ms=>{waits.push(ms);},random:()=>0});
 assert.deepEqual((await c.getJson({url:"https://pncp.gov.br/api/consulta/v1/a",endpoint:"t"})).json,{ok:1});
 assert.deepEqual(waits,[1000,2000]);
 n=0;waits.length=0;
 c=createPncpClient({fetchFn:async()=>++n<2?json({},429,{"retry-after":"7"}):json({ok:2}),sleep:async ms=>{waits.push(ms);}});
 await c.getJson({url:"https://pncp.gov.br/api/consulta/v1/b",endpoint:"t"});assert.deepEqual(waits,[7000]);
 n=0;c=createPncpClient({fetchFn:async()=>{n++;return json({},403);},...noSleep});
 await assert.rejects(c.getJson({url:"https://pncp.gov.br/api/consulta/v1/c",endpoint:"t"}),e=>e.codigo==="http_nao_autorizado");assert.equal(n,1);
 // Retry-After acima do teto: não espera 1h nem insiste.
 n=0;c=createPncpClient({fetchFn:async()=>{n++;return json({},429,{"retry-after":"3600"});},...noSleep});
 await assert.rejects(c.getJson({url:"https://pncp.gov.br/api/consulta/v1/d",endpoint:"t"}),e=>e.codigo==="rate_limit");assert.equal(n,1);
 c=createPncpClient({fetchFn:(_u,init)=>new Promise((_r,rej)=>init.signal.addEventListener("abort",()=>rej(Object.assign(Error("abort"),{name:"AbortError"})))),
  limits:{timeoutMs:20,maxAttempts:1}});
 await assert.rejects(c.getJson({url:"https://pncp.gov.br/api/consulta/v1/e",endpoint:"t"}),e=>e.codigo==="timeout");
});
test("cliente: redirect nunca seguido, tamanho limitado em streaming, conteúdo validado, orçamento",async()=>{
 let c=createPncpClient({fetchFn:async()=>new Response(null,{status:302,headers:{location:"https://evil.example/x"}}),...noSleep});
 await assert.rejects(c.getJson({url:"https://pncp.gov.br/api/consulta/v1/r",endpoint:"t"}),e=>e.codigo==="ssrf_bloqueado");
 let calls=[];c=createPncpClient({fetchFn:async(u,i)=>{calls.push(i.redirect);return new Response(null,{status:301,headers:{location:"/api/consulta/v1/y"}});},limits:{maxAttempts:1}});
 await assert.rejects(c.getJson({url:"https://pncp.gov.br/api/consulta/v1/r2",endpoint:"t"}),e=>e.codigo==="fonte_indisponivel");
 assert.deepEqual(calls,["manual"]);
 c=createPncpClient({fetchFn:async()=>json({},200,{"content-length":"9999999"}),...noSleep});
 await assert.rejects(c.getJson({url:"https://pncp.gov.br/api/consulta/v1/big",endpoint:"t"}),e=>e.codigo==="resposta_muito_grande");
 const stream=new ReadableStream({start(ctl){for(let i=0;i<30;i++)ctl.enqueue(new Uint8Array(100_000));ctl.close();}});
 c=createPncpClient({fetchFn:async()=>new Response(stream,{headers:{"content-type":"application/json"}}),...noSleep});
 await assert.rejects(c.getJson({url:"https://pncp.gov.br/api/consulta/v1/big2",endpoint:"t"}),e=>e.codigo==="resposta_muito_grande");
 c=createPncpClient({fetchFn:async()=>new Response("<html>",{headers:{"content-type":"text/html"}}),...noSleep});
 await assert.rejects(c.getJson({url:"https://pncp.gov.br/api/consulta/v1/h",endpoint:"t"}),e=>e.codigo==="payload_invalido");
 c=createPncpClient({fetchFn:async()=>new Response("{x",{headers:{"content-type":"application/json"}}),...noSleep});
 await assert.rejects(c.getJson({url:"https://pncp.gov.br/api/consulta/v1/j",endpoint:"t"}),e=>e.codigo==="payload_invalido");
 c=createPncpClient({fetchFn:async()=>json({}),limits:{callBudget:2}});
 await c.getJson({url:"https://pncp.gov.br/api/consulta/v1/1",endpoint:"t"});await c.getJson({url:"https://pncp.gov.br/api/consulta/v1/2",endpoint:"t"});
 await assert.rejects(c.getJson({url:"https://pncp.gov.br/api/consulta/v1/3",endpoint:"t"}),e=>e.codigo==="orcamento_esgotado");
 await assert.rejects(c.getJson({url:"https://evil.example/api",endpoint:"t"}),e=>e.codigo==="ssrf_bloqueado");
});
test("cliente: concorrência ≤ 2, deduplicação em voo e cache com TTL",async()=>{
 let active=0,peak=0,n=0;
 const c=createPncpClient({fetchFn:async()=>{n++;active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,10));active--;return json({n});},
  cache:createMemoryPncpCache()});
 const urls=[1,2,3,4,5].map(i=>"https://pncp.gov.br/api/consulta/v1/p"+i);
 await Promise.all([...urls,...urls].map(url=>c.getJson({url,endpoint:"t",ttlMs:60_000})));
 assert.equal(peak,2);assert.equal(n,5,"chamadas idênticas em voo deduplicadas");
 const hit=await c.getJson({url:urls[0],endpoint:"t",ttlMs:60_000});assert.equal(hit.fromCache,true);assert.equal(n,5);
});
test("busca textual: envelope validado, itens incoerentes descartados e contados",()=>{
 const env=parseTextSearchEnvelope(JSON.parse(readFileSync("web/tests/fixtures/pncp-busca/ar-condicionado-recebendo-p1.json","utf8")));
 assert.equal(env.total,1546);assert.equal(env.items.length+env.ignored,50);assert.ok(env.items.length>40);
 assert.ok(env.items.every(x=>parseControlNumber(x.numeroControlePncp).cnpj===x.cnpj&&x.confirmado===false));
 const bad=parseTextSearchEnvelope({total:2,items:[{numero_controle_pncp:"27174101000135-1-000064/2025",orgao_cnpj:"00000000000000",ano:2025,numero_sequencial:64},null]});
 assert.deepEqual([bad.items.length,bad.ignored],[0,2]);
 assert.throws(()=>parseTextSearchEnvelope({items:"x"}),e=>e.codigo==="schema_inesperado");
});
function fakeSearch(pages){
 const calls=[];
 return {calls,client:createPncpClient({fetchFn:async u=>{const q=new URL(u);calls.push(q.searchParams.get("q")+"#"+q.searchParams.get("pagina"));
  const h=pages(q.searchParams.get("q"),Number(q.searchParams.get("pagina")));return h instanceof Response?h:json(h);},...noSleep,limits:{maxAttempts:1}})};
}
const row=(i,obj)=>({numero_controle_pncp:"27174101000135-1-"+String(i).padStart(6,"0")+"/2025",orgao_cnpj:"27174101000135",ano:2025,
 numero_sequencial:i,title:obj,description:obj});
test("descoberta textual: limites, termo esgotado para de paginar, ordem estável e cobertura declarada",async()=>{
 const {client,calls}=fakeSearch((q,p)=>q==="ar condicionado"?{total:500,items:Array.from({length:50},(_,k)=>row(p*100+k,k%2?"ar condicionado split":"serviço"))}:
  {total:3,items:[row(900+p,"condicionador de ar"),row(901,"condicionador de ar"),row(902,"x")]});
 const r=await discoverByText(client,{terms:["ar condicionado","condicionador de ar","ar"],limits:{strongTarget:999}});
 assert.deepEqual(r.cobertura.termosGenericosIgnorados,["ar"]);
 assert.equal(calls.filter(x=>x.startsWith("condicionador")).length,1,"termo esgotado não pagina");
 assert.equal(calls.filter(x=>x.startsWith("ar condicionado")).length,3,"até 3 páginas");
 assert.equal(r.cobertura.estado,"limite_atingido");assert.equal(r.cobertura.motivoParada,"limite_paginas");
 assert.ok(r.candidatos[0].relevancia.temMatch);assert.equal(new Set(r.candidatos.map(x=>x.numeroControlePncp)).size,r.candidatos.length);
 const again=await discoverByText(fakeSearch((q,p)=>q==="ar condicionado"?{total:500,items:Array.from({length:50},(_,k)=>row(p*100+k,k%2?"ar condicionado split":"serviço"))}:
  {total:3,items:[row(900+p,"condicionador de ar"),row(901,"condicionador de ar"),row(902,"x")]}).client,{terms:["ar condicionado","condicionador de ar"],limits:{strongTarget:999}});
 assert.deepEqual(again.candidatos.map(x=>x.numeroControlePncp),r.candidatos.map(x=>x.numeroControlePncp),"ordem determinística");
});
test("descoberta: falha parcial e total declaradas; só genéricos; fallback oficial quando desligada",async()=>{
 let r=await discoverByText(fakeSearch(q=>q==="split"?json({},503):{total:1,items:[row(1,"ar condicionado")]}).client,{terms:["ar condicionado","split"]});
 assert.equal(r.cobertura.estado,"parcial");assert.deepEqual(r.cobertura.termosFalhados,["split"]);
 r=await discoverByText(fakeSearch(()=>json({},503)).client,{terms:["ar condicionado"]});
 assert.equal(r.cobertura.estado,"fonte_indisponivel");assert.equal(r.candidatos.length,0);
 r=await discoverByText(fakeSearch(()=>({total:0,items:[]})).client,{terms:["ar","ti"]});
 assert.equal(r.cobertura.estado,"sem_termos_especificos");
 assert.equal(textSearchEnabled({}),false);assert.equal(textSearchEnabled({PNCP_TEXT_SEARCH_ENABLED:"true"}),true);
 const seen=[];
 const client=createPncpClient({fetchFn:async u=>{seen.push(new URL(u).pathname);return json({data:[{numeroControlePNCP:"27174101000135-1-000064/2025",
  orgaoEntidade:{cnpj:"27174101000135",razaoSocial:"Órgão"},objetoCompra:"Ar condicionado",modalidadeId:6}],totalPaginas:1,totalRegistros:1});},...noSleep});
 const d=await discover(client,{},{terms:["ar condicionado"],dataFinal:"20261231"});
 assert.deepEqual(seen,["/api/consulta/v1/contratacoes/proposta"]);assert.equal(d.cobertura.buscaTextual,"desativada");
 assert.equal(d.candidatos[0].confirmado,true);assert.equal(d.cobertura.estado,"completa_no_recorte");
 const f=await discover(fakeSearch(u=>json({},503)).client,{PNCP_TEXT_SEARCH_ENABLED:"1"},{terms:["ar condicionado"],dataFinal:"20261231"});
 assert.equal(f.cobertura.fallbackDe.estado,"fonte_indisponivel");
});
test("listagem oficial: 204 sem registros vira lista vazia COMPLETA; falha na 1ª página é indisponível",async()=>{
 let r=await listOpenProposals(createPncpClient({fetchFn:async()=>new Response(null,{status:204}),...noSleep}),{dataFinal:"20261231"});
 assert.deepEqual([r.candidatos.length,r.cobertura.estado],[0,"completa_no_recorte"]);
 r=await listOpenProposals(createPncpClient({fetchFn:async()=>json({},500),...noSleep,limits:{maxAttempts:1}}),{dataFinal:"20261231"});
 assert.equal(r.cobertura.estado,"fonte_indisponivel");
});
function fixtureServer(c,{itemFail=false,manyItems=0,countOverride=null}={}){
 const det=JSON.parse(read(c,"contratacao.json"));
 const items=manyItems?Array.from({length:manyItems},(_,i)=>({numeroItem:i+1,descricao:"Item "+(i+1),quantidade:1,valorUnitarioEstimado:10})):JSON.parse(read(c,"itens.json")||"[]");
 const files=JSON.parse(read(c,"arquivos.json"));
 const calls=[];
 return {calls,fetchFn:async u=>{const x=new URL(u);calls.push(x.pathname+x.search);
  if(x.pathname.endsWith("/itens")){if(itemFail&&x.searchParams.get("pagina")==="2")return json({},503);
   const p=Number(x.searchParams.get("pagina")),s=Number(x.searchParams.get("tamanhoPagina"));
   const arr=Array.isArray(items)?items:items.data;return json(arr.slice((p-1)*s,p*s));}
  if(x.pathname.endsWith("/itens/quantidade"))return json(countOverride??(Array.isArray(items)?items:items.data).length);
  if(x.pathname.endsWith("/arquivos"))return json(files);
  if(x.pathname.startsWith("/api/consulta/v1/orgaos/"))return json(det);
  return json({},404);}};
}
test("consulta de contratação: detalhe → itens paginados → arquivos; cobertura parcial declarada",async()=>{
 const c="caso-27174101-2025-000064";
 let s=fixtureServer(c);
 let e=await fetchContract(createPncpClient({fetchFn:s.fetchFn,...noSleep}),{numeroControlePncp:"27174101000135-1-000064/2025"});
 assert.equal(e.contratacao.itens.length,10);assert.equal(e.cobertura.itens,"completa");
 assert.deepEqual(s.calls.map(x=>x.split("?")[0].split("/").pop()),["64","itens","quantidade","arquivos"]);
 assert.equal(e.cobertura.quantidadeItensFonte,10);
 // fonte informa mais itens do que a paginação devolveu: nunca "completa"
 s=fixtureServer(c,{countOverride:45});
 e=await fetchContract(createPncpClient({fetchFn:s.fetchFn,...noSleep}),{numeroControlePncp:"27174101000135-1-000064/2025"});
 assert.equal(e.cobertura.itens,"divergente_da_contagem");assert.ok(e.avisos.some(a=>a.codigo==="itens_incompletos"));
 s=fixtureServer(c,{manyItems:120});
 e=await fetchContract(createPncpClient({fetchFn:s.fetchFn,...noSleep}),{cnpj:"27174101000135",ano:2025,sequencial:64});
 assert.equal(e.contratacao.itens.length,120);assert.equal(e.cobertura.paginasItens,3);
 s=fixtureServer(c,{manyItems:120,itemFail:true});
 e=await fetchContract(createPncpClient({fetchFn:s.fetchFn,...noSleep,limits:{maxAttempts:1}}),{cnpj:"27174101000135",ano:2025,sequencial:64});
 assert.equal(e.cobertura.itens,"parcial");assert.equal(e.contratacao.itens.length,50);
 assert.ok(e.avisos.some(a=>a.codigo==="itens_incompletos"&&a.exigeRevisaoHumana));
 // detalhe de outra contratação: recusado
 const wrong=fixtureServer("caso-00394700-2025-000163");
 await assert.rejects(fetchContract(createPncpClient({fetchFn:wrong.fetchFn,...noSleep}),{cnpj:"27174101000135",ano:2025,sequencial:64}),
  e=>e.codigo==="identidade_externa_ausente");
});
