// R7: HTTP end-to-end dentro de workerd/Miniflare e D1 LOCAL descartavel.
// NÃO usa Cloudflare remoto, Drive real ou chave Access de produção.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { generateKeyPairSync, sign, createHash, webcrypto } from "node:crypto";
import { Miniflare } from "miniflare";
import { verifyR2Evidence } from "../src/r7/documents.mjs";

if (!globalThis.crypto) globalThis.crypto=webcrypto;
const issuer="https://r7-workerd-test.cloudflareaccess.com";
const audience="r7-workerd-app";
const origin="https://licita.local.test";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"r7-local-public",alg:"RS256",use:"sig"};
const uid="00000000-0000-4000-8000-000000000020";
const localDate=new Intl.DateTimeFormat("en-CA",{
  timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"
}).formatToParts(new Date());
const year=localDate.find(x=>x.type==="year").value;
const month=localDate.find(x=>x.type==="month").value;
const competence=year+"-"+month;
const file=[
  "migrations/0001_ddl_v1.sql","migrations/0002_ddl_v1r_r4.sql",
  "migrations/0003_ddl_v1r_r5.sql","migrations/0004_ddl_v1r_r6.sql",
  "migrations/0005_ddl_v1r_r7_w1.sql","migrations/0006_ddl_v1r_r7_quantidades.sql",
  "migrations/0007_ddl_v1r_r7_etapa1.sql"
];
let mf,db;
function jwt(override={}){
  const now=Math.floor(Date.now()/1000);
  const header=Buffer.from(JSON.stringify({alg:"RS256",kid:jwk.kid,typ:"JWT"})).toString("base64url");
  const payload=Buffer.from(JSON.stringify({iss:issuer,aud:[audience],
    sub:"operator-sub",iat:now-10,exp:now+180,...override})).toString("base64url");
  const data=header+"."+payload;
  return data+"."+sign("RSA-SHA256",Buffer.from(data),privateKey).toString("base64url");
}
async function http(path,method="GET",body,header={}){
  const h={"cf-access-jwt-assertion":jwt(),
    ...(method==="POST"?{"origin":origin,"content-type":"application/json"}:{}),
    ...header
  };
  const params={method,headers:h};
  if(method==="POST")params.body=JSON.stringify(body);
  return mf.dispatchFetch(origin+path,params);
}
const credit=(i,ref,value=2000)=>({
 intentId:i,contaReceberId:"cr1",valorRecebidoCent:value,
 retencaoConfirmadaCent:0,dataCredito:"2026-11-07",
 contaDestino:"BB",referenciaExterna:ref
});
const note=(i,version,obs)=>({
 intentId:i,tituloId:"t1",expectedVersion:version,observacoes:obs
});

