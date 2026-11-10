import test from "node:test";
import assert from "node:assert/strict";
import {buildBootstrapSql} from "../../tools/a1-hml-bootstrap.mjs";
test("A1 gerador offline: apenas cadastro sintetico e nenhum comando remoto",()=>{
 const sql=buildBootstrapSql("https://a1test.cloudflareaccess.com","user-id-123");
 assert.match(sql,/TESTE - Empresa Azul/);
 assert.match(sql,/TESTE - Empresa Verde/);
 assert.match(sql,/TESTE - Empresa Consulta/);
 assert.match(sql,/operador-a1@invalid.test/);
 assert.match(sql,/ADMIN/);assert.match(sql,/OPERADOR/);assert.match(sql,/CONSULTA/);
 assert.doesNotMatch(sql,/(DROP|DELETE|UPDATE|ATTACH|PRAGMA|\.remote|wrangler)/i);
});
test("A1 gerador offline: nao aceita identidades invalidas nem injection",()=>{
 for(const [issuer,subject] of [
  ["https://evil.com","id-123"],["https://test.cloudflareaccess.com","x'); DROP TABLE usuarios;--"],
  ["http://test.cloudflareaccess.com","id-123"],
  ["https://test.cloudflareaccess.com",""]
 ])assert.throws(()=>buildBootstrapSql(issuer,subject));
});
