// Auditoria 27/11/2026 — anexos de boletos migrados visíveis na ficha do título.
// D1 local M001–M018, documentos sintéticos ligados por documento_vinculos (como a F11D grava).
import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {generateKeyPairSync,sign,webcrypto} from "node:crypto";
import {Miniflare} from "miniflare";
import {createFinanceEvidenceHandler} from "../ui/worker/f7-finance-evidence.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const PROD="https://licita.lunaris.dev.br",issuer="https://aud-anexos.cloudflareaccess.com",aud="aud-anexos";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"anexos",alg:"RS256",use:"sig"};
const py=process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3");
const splitSQL=src=>JSON.parse(execFileSync(py,["-c",["import sqlite3,json,sys","s='';a=[]",
 "for line in sys.stdin:","  if line.lstrip().startswith('--'):continue","  s+=line",
 "  if sqlite3.complete_statement(s.strip()):a.append(s.strip());s=''","print(json.dumps(a))"].join("\n")],
 {input:src,encoding:"utf8",maxBuffer:12e6}));
const jwt=sub=>{const now=Math.floor(Date.now()/1000);
 const h=Buffer.from(JSON.stringify({alg:"RS256",kid:jwk.kid})).toString("base64url");
 const p=Buffer.from(JSON.stringify({iss:issuer,aud:[aud],sub,iat:now-1,exp:now+600})).toString("base64url");
 return h+"."+p+"."+sign("RSA-SHA256",Buffer.from(h+"."+p),privateKey).toString("base64url");};
