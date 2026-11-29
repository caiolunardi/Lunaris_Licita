// R161 — radar de licitações: rotas reais do Worker chamadas em Node sobre D1 local (Miniflare,
// M001–M020) e um PNCP SIMULADO (sem rede). Prova: filtros, período início/fim, negativos nos
// itens, itens paginados, identidade nunca inventada, sessão estável por usuário/empresa,
// ampliação sem reordenar, CAS, cobertura declarada, fallback da busca textual e ficha oficial.
import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {generateKeyPairSync,sign,webcrypto} from "node:crypto";
import {Miniflare} from "miniflare";
import {createRadarHandler} from "../ui/worker/r161-radar.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const origin="https://licita.local.test",issuer="https://r161-local.cloudflareaccess.com",aud="r161-local";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"r161",alg:"RS256",use:"sig"};
const py=process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3");
const splitSQL=src=>JSON.parse(execFileSync(py,["-c",["import sqlite3,json,sys","s='';a=[]",
 "for line in sys.stdin:","  if line.lstrip().startswith('--'):continue","  s+=line",
 "  if sqlite3.complete_statement(s.strip()):a.append(s.strip());s=''","print(json.dumps(a))"].join("\n")],
 {input:src,encoding:"utf8",maxBuffer:12e6}));
const jwt=sub=>{const now=Math.floor(Date.now()/1000);
 const h=Buffer.from(JSON.stringify({alg:"RS256",kid:jwk.kid})).toString("base64url");
 const p=Buffer.from(JSON.stringify({iss:issuer,aud:[aud],sub,iat:now-1,exp:now+600})).toString("base64url");
 return h+"."+p+"."+sign("RSA-SHA256",Buffer.from(h+"."+p),privateKey).toString("base64url");};
const sp=d=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
const NOW=Date.now(),TODAY=sp(new Date(NOW)),plus=n=>sp(new Date(NOW+n*86400000));
let mf,db,env;
// ---------- PNCP simulado ----------
const CNPJ="11222333000144";
const ctl=s=>CNPJ+"-1-"+String(s).padStart(6,"0")+"/2026";
const contracts=[];
function add(seq,objeto,diasFim,items,extra={}){
 contracts.push({numeroControlePNCP:ctl(seq),anoCompra:2026,sequencialCompra:seq,objetoCompra:objeto,modalidadeId:6,
  modalidadeNome:"Pregão - Eletrônico",situacaoCompraNome:"Divulgada no PNCP",valorTotalEstimado:extra.valor??10000,
  dataEncerramentoProposta:plus(diasFim)+"T10:00:00",dataAberturaProposta:TODAY+"T08:00:00",
  orgaoEntidade:{cnpj:CNPJ,razaoSocial:"Prefeitura Sintética"},unidadeOrgao:{ufSigla:extra.uf||"SP",municipioNome:"Cidade Sintética",nomeUnidade:"Compras"},
  _items:items,...(extra.raw||{})});
}
add(1,"Aquisição de ar condicionado split",5,[{numeroItem:1,descricao:"Ar condicionado 12000 BTUs"}]);
add(2,"Material de escritório",6,Array.from({length:60},(_,i)=>({numeroItem:i+1,descricao:i===57?"Condicionador de ar portátil":"Papel A4"})));
add(3,"Serviço de instalação de ar condicionado",7,[{numeroItem:1,descricao:"Instalação"}]);
add(4,"Aquisição de ar condicionado",1,[{numeroItem:1,descricao:"Ar condicionado"}]);
add(5,"Ar condicionado para escolas",120,[{numeroItem:1,descricao:"Ar condicionado"}]); // fora do período
add(6,"Ar condicionado caro",8,[{numeroItem:1,descricao:"Ar condicionado"}],{valor:9_999_999});
for(let s=10;s<70;s++)add(s,"Ar condicionado lote "+s,10+(s%20),[{numeroItem:1,descricao:"Ar condicionado"}]);
contracts.unshift({numeroControlePNCP:null,anoCompra:2026,sequencialCompra:999,objetoCompra:"Ar condicionado sem identidade",
 orgaoEntidade:{cnpj:CNPJ},dataEncerramentoProposta:plus(3)+"T10:00:00"});
