// R142: gates estaticos, sem executar PowerShell, CLI Cloudflare ou SQL.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const s=readFileSync(new URL("./f11-r142-create-import-restore.ps1",import.meta.url),"utf8");
test("R142 necessita opt-in explicito; sem ele nao executa",()=>{
 assert.match(s,/param\(\[switch\]\$ExecuteAuthorizedRestore\)/);
 assert.match(s,/if\(-not \$ExecuteAuthorizedRestore\)/);
});
test("R142 valida SHA e tamanho imutaveis da R141",()=>{
 assert.match(s,/21af63c4065f62b7cf431a4203d588eb492e38b423b488d3910800aa1e1fe725/);
 assert.match(s,/209011/);
 assert.match(s,/Get-FileHash -LiteralPath \$sqlPath -Algorithm SHA256/);
});
test("R142 le backup privado fora de GitHub",()=>{
 assert.match(s,/\$env:LOCALAPPDATA/);
 assert.match(s,/LunarisLicita\\HML-Backups/);
 assert.doesNotMatch(s,/https:\/\/github\.com|\/mnt\/data/);
});
test("R142 impede criacao repetida por journal",()=>{
 assert.match(s,/if\(Test-Path -LiteralPath \$stateFile\)/);
 assert.match(s,/PREVIOUS_ATTEMPT_EXISTS/);
 assert.ok(s.indexOf("PREVIOUS_ATTEMPT_EXISTS")<s.indexOf("'create' $target"));
 assert.match(s,/Set-R142Stage 'CREATE_REQUESTED'/);
 assert.match(s,/Set-R142Stage 'IMPORT_ATTEMPTED'/);
});
test("R142 nunca altera configuracao Wrangler",()=>{
 assert.match(s,/'--update-config=false'/);
 assert.match(s,/Assert-NoConfigMutation/);
 assert.match(s,/wrangler\.jsonc/);
 assert.match(s,/wrangler\.hml\.jsonc/);
});
test("R142 confere target antes e depois de CREATE e antes de IMPORT",()=>{
 assert.match(s,/\$targetGuard \$target 'before'/);
 assert.match(s,/\$targetGuard \$target 'after'/);
 assert.match(s,/\$targetGuard \$target 'after' \$state\.targetUuid/);
});
test("R142 DDL/DML remoto so pode ser IMPORT --file no target unico",()=>{
 assert.match(s,/& \$cli 'd1' 'create' \$target/);
 assert.match(s,/& \$cli 'd1' 'execute' \$target '--remote' "--file=\$sqlPath"/);
 assert.doesNotMatch(s,/& \$cli 'd1' 'execute' 'lunaris-licita-prod'/);
 assert.doesNotMatch(s,/& \$cli 'd1' 'execute' 'lunaris-licita-hml'/);
});
test("R142 nao deleta bancos, nao faz deploy, migrations ou BEGIN",()=>{
 assert.doesNotMatch(s,/& \$cli 'd1' '(?:delete|migrations|time-travel)'/);
 assert.doesNotMatch(s,/& \$cli '(?:deploy|rollback)'/);
 assert.doesNotMatch(s,/& \$cli 'd1' 'execute' .*BEGIN/);
});
test("R142 exige target vazio e valida schema, 10 linhas e integridade",()=>{
 for(const v of ["'empty'","'schema'","'rows'","'quick'","'integrity'","'fk'"])
  assert.ok(s.includes(v),"missing "+v);
 assert.match(s,/D1_RESTORE_STRUCTURAL_PASS/);
});
test("R142 nao declara comparacao logica completa antes de reexport",()=>{
 assert.match(s,/restoreCloudVerified=\$false/);
 assert.match(s,/structuralCountsIntegrityVerified=\$true/);
 assert.doesNotMatch(s,/restoreCloudVerified=\$true/);
});
test("R142 esconde SQL e respostas Wrangler",()=>{
 assert.match(s,/2>&1 \| Out-Null/);
 assert.doesNotMatch(s,/Write-Host \$raw|Write-Host \$sqlPath/);
});
test("R142 nao remove D1 temporario ao finalizar",()=>{
 assert.match(s,/NO_CLEANUP/);
 assert.doesNotMatch(s,/Remove-Item.*stateFile|& \$cli 'd1' 'delete'/);
});