let mf,db,env;
const handler=createFinanceEvidenceHandler({fetchKeys:async()=>new Response(JSON.stringify({keys:[jwk]}))});
const get=(path,sub="admin-a")=>handler(new Request(PROD+path,{headers:{"cf-access-jwt-assertion":jwt(sub)}}),env);
async function linkedDoc(company,doc,owner,papel,col="titulo_pagar_id"){
 const op="op-"+doc,ver="v-"+doc;
 for(const [sql,...b] of [
  ["INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) VALUES(?,?,'F11_ANEXO',?,?,'CONCLUIDA','NATIVO','VALIDADO')",op,company,"0".repeat(64),company==="e1"?"u1":"u2"],
  ["INSERT INTO documentos(id,empresa_id,tipo,titulo,operacao_id,conferencia) VALUES(?,?,?,?,?,'VALIDADO')",doc,company,papel,"Anexo "+doc,op],
  ["INSERT INTO documento_versoes(id,empresa_id,documento_id,numero_versao,nome_original,mime_type,tamanho_bytes,sha256,enviado_por,estado_integridade,operacao_id,conferencia) VALUES(?,?,?,1,?,'application/pdf',1234,?,?,'PENDENTE',?,'VALIDADO')",ver,company,doc,doc+".pdf","a".repeat(64),company==="e1"?"u1":"u2",op],
  ["INSERT INTO documento_localizacoes(id,empresa_id,versao_id,provedor,drive_file_id,status,operacao_id,conferencia) VALUES(?,?,?,'DRIVE',?,'PENDENTE',?,'VALIDADO')","l-"+doc,company,ver,"drive-"+doc,op],
  ["UPDATE documento_localizacoes SET status='VERIFICADO',hash_verificado=?,tamanho_verificado=1234,verificado_em='2026-11-25T00:00:00Z' WHERE id=?","a".repeat(64),"l-"+doc],
  ["UPDATE documento_versoes SET estado_integridade='VERIFICADO',versao=versao+1 WHERE id=?",ver],
  ["UPDATE documentos SET versao_corrente_id=?,versao=versao+1 WHERE id=?",ver,doc],
  ["INSERT INTO documento_vinculos(id,empresa_id,documento_id,papel,"+col+",ativo,operacao_id,conferencia) VALUES(?,?,?,?,?,1,?,'VALIDADO')","k-"+doc,company,doc,papel,owner,op]
 ])try{await db.prepare(sql).bind(...b).run();}catch(e){throw Error(sql.slice(0,60)+" : "+e);}
}
before(async()=>{
 mf=new Miniflare({script:"export default {fetch(){return new Response('x')}}",modules:true,
  compatibilityDate:"2026-08-06",cf:false,d1Databases:{DB:"27110000-0000-4000-8000-0000000000a1"}});
 db=await mf.getD1Database("DB");
 for(const n of readdirSync("migrations").filter(x=>/^00\d\d_.*\.sql$/.test(x)).sort())
  for(const sql of splitSQL(readFileSync("migrations/"+n,"utf8")))await db.prepare(sql).run();
 for(const s of ["INSERT INTO empresas(id,nome) VALUES('e1','Aurora'),('e2','Horizonte')",
  "INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('u1','"+issuer+"','admin-a','a@invalid.test'),('u2','"+issuer+"','admin-b','b@invalid.test'),('u3','"+issuer+"','leitor-a','l@invalid.test')",
  "INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel,ativo) VALUES('u1','e1','ADMIN',1),('u2','e2','ADMIN',1),('u3','e1','CONSULTA',1)",
  "INSERT INTO titulos_pagar(id,empresa_id,tipo,beneficiario,categoria_despesa,valor_nominal_cent,vencimento,pago_legado_status,origem_dado,conferencia) VALUES('t1','e1','DIVERSO','Migrado','Despesas',1000,'2026-12-10','NAO','LEGADO','PENDENTE'),('t2','e2','DIVERSO','Outro','Despesas',1000,'2026-12-10','NAO','LEGADO','PENDENTE'),('t3','e1','DIVERSO','Sem anexo','Despesas',500,'2026-12-11','NAO','LEGADO','PENDENTE')",
  "INSERT INTO orgaos(id,empresa_id,nome,nome_normalizado) VALUES('o1','e1','Órgão','orgao')",
  "INSERT INTO licitacoes(id,empresa_id,orgao_id,numero,numero_normalizado,ano) VALUES('l1','e1','o1','P 1','p 1',2026)"])
  await db.prepare(s).run();
 await linkedDoc("e1","doc-boleto","t1","BOLETO");
 await linkedDoc("e1","doc-comprovante","t1","COMPROVANTE_PAGAMENTO");
 await linkedDoc("e2","doc-e2","t2","BOLETO");
 await linkedDoc("e1","doc-proposta","l1","PROPOSTA","licitacao_id");
 env={DB:db,APP_ORIGIN:PROD,LICITA_PROD_INCOME_ENABLED:"finance_income_v1",LICITA_PROD_F3F7_ENABLED:"f3_f7_live",
  LICITA_DRIVE_CONNECT_ENABLED:"f8_drive_connect_v1",ACCESS_TEAM_DOMAIN:issuer,ACCESS_AUD:aud};
});
after(async()=>{await mf?.dispose();});
test("ficha do boleto migrado lista boleto e comprovante do acervo com rota oficial de download",async()=>{
 const r=await get("/api/v1/companies/e1/finance-evidence/titulo/t1");
 assert.equal(r.status,200,await r.clone().text());
 const v=await r.json();
 assert.deepEqual(v.items,[]);
 assert.deepEqual(v.documents.map(d=>d.papel).sort(),["BOLETO","COMPROVANTE_PAGAMENTO"]);
 for(const d of v.documents){
  assert.equal(d.href,"/api/v1/companies/e1/files/"+d.documento_id+"/versions/"+d.versao_id+"/content");
  assert.equal(d.sha256,"a".repeat(64));assert.equal(d.tamanho_bytes,1234);
 }
 assert.ok(!JSON.stringify(v).includes("drive-"),"identificador do Drive nunca exposto");
});
test("sem vazamento: outra empresa, outro dono, leitor bloqueado por ACL e título sem anexo",async()=>{
 assert.equal((await get("/api/v1/companies/e1/finance-evidence/titulo/t2")).status,404);
 assert.equal((await get("/api/v1/companies/e1/finance-evidence/titulo/t1","admin-b")).status,403);
 const none=await(await get("/api/v1/companies/e1/finance-evidence/titulo/t3")).json();
 assert.deepEqual(none.documents,[]);
 await db.prepare("INSERT INTO r7_acl_bloqueios(id,empresa_id,usuario_id,tipo_entidade,entidade_id,acao,motivo,ator_id,operacao_id) VALUES('b1','e1','u3','DOCUMENTO','doc-boleto','READ','Restrição de teste','u1','op-doc-boleto')").run();
 const leitor=await(await get("/api/v1/companies/e1/finance-evidence/titulo/t1","leitor-a")).json();
 assert.deepEqual(leitor.documents.map(d=>d.papel),["COMPROVANTE_PAGAMENTO"]);
});