let pncpCalls=[],searchMode="ok";
async function pncpFetch(u){
 const x=new URL(u);pncpCalls.push(x.pathname+x.search);
 const J=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{"content-type":"application/json"}});
 if(x.pathname==="/api/search/"){
  if(searchMode==="reset")throw new TypeError("fetch failed");
  const q=x.searchParams.get("q"),p=Number(x.searchParams.get("pagina"));
  const hits=contracts.filter(c=>c.numeroControlePNCP&&c.objetoCompra.toLowerCase().includes(q));
  return J({total:hits.length,items:hits.slice((p-1)*50,p*50).map(c=>({numero_controle_pncp:c.numeroControlePNCP,orgao_cnpj:CNPJ,
   ano:2026,numero_sequencial:c.sequencialCompra,title:c.objetoCompra,description:c.objetoCompra,data_fim_vigencia:c.dataEncerramentoProposta}))});
 }
 if(x.pathname==="/api/pncp/v1/modalidades")return J([{id:6,nome:"Pregão - Eletrônico"},{id:8,nome:"Dispensa"}]);
 if(x.pathname==="/api/consulta/v1/contratacoes/proposta"){
  const p=Number(x.searchParams.get("pagina")),uf=x.searchParams.get("uf");
  const all=contracts.filter(c=>!uf||c.unidadeOrgao?.ufSigla===uf).map(({_items,...c})=>c);
  const tp=Math.ceil(all.length/50);
  return J({data:all.slice((p-1)*50,p*50),totalRegistros:all.length,totalPaginas:tp,numeroPagina:p});
 }
 const m=/^\/api\/(?:consulta|pncp)\/v1\/orgaos\/(\d{14})\/compras\/(\d{4})\/(\d+)(\/itens|\/arquivos|\/itens\/quantidade)?$/.exec(x.pathname);
 if(m){const c=contracts.find(k=>k.sequencialCompra===Number(m[3])&&k.numeroControlePNCP);if(!c)return J({},404);
  if(m[4]==="/itens"){const p=Number(x.searchParams.get("pagina")),s=Number(x.searchParams.get("tamanhoPagina"));return J(c._items.slice((p-1)*s,p*s));}
  if(m[4]==="/itens/quantidade")return J(c._items.length);
  if(m[4]==="/arquivos")return J([{sequencialDocumento:1,titulo:"Edital",tipoDocumentoNome:"Edital",
   url:"https://pncp.gov.br/pncp-api/v1/orgaos/"+CNPJ+"/compras/2026/"+c.sequencialCompra+"/arquivos/1"}]);
  const {_items,...d}=c;return J(d);}
 return J({},404);
}
const handler=createRadarHandler({fetchKeys:async()=>new Response(JSON.stringify({keys:[jwk]}),{headers:{"content-type":"application/json"}}),pncpFetch});
const call=(path,method="GET",body,sub="oper-a")=>handler(new Request(origin+path,{method,
 headers:{"cf-access-jwt-assertion":jwt(sub),...(method!=="GET"?{origin,"content-type":"application/json"}:{})},
 ...(body!==undefined?{body:JSON.stringify(body)}:{})}),env);