before(async()=>{
  mf=new Miniflare({
    scriptPath:"web/src/r7/miniflare-only-worker.mjs",
    modules:true,
    modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],
    compatibilityDate:"2026-08-06",
    cf:false,
    d1Databases:{DB:uid},
    r2Buckets:["R2"],
    bindings:{
      R7_RUNTIME_ENABLED:"test_local_only",
      R7_TEST_ADAPTER:"strictly_local",
      R7_TEST_JWKS_PUBLIC:JSON.stringify({keys:[jwk]}),
      ACCESS_TEAM_DOMAIN:issuer,
      ACCESS_AUD:audience,
      APP_ORIGIN:origin
    }
  });
  db=await mf.getD1Database("DB");
  const splitSQL=(sql)=>{
    // SQLite oficial define a finalização de triggers/casos CASE, não split(';').
    // Python sqlite3.complete_statement disponível no runner local, sem rede.
    const py=[
      "import json, sqlite3, sys",
      "acc = ''",
      "out = []",
      "for line in sys.stdin:",
      "    if line.lstrip().startswith('--'): continue",
      "    acc += line",
      "    if sqlite3.complete_statement(acc.strip()):",
      "        out.append(acc.strip())",
      "        acc = ''",
      "if acc.strip(): raise RuntimeError('SQL INCOMPLETO')",
      "print(json.dumps(out))"
    ].join("\n");
    return JSON.parse(execFileSync("python3",["-c",py],{
      input:sql,encoding:"utf8",maxBuffer:4*1024*1024
    }));
  };
  for(const path of file){
    const statements=splitSQL(readFileSync(path,"utf8"));
    if(statements.length===0)throw Error("Migration vazia: "+path);
    for (let i=0;i<statements.length;i++) {
      const stmt=statements[i];
      try { await db.prepare(stmt).run(); }
      catch(error){throw Error("migration "+path+" statement "+i+" ["+
        stmt.slice(0,250)+"]: "+String(error),{cause:error});}
    }
  }
  // Somente dados sintéticos; compatibilidade com as seis migrations já
  // verificada no Wrangler local, agora também no workerd conectado por D1.
  const seedSql=`
    INSERT INTO empresas(id,nome) VALUES('e1','PJ local'),('e2','PJ isolada');
    INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado)
    VALUES('user1','${issuer}','operator-sub','operador@local.invalid'),
          ('user2','${issuer}','consult-sub','consulta@local.invalid');
    INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel,ativo)
    VALUES('user1','e1','OPERADOR',1),('user2','e1','CONSULTA',1);
    INSERT INTO orgaos(id,empresa_id,nome) VALUES('o1','e1','Orgao local');
    INSERT INTO fornecedores(id,empresa_id,nome) VALUES('f1','e1','Fornecedor local');
    INSERT INTO licitacoes(id,empresa_id,orgao_id,numero)
    VALUES('l1','e1','o1','2026-01');
    INSERT INTO licitacao_itens
    (id,empresa_id,licitacao_id,numero_item,resultado,quantidade_prevista_mil,
     quantidade_ganha_mil,valor_final_unit_cent)
    VALUES('li1','e1','l1','1','GANHO',3000,3000,1000);
    INSERT INTO empenhos
    (id,empresa_id,licitacao_id,orgao_id_escopo,numero,situacao)
    VALUES('ep1','e1','l1','o1','EP1','CONFIRMADO');
    INSERT INTO empenho_itens
    (id,empresa_id,empenho_id,licitacao_item_id,licitacao_id_escopo,quantidade_mil)
    VALUES('ei1','e1','ep1','li1','l1',3000);
    INSERT INTO compras
    (id,empresa_id,empenho_id,fornecedor_id,situacao)
    VALUES('co1','e1','ep1','f1','CONFIRMADA');
    INSERT INTO compra_itens
    (id,empresa_id,compra_id,empenho_item_id,empenho_id_escopo,quantidade_mil)
    VALUES('ci1','e1','co1','ei1','ep1',3000);
    INSERT INTO notas_fiscais
    (id,empresa_id,empenho_id,orgao_id_escopo,situacao)
    VALUES('nf1','e1','ep1','o1','EMITIDA');
    INSERT INTO contas_receber
    (id,empresa_id,nota_fiscal_id,parcela,valor_bruto_cent)
    VALUES('cr1','e1','nf1',1,5000);
    INSERT INTO titulos_pagar
    (id,empresa_id,tipo,beneficiario,categoria_despesa,valor_nominal_cent)
    VALUES('t1','e1','DIVERSO','Serviço','SERVICO',3000),
          ('tpay','e1','DIVERSO','Pagamento livre','SERVICO',3000),
          ('tparallel','e1','DIVERSO','Pagamento simultaneo','SERVICO',3000);
    INSERT INTO recorrencias
    (id,empresa_id,beneficiario,categoria_despesa,dia_vencimento,
     primeiro_vencimento,valor_atual_cent,estado)
    VALUES('rec_m','e1','Internet','INTERNET',31,
           '${competence}-07',18000,'ATIVA');
  `;
  const statements=[];let current="";
  for(const row of seedSql.split("\n")){
    if(!row.trim())continue;
    current+=(current?" ":"")+row.trim();
    if(row.trim().endsWith(";")){statements.push(current);current="";}
  }
  if(current)throw Error("Fixture seed incompleta");
  for(const statement of statements) await db.prepare(statement).run();
});
after(async()=>{await mf?.dispose();});

