// R141: inspeção estática da ferramenta; NUNCA executa Wrangler, D1 ou exportação.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const code=readFileSync(new URL("./f11-hml-export-local.ps1",import.meta.url),"utf8");
test("backup R141 exige consentimento operacional explicito",()=>{
 assert.match(code,/param\(\[switch\]\$ConfirmHmlExport\)/);
 assert.match(code,/if\(-not \$ConfirmHmlExport\)/);
 assert.match(code,/F11_R141_EXPORT_NOT_AUTHORIZED/);
});
test("exportacao aponta apenas para o D1 HML, nunca PROD",()=>{
 assert.match(code,/& \$cli 'd1' 'export' 'lunaris-licita-hml'/);
 assert.doesNotMatch(code,/& \$cli 'd1' 'export' 'lunaris-licita-prod'/);
});
test("verifica lista e separacao de UUID antes de exportar",()=>{
 assert.match(code,/f11-h0-d1-list-diagnostic\.mjs/);
 assert.match(code,/HML_EXISTS_SEPARATE/);
 assert.ok(code.indexOf("HML_EXISTS_SEPARATE")<code.indexOf("'export' 'lunaris-licita-hml'"));
});
test("nao executa SQL, migracao, deploy nem restore",()=>{
 assert.doesNotMatch(code,/& \$cli 'd1' '(?:execute|delete|migrations|time-travel)'/);
 assert.doesNotMatch(code,/& \$cli '(?:deploy|rollback)'/);
});
test("backup local fora do repo, inclui schema e dados e SHA256",()=>{
 assert.match(code,/\$env:LOCALAPPDATA/);
 assert.match(code,/--remote/);
 assert.match(code,/--output=\$temp/);
 assert.doesNotMatch(code,/--no-data|--no-schema/);
 assert.match(code,/Get-FileHash -LiteralPath \$temp -Algorithm SHA256/);
 assert.match(code,/restoreTested=\$false/);
});
test("nunca publica conteudo SQL nos logs",()=>{
 assert.match(code,/2>&1 \| Out-Null/);
 assert.match(code,/DATA_PRIVATE/);
 assert.doesNotMatch(code,/Get-Content .*\$temp|Get-Content .*\$final/);
});
