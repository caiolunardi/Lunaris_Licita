// R142: so resposta sintética de D1, nenhuma chamada externa.
import test from "node:test";
import assert from "node:assert/strict";
import {inspectR142Result} from "./f11-r142-verify.mjs";
const response=(rows,success=true)=>JSON.stringify([{success,results:rows}]);
const schema={appTables:49,triggers:255,indexes:58,views:4};
const counts={empresas:3,usuarios_empresas:3,usuarios:1,operacoes:1,fornecedores:1,eventos_auditoria:1};
test("novo target deve estar vazio",()=>{
 assert.equal(inspectR142Result(response([{appTables:0}]),"empty").status,"NEW_DB_EMPTY_PASS");
 assert.equal(inspectR142Result(response([{appTables:1}]),"empty").status,"TARGET_NOT_EMPTY");
});
test("schema completo no D1 temporario",()=>{
 const x=inspectR142Result(response([schema]),"schema");
 assert.equal(x.status,"SCHEMA_PASS");
 assert.deepEqual(x.counts,schema);
});
test("qualquer trigger ou indice ausente bloqueia schema",()=>{
 assert.equal(inspectR142Result(response([{...schema,triggers:254}]),"schema").status,"SCHEMA_MISMATCH");
 assert.equal(inspectR142Result(response([{...schema,indexes:57}]),"schema").status,"SCHEMA_MISMATCH");
});
test("10 linhas de 6 tabelas sao exigidas",()=>{
 const x=inspectR142Result(response([counts]),"rows");
 assert.equal(x.status,"ROWS_PASS");
 assert.equal(Object.values(x.counts).reduce((a,b)=>a+b,0),10);
});
test("dados divergentes bloqueiam",()=>{
 assert.equal(inspectR142Result(response([{...counts,empresas:2}]),"rows").status,"ROWS_MISMATCH");
});
test("quick_check e integrity_check devem dizer ok",()=>{
 assert.equal(inspectR142Result(response([{quick_check:"ok"}]),"quick").status,"QUICK_PASS");
 assert.equal(inspectR142Result(response([{integrity_check:"ok"}]),"integrity").status,"INTEGRITY_PASS");
 assert.equal(inspectR142Result(response([{integrity_check:"corrupt"}]),"integrity").status,"INTEGRITY_FAILED");
});
test("foreign_key_check sem linha e obrigatorio",()=>{
 assert.equal(inspectR142Result(response([]),"fk").status,"FK_PASS");
 assert.equal(inspectR142Result(response([{table:"secret",rowid:1}]),"fk").status,"FOREIGN_KEY_VIOLATIONS");
});
test("saida malformada nao ecoa segredo",()=>{
 const x=inspectR142Result("Bearer SECRET","schema");
 assert.equal(x.status,"D1_RESPONSE_INVALID");
 assert.ok(!JSON.stringify(x).includes("SECRET"));
});
test("campos pessoais adicionais descartados",()=>{
 const x=inspectR142Result(response([{...counts,email:"private@example.invalid"}]),"rows");
 assert.equal(x.status,"ROWS_PASS");
 assert.ok(!JSON.stringify(x).includes("example.invalid"));
});
test("um retorno D1 sem success nao passa",()=>{
 assert.equal(inspectR142Result(response([schema],false),"schema").status,"D1_RESPONSE_INVALID");
});