test("workerd/D1 local sem JWT nao devolve nenhum titulo",async()=>{
  const r=await http("/r7/companies/e1/titles","GET",null,{"cf-access-jwt-assertion":""});
  assert.equal(r.status,401);
});
test("workerd/D1 local JWT RS256 valido retorna titulo somente e1",async()=>{
  const r=await http("/r7/companies/e1/titles");
  assert.equal(r.status,200);
  const j=await r.json();
  assert.equal(j.titulos.length,3);
  assert.deepEqual(j.titulos.map(t=>t.id).sort(),["t1","tparallel","tpay"]);
});
test("workerd/D1 local mesmo usuario nao tem acesso a e2",async()=>{
  const r=await http("/r7/companies/e2/titles");
  assert.equal(r.status,403);
});
test("workerd/D1 local consulta pode ler mas nao registrar credito",async()=>{
  const r=await http("/r7/companies/e1/credits","POST",credit("intent-consulta","PIX-10"),{
    "cf-access-jwt-assertion":jwt({sub:"consult-sub"})
  });
  assert.equal(r.status,403);
});
test("workerd/D1 local alteracao de empresa no body rejeitada",async()=>{
  const r=await http("/r7/companies/e1/credits","POST",
    {...credit("intent-spoof","PIX-11"),empresa_id:"e2"});
  assert.equal(r.status,400);
  const count=await db.prepare("SELECT count(*) AS n FROM recebimentos").first();
  assert.equal(count.n,0);
});
test("workerd/D1 local credito grava recebimento e journal em uma transacao",async()=>{
  const r=await http("/r7/companies/e1/credits","POST",credit("intentA","PIX-01"));
  assert.equal(r.status,201,await r.text());
  const row=await db.prepare("SELECT valor_recebido_cent,operacao_id "
    +"FROM recebimentos WHERE operacao_id='intentA'").first();
  assert.equal(row.valor_recebido_cent,2000);
  const journal=await db.prepare("SELECT estado FROM operacoes WHERE id='intentA'").first();
  assert.equal(journal.estado,"CONCLUIDA");
});
test("workerd/D1 local replay idempotente nao escreve nova linha",async()=>{
  const r=await http("/r7/companies/e1/credits","POST",credit("intentA","PIX-01"));
  assert.equal(r.status,200);
  assert.equal((await r.json()).replayed,true);
  const row=await db.prepare("SELECT count(*) AS n FROM recebimentos "
    +"WHERE operacao_id='intentA'").first();
  assert.equal(row.n,1);
});
test("workerd/D1 local intent igual com payload diferente recebe conflito",async()=>{
  const r=await http("/r7/companies/e1/credits","POST",credit("intentA","PIX-01",1000));
  assert.equal(r.status,409);
});
test("workerd/D1 local duas requisições concorrentes com referencia igual nao duplicam",async()=>{
  const [a,b]=await Promise.all([
    http("/r7/companies/e1/credits","POST",credit("intentB","PIX-C",1000)),
    http("/r7/companies/e1/credits","POST",credit("intentC","PIX-C",1000))
  ]);
  assert.deepEqual([a.status,b.status].sort(),[201,409]);
  const row=await db.prepare("SELECT count(*) AS n FROM recebimentos "
    +"WHERE referencia_externa='PIX-C'").first();
  assert.equal(row.n,1);
});
test("workerd/D1 local soma nao deixa ultrapassar parcela",async()=>{
  const r=await http("/r7/companies/e1/credits","POST",credit("intentD","PIX-OVER",2500));
  assert.equal(r.status,409);
  const row=await db.prepare("SELECT count(*) AS n FROM recebimentos "
    +"WHERE operacao_id='intentD'").first();
  assert.equal(row.n,0);
});
test("workerd/D1 local CAS concorrente apenas uma atualiza mesmo versao",async()=>{
  const [a,b]=await Promise.all([
    http("/r7/companies/e1/titles/observations","POST",note("noteA",1,"nova1")),
    http("/r7/companies/e1/titles/observations","POST",note("noteB",1,"nova2"))
  ]);
  assert.deepEqual([a.status,b.status].sort(),[201,409]);
  const t=await db.prepare("SELECT versao FROM titulos_pagar WHERE id='t1'").first();
  assert.equal(t.versao,2);
});
test("workerd/D1 local R2 simulado armazena e valida bytes reais",async()=>{
  const r2=await mf.getR2Bucket("R2");
  const bytes=new TextEncoder().encode("documento sintetico da auditoria");
  await r2.put("e1/doc1",bytes);
  const sha=createHash("sha256").update(bytes).digest("hex");
  const result=await verifyR2Evidence(r2,{
    chave_r2:"e1/doc1",tamanho_bytes:bytes.byteLength,sha256:sha
  },"e1");
  assert.equal(result.verified,true);
});
test("workerd/D1 local saldos e journals coerentes apos concorrencia",async()=>{
  const recv=await db.prepare("SELECT count(*) AS n FROM recebimentos WHERE operacao_id IS NOT NULL").first();
  const journals=await db.prepare("SELECT count(*) AS n FROM operacoes WHERE tipo IN ('RECEBIMENTO','TITULO_OBSERVACAO')").first();
  assert.ok(recv.n>=2);
  assert.ok(journals.n>=3);
});