const R="/api/v1/companies/e1/radar";
before(async()=>{
 mf=new Miniflare({modules:true,script:"export default{fetch(){return new Response('ok')}}",compatibilityDate:"2026-08-06",
  d1Databases:{DB:"16100000-0000-4000-8000-0000000000d1"}});
 db=await mf.getD1Database("DB");
 for(const n of readdirSync("migrations").filter(x=>/^00\d\d_.*\.sql$/.test(x)).sort())
  for(const sql of splitSQL(readFileSync("migrations/"+n,"utf8")))await db.prepare(sql).run();
 for(const s of ["INSERT INTO empresas(id,nome) VALUES('e1','Aurora Sintética'),('e2','Horizonte Sintética')",
  "INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('u1','"+issuer+"','oper-a','a@invalid.test'),('u2','"+issuer+"','leitor-a','l@invalid.test'),('u3','"+issuer+"','oper-b','b@invalid.test')",
  "INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel,ativo) VALUES('u1','e1','ADMIN',1),('u2','e1','CONSULTA',1),('u3','e2','ADMIN',1)"])
  await db.prepare(s).run();
 env={DB:db,F1_RUNTIME_ENABLED:"test_local_only",F4_RUNTIME_ENABLED:"test_local_only",ACCESS_TEAM_DOMAIN:issuer,ACCESS_AUD:aud,APP_ORIGIN:origin};
});
after(async()=>{await mf?.dispose();});
const search=(b,sub)=>call(R+"/buscas","POST",{dataInicial:TODAY,dataFinal:plus(30),...b},sub);
test("parâmetros: erros funcionais por campo; termo só genérico, período inválido e campo estranho",async()=>{
 let r=await search({termos:"ar",dataFinal:plus(200),x:1});assert.equal(r.status,400);
 const j=await r.json();assert.equal(j.error,"invalid_radar_params");
 assert.deepEqual(new Set(j.campos.map(c=>c.campo)),new Set(["x","termos","dataFinal"]));
 r=await search({termos:"ar condicionado",dataFinal:plus(-1)});assert.equal(r.status,400);
 assert.equal(pncpCalls.length,0,"nada consultado com parâmetro inválido");
});
test("busca inicial (listagem oficial): 20 resultados, período início/fim, valor, negativos e itens paginados",async()=>{
 pncpCalls=[];
 const r=await search({termos:"ar condicionado, condicionador de ar",negativos:"instalação",valorMaxCent:5_000_000});
 assert.equal(r.status,201,await r.clone().text());const s=await r.json();
 assert.equal(s.total,20);assert.equal(s.cobertura.modo,"listagem");assert.equal(s.cobertura.buscaTextual,"desligada");
 const ids=s.resultados.map(x=>x.controle);
 assert.ok(!ids.includes(ctl(3)),"negativo no objeto exclui");assert.ok(!ids.includes(ctl(5)),"fora do período");
 assert.ok(!ids.includes(ctl(6)),"acima do valor máximo");
 assert.ok(s.cobertura.descartes.identidade>=1,"linha sem identidade é descartada, nunca inventada");
 assert.ok(s.podeAmpliar);assert.ok(s.resultados.every(x=>x.prazo.classificacao!=="prazo_encerrado"));
 // item-only: o contrato 2 só corresponde no item 58 (2ª página de itens) — lido por inteiro
 const two=s.resultados.find(x=>x.controle===ctl(2))||null;
 if(two){assert.equal(two.itensCorrespondentes[0].numeroItem,"58");assert.equal(two.quantidadeItens,60);}
 assert.ok(pncpCalls.length<=40,"orçamento de chamadas por requisição");
});
test("sessão estável: GET devolve a mesma ordem; ampliar acrescenta ao fim sem reordenar; CAS e limite",async()=>{
 const s=await(await search({termos:"ar condicionado"})).json();
 const g=await(await call(R+"/buscas/"+s.sessaoId)).json();
 assert.deepEqual(g.resultados.map(x=>x.controle),s.resultados.map(x=>x.controle));
 let r=await call(R+"/buscas/"+s.sessaoId+"/ampliar","POST",{expectedVersion:s.versao});
 assert.equal(r.status,200,await r.clone().text());const a=await r.json();
 assert.deepEqual(a.resultados.slice(0,s.total).map(x=>x.controle),s.resultados.map(x=>x.controle),"já mostrados não mudam de lugar");
 assert.ok(a.total>s.total&&a.total<=30);assert.equal(new Set(a.resultados.map(x=>x.controle)).size,a.total,"sem repetição");
 r=await call(R+"/buscas/"+s.sessaoId+"/ampliar","POST",{expectedVersion:s.versao});assert.equal(r.status,409,"versão antiga");
 let v=a.versao,last=a;
 for(let i=0;i<5&&last.podeAmpliar;i++){r=await call(R+"/buscas/"+s.sessaoId+"/ampliar","POST",{expectedVersion:v});
  if(r.status!==200)break;last=await r.json();v=last.versao;}
 assert.ok(last.total<=50);assert.ok(last.expansoes<=3);
});
test("isolamento: outra pessoa da empresa e outra empresa não veem a sessão; leitor pode buscar",async()=>{
 const s=await(await search({termos:"ar condicionado"})).json();
 assert.equal((await call(R+"/buscas/"+s.sessaoId,"GET",undefined,"leitor-a")).status,404);
 assert.equal((await call("/api/v1/companies/e2/radar/buscas/"+s.sessaoId,"GET",undefined,"oper-b")).status,404);
 assert.equal((await call(R+"/buscas/"+s.sessaoId,"GET",undefined,"oper-b")).status,403);
 assert.equal((await search({termos:"ar condicionado"},"leitor-a")).status,201,"consulta exige só papel de leitura");
});
test("busca textual ligada: confirma na API oficial; portal fora do ar cai para a listagem oficial",async()=>{
 env.PNCP_TEXT_SEARCH_ENABLED="true";searchMode="ok";pncpCalls=[];await db.prepare("DELETE FROM pncp_cache").run();
 let s=await(await search({termos:"ar condicionado"})).json();
 assert.equal(s.cobertura.modo,"texto");assert.ok(s.total>0);assert.ok(s.resultados.every(x=>x.confirmadoOficial));
 assert.ok(pncpCalls.some(p=>p.startsWith("/api/consulta/v1/orgaos/")),"candidato textual confirmado no detalhe oficial");
 searchMode="reset";await db.prepare("DELETE FROM pncp_cache").run();
 s=await(await search({termos:"ar condicionado"})).json();
 assert.equal(s.cobertura.buscaTextual,"falhou_usou_listagem");assert.equal(s.cobertura.modo,"listagem");assert.ok(s.total>0);
 delete env.PNCP_TEXT_SEARCH_ENABLED;searchMode="ok";
});
test("ficha oficial e modalidades: detalhe, itens e documentos com URL oficial; catálogo da fonte",async()=>{
 const r=await call(R+"/contratacoes/"+CNPJ+"/2026/2");assert.equal(r.status,200,await r.clone().text());
 const f=await r.json();assert.equal(f.contratacao.itens.length,60);assert.equal(f.cobertura.itens,"completa");
 assert.match(f.contratacao.documentos[0].urlOficial,/^https:\/\/pncp\.gov\.br\//);
 assert.equal(f.contratacao.prazos.dataSessaoOuDisputa.bruto,null);
 assert.equal((await call(R+"/contratacoes/"+CNPJ+"/2026/777")).status,404);
 const m=await(await call(R+"/modalidades")).json();assert.equal(m.fonte,"pncp");assert.equal(m.modalidades[0].id,6);
 // nada foi cadastrado: nenhuma licitação/órgão criado pelo radar
 assert.equal(Number((await db.prepare("SELECT count(*) n FROM licitacoes").first()).n),0);
 assert.equal(Number((await db.prepare("SELECT count(*) n FROM orgaos").first()).n),0);
});
test("cobertura: listagem indisponível vira fonte_indisponivel, nunca 'nenhuma licitação'",async()=>{
 await db.prepare("DELETE FROM pncp_cache").run();
 const broken=createRadarHandler({fetchKeys:async()=>new Response(JSON.stringify({keys:[jwk]}),{headers:{"content-type":"application/json"}}),
  pncpFetch:async()=>new Response("{}",{status:503,headers:{"content-type":"application/json"}})});
 const r=await broken(new Request(origin+R+"/buscas",{method:"POST",headers:{"cf-access-jwt-assertion":jwt("oper-a"),origin,
  "content-type":"application/json"},body:JSON.stringify({termos:"ar condicionado",dataFinal:plus(30)})}),env);
 assert.equal(r.status,201);const s=await r.json();
 assert.equal(s.total,0);assert.equal(s.cobertura.estado,"fonte_indisponivel");
});