test("workerd/D1 local pagamento efetivo pode divergir do nominal",async()=>{
  const body={intentId:"payA",tituloId:"tpay",expectedVersion:1,
              dataPagamento:"2026-11-07",valorPagoCent:3500};
  const r=await http("/r7/companies/e1/payments","POST",body);
  assert.equal(r.status,201,await r.text());
  const got=await db.prepare("SELECT id,valor_pago_cent FROM titulo_baixas "
    +"WHERE titulo_id='tpay' AND tipo='QUITACAO'").first();
  assert.equal(got.valor_pago_cent,3500);
  assert.equal((await db.prepare("SELECT versao FROM titulos_pagar "
    +"WHERE id='tpay'").first()).versao,2);
});
test("workerd/D1 local retry da mesma quitacao faz replay e nao duplica",async()=>{
  const body={intentId:"payA",tituloId:"tpay",expectedVersion:1,
              dataPagamento:"2026-11-07",valorPagoCent:3500};
  const r=await http("/r7/companies/e1/payments","POST",body);
  assert.equal(r.status,200);
  assert.equal((await r.json()).replayed,true);
  const count=await db.prepare("SELECT count(*) AS n FROM titulo_baixas "
    +"WHERE titulo_id='tpay'").first();
  assert.equal(count.n,1);
});
test("workerd/D1 local desfazimento administrativo preserva original sem movimento bancario",async()=>{
  const original=await db.prepare("SELECT id FROM titulo_baixas "
    +"WHERE titulo_id='tpay' AND tipo='QUITACAO'").first();
  const body={intentId:"undoA",tituloId:"tpay",expectedVersion:2,
              baixaOriginalId:original.id,motivo:"Pagamento cancelado"};
  const r=await http("/r7/companies/e1/payments/undo","POST",body);
  assert.equal(r.status,201,await r.text());
  assert.equal((await db.prepare("SELECT situacao FROM v_titulos_situacao "
    +"WHERE id='tpay'").first()).situacao,"ABERTO");
  assert.equal((await db.prepare("SELECT count(*) AS n FROM recebimentos "
    +"WHERE tipo_movimento='ESTORNO'").first()).n,0);
  assert.equal((await db.prepare("SELECT count(*) AS n FROM titulo_baixas "
    +"WHERE titulo_id='tpay'").first()).n,2);
});
test("workerd/D1 local duas quitacoes simultaneas nao podem coexistir",async()=>{
  const make=id=>({intentId:id,tituloId:"tparallel",expectedVersion:1,
                  dataPagamento:"2026-11-07",valorPagoCent:2000});
  const [a,b]=await Promise.all([
    http("/r7/companies/e1/payments","POST",make("payP1")),
    http("/r7/companies/e1/payments","POST",make("payP2"))
  ]);
  assert.deepEqual([a.status,b.status].sort(),[201,409]);
  assert.equal((await db.prepare("SELECT count(*) AS n FROM titulo_baixas "
    +"WHERE titulo_id='tparallel' AND tipo='QUITACAO'").first()).n,1);
});
test("workerd/D1 local estorno copia data e valores originais sem alteracao bancaria negativa",async()=>{
  const orig=await db.prepare("SELECT id FROM recebimentos "
    +"WHERE operacao_id='intentA' AND tipo_movimento='RECEBIMENTO'").first();
  const r=await http("/r7/companies/e1/credits/reversal","POST",{
    intentId:"reversalA",recebimentoOriginalId:orig.id,motivo:"Conferencia"
  });
  assert.equal(r.status,201,await r.text());
  const row=await db.prepare("SELECT d.data_credito,d.valor_recebido_cent,"
    +"d.retencao_confirmada_cent,d.estorno_de_id FROM recebimentos d "
    +"WHERE d.operacao_id='reversalA'").first();
  assert.deepEqual(row,{
    data_credito:"2026-11-07",valor_recebido_cent:2000,
    retencao_confirmada_cent:0,estorno_de_id:orig.id
  });
});
test("workerd/D1 local segunda tentativa de estorno diferente nao duplica",async()=>{
  const orig=await db.prepare("SELECT id FROM recebimentos "
    +"WHERE operacao_id='intentA'").first();
  const r=await http("/r7/companies/e1/credits/reversal","POST",{
    intentId:"reversalB",recebimentoOriginalId:orig.id,motivo:"Segundo"
  });
  assert.equal(r.status,409);
  assert.equal((await db.prepare("SELECT count(*) AS n FROM recebimentos "
    +"WHERE estorno_de_id=?").bind(orig.id).first()).n,1);
});
test("workerd/D1 local nao aceita origem/empresa forjadas no desfazimento",async()=>{
  const r=await http("/r7/companies/e1/payments/undo","POST",{
    intentId:"undo-forge",tituloId:"tpay",expectedVersion:3,
    baixaOriginalId:"qualquer",motivo:"Teste",ator_id:"outro"
  });
  assert.equal(r.status,400);
});


test("workerd/D1 local materializa recorrencia opcional uma vez com vencimento civil",async()=>{
  const r=await http("/r7/companies/e1/recurrences/materialize","POST",{
    intentId:"recRunA",recorrenciaId:"rec_m",competencia:competence,expectedVersion:1
  });
  assert.equal(r.status,201,await r.text());
  const title=await db.prepare("SELECT tipo,competencia,vencimento,valor_nominal_cent FROM "
    +"titulos_pagar WHERE recorrencia_id='rec_m'").first();
  assert.equal(title.tipo,"DIVERSO");
  assert.equal(title.competencia,competence);
  assert.equal(title.vencimento,competence+"-07");
  assert.equal(title.valor_nominal_cent,18000);
  const docs=await db.prepare("SELECT count(*) AS n FROM documento_vinculos_extensao").first();
  assert.equal(docs.n,0);
});
test("workerd/D1 local replay de competencia nao cria titulo novo",async()=>{
  const r=await http("/r7/companies/e1/recurrences/materialize","POST",{
    intentId:"recRunA",recorrenciaId:"rec_m",competencia:competence,expectedVersion:1
  });
  assert.equal(r.status,200);
  assert.equal((await r.json()).replayed,true);
  const titles=await db.prepare("SELECT count(*) AS n FROM titulos_pagar WHERE recorrencia_id='rec_m'").first();
  assert.equal(titles.n,1);
});
test("workerd/D1 local titulo mensal nao duplica competencia com outra intent",async()=>{
  const r=await http("/r7/companies/e1/recurrences/materialize","POST",{
    intentId:"recRunB",recorrenciaId:"rec_m",competencia:competence,expectedVersion:2
  });
  assert.equal(r.status,409);
  assert.equal((await db.prepare("SELECT count(*) AS n FROM titulos_pagar "
    +"WHERE recorrencia_id='rec_m'").first()).n,1);
});
