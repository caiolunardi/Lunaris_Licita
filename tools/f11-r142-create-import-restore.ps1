# R142 — criar EXATAMENTE 1 D1 novo e importar exclusivamente nele o backup HML.
# Nenhum D1 existente pode ser alterado. Sem restore/delete/deploy/migrations/Workers.
# Execute uma vez com -ExecuteAuthorizedRestore (autorização já concedida pelo gestor).
param([switch]$ExecuteAuthorizedRestore)
$ErrorActionPreference='Stop'
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $repo
try {
  if(-not $ExecuteAuthorizedRestore){
    Write-Host 'F11_R142_NOT_EXECUTED: use -ExecuteAuthorizedRestore para criar 1 D1 isolado e importar backup HML'
    exit 2
  }
  & node.exe --test (Join-Path $repo 'tools\f11-r142-target-guard.test.mjs') (Join-Path $repo 'tools\f11-r142-verify.test.mjs') (Join-Path $repo 'tools\f11-r142-create-import-restore.test.mjs')
  if($LASTEXITCODE -ne 0){throw 'R142_LOCAL_GATES_FAILED_NO_REMOTE_ACTION'}
  Write-Host 'F11_R142_LOCAL_GATES_PASS: validadores e escopo verificados'
  $cli=Join-Path $repo 'node_modules\.bin\wrangler.cmd'
  $targetGuard=Join-Path $repo 'tools\f11-r142-target-guard.mjs'
  $verifier=Join-Path $repo 'tools\f11-r142-verify.mjs'
  if(-not(Test-Path -LiteralPath $cli)){throw 'WRANGLER_NOT_INSTALLED'}
  if([string]::IsNullOrWhiteSpace($env:LOCALAPPDATA)){throw 'LOCALAPPDATA_UNAVAILABLE'}
  $backupRoot=Join-Path $env:LOCALAPPDATA 'LunarisLicita\HML-Backups'
  $stateRoot=Join-Path $env:LOCALAPPDATA 'LunarisLicita\R142'
  $stateFile=Join-Path $stateRoot 'restore-state.json'
  if(Test-Path -LiteralPath $stateFile){
    Write-Host 'F11_R142_PREVIOUS_ATTEMPT_EXISTS: nao repetir criacao/importacao'
    Write-Host ('F11_R142_LOCAL_JOURNAL '+$stateFile)
    exit 3
  }
  if(-not(Test-Path -LiteralPath $backupRoot)){throw 'PRIVATE_BACKUP_NOT_FOUND'}
  # Selecionar apenas o manifesto da R141 pelo SHA ja validado no Git.
  $expectedHash='21af63c4065f62b7cf431a4203d588eb492e38b423b488d3910800aa1e1fe725'
  $manifestsFound=@()
  foreach($entry in @(Get-ChildItem -LiteralPath $backupRoot -File -Filter '*.manifest.json')){
    try{$m=Get-Content -LiteralPath $entry.FullName -Raw | ConvertFrom-Json}
    catch{continue}
    if($m.source -eq 'lunaris-licita-hml' -and
       $m.kind -eq 'remote_d1_export_schema_and_data' -and
       $m.sha256 -eq $expectedHash -and
       $m.bytes -eq 209011 -and
       $m.restoreTested -eq $false -and $m.migrationApproved -eq $false){
      $manifestsFound+=@([pscustomobject]@{manifest=$entry.FullName;data=$m})
    }
  }
  if($manifestsFound.Count -ne 1){throw 'R141_MANIFEST_NOT_UNIQUE_OR_ABSENT'}
  $selected=$manifestsFound[0].data
  if($selected.fileName -notmatch '^lunaris-licita-hml-\d{8}T\d{6}Z-[a-f0-9]{8}\.sql$'){
    throw 'R141_BACKUP_NAME_INVALID'
  }
  $sqlPath=Join-Path $backupRoot ([IO.Path]::GetFileName($selected.fileName))
  if(-not(Test-Path -LiteralPath $sqlPath)){throw 'R141_BACKUP_SQL_NOT_FOUND'}
  $item=Get-Item -LiteralPath $sqlPath
  if($item.Length -ne 209011){throw 'R141_BACKUP_SIZE_CHANGED'}
  if((Get-FileHash -LiteralPath $sqlPath -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expectedHash){
    throw 'R141_BACKUP_HASH_MISMATCH'
  }
  $prodPath=Join-Path $repo 'wrangler.jsonc'
  $hmlPath=Join-Path $repo 'wrangler.hml.jsonc'
  $prodHash=(Get-FileHash -LiteralPath $prodPath -Algorithm SHA256).Hash
  $hmlHash=(Get-FileHash -LiteralPath $hmlPath -Algorithm SHA256).Hash
  $target='lunaris-licita-r142-restore-'+(Get-Date).ToUniversalTime().ToString('yyyyMMdd')+'-'+[guid]::NewGuid().ToString('N').Substring(0,8)
  $raw= & $cli 'd1' 'list' '--json' 2>&1 | Out-String
  if($LASTEXITCODE -ne 0){throw 'D1_LIST_PRECREATE_FAILED'}
  $check=($raw | & node.exe $targetGuard $target 'before' 2>&1 | Out-String).Trim()
  if($LASTEXITCODE -ne 0 -or -not $check.StartsWith('F11_R142_TARGET_GUARD ')){
    throw 'TARGET_PRECREATE_CHECK_FAILED'
  }
  $pre=$check.Substring('F11_R142_TARGET_GUARD '.Length) | ConvertFrom-Json
  if(-not $pre.ok -or $pre.status -ne 'TARGET_NAME_AVAILABLE'){
    throw 'TARGET_NAME_NOT_AVAILABLE'
  }
  Write-Host 'F11_R142_PREFLIGHT_PASS: PROD e HML isolados, backup R141 SHA correto, destino inedito'
  # Journal privado antes de criar; falhas nunca criam um segundo banco ao reexecutar.
  New-Item -ItemType Directory -Path $stateRoot -Force | Out-Null
  $state=[ordered]@{
    targetName=$target
    targetUuid=$null
    expectedSourceSha256=$expectedHash
    expectedSourceBytes=209011
    createdUtc=(Get-Date).ToUniversalTime().ToString('o')
    stage='PREPARED'
    structuralCountsIntegrityVerified=$false
    restoreCloudVerified=$false
    migrationApproved=$false
  }
  function Set-R142Stage([string]$stageValue){
    $state.stage=$stageValue
    [IO.File]::WriteAllText($stateFile,(ConvertTo-Json -InputObject $state -Depth 4),[Text.UTF8Encoding]::new($false))
  }
  function Assert-NoConfigMutation {
    $p=(Get-FileHash -LiteralPath $prodPath -Algorithm SHA256).Hash
    $h=(Get-FileHash -LiteralPath $hmlPath -Algorithm SHA256).Hash
    if($p -ne $prodHash -or $h -ne $hmlHash){throw 'WRANGLER_CONFIG_CHANGED_ABORT'}
  }
  function Require-R142Query([string]$mode,[string]$sql){
    $result= & $cli 'd1' 'execute' $target '--remote' '--json' "--command=$sql" 2>&1 | Out-String
    if($LASTEXITCODE -ne 0){throw ('R142_REMOTE_'+$mode+'_SQL_FAILED')}
    $parsed=($result | & node.exe $verifier $mode 2>&1 | Out-String).Trim()
    if($LASTEXITCODE -ne 0 -or -not $parsed.StartsWith('F11_R142_VERIFY ')){
      throw ('R142_REMOTE_'+$mode+'_VERIFY_FAILED')
    }
    $obj=$parsed.Substring('F11_R142_VERIFY '.Length) | ConvertFrom-Json
    if(-not $obj.ok){throw ('R142_REMOTE_'+$mode+'_MISMATCH')}
    Write-Host $parsed
  }
  Set-R142Stage 'CREATE_REQUESTED'
  # A flag impede qualquer alteracao nos arquivos wrangler do repositorio.
  # O output bruto Wrangler nao e exibido (pode conter dados de conta).
  & $cli 'd1' 'create' $target '--update-config=false' 2>&1 | Out-Null
  if($LASTEXITCODE -ne 0){throw 'D1_CREATE_FAILED_OR_INDETERMINATE'}
  Set-R142Stage 'CREATE_COMMAND_OK'
  Assert-NoConfigMutation
  $raw= & $cli 'd1' 'list' '--json' 2>&1 | Out-String
  if($LASTEXITCODE -ne 0){throw 'D1_POSTCREATE_LIST_FAILED'}
  $check=($raw | & node.exe $targetGuard $target 'after' 2>&1 | Out-String).Trim()
  if($LASTEXITCODE -ne 0 -or -not $check.StartsWith('F11_R142_TARGET_GUARD ')){
    throw 'D1_POSTCREATE_TARGET_GUARD_FAILED'
  }
  $post=$check.Substring('F11_R142_TARGET_GUARD '.Length) | ConvertFrom-Json
  if(-not $post.ok -or $post.status -ne 'TARGET_CREATED_SEPARATE' -or -not $post.targetUuid){
    throw 'D1_POSTCREATE_IDENTITY_INCONCLUSIVE'
  }
  $state.targetUuid=$post.targetUuid
  Set-R142Stage 'CREATED_ISOLATED'
  Write-Host ('F11_R142_D1_CREATED_ISOLATED '+$target)
  # Nao se pode importar em D1 que contenha uma unica tabela de aplicacao.
  Require-R142Query 'empty' "SELECT COUNT(*) AS appTables FROM sqlite_master WHERE type='table' AND substr(name,1,7)<>'sqlite_' AND substr(name,1,4)<>'_cf_';"
  Assert-NoConfigMutation
  if((Get-FileHash -LiteralPath $sqlPath -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expectedHash){
    throw 'R141_BACKUP_CHANGED_BEFORE_IMPORT'
  }
  # Novo guard imediatamente antes da unica operacao de escrita de SQL.
  $raw= & $cli 'd1' 'list' '--json' 2>&1 | Out-String
  if($LASTEXITCODE -ne 0){throw 'PREIMPORT_D1_LIST_FAILED'}
  $check=($raw | & node.exe $targetGuard $target 'after' $state.targetUuid 2>&1 | Out-String).Trim()
  if($LASTEXITCODE -ne 0 -or -not $check.StartsWith('F11_R142_TARGET_GUARD ')){
    throw 'PREIMPORT_TARGET_IDENTITY_FAILED'
  }
  $im=$check.Substring('F11_R142_TARGET_GUARD '.Length) | ConvertFrom-Json
  if(-not $im.ok -or $im.status -ne 'TARGET_CREATED_SEPARATE'){
    throw 'PREIMPORT_PROD_HML_ISOLATION_FAILED'
  }
  Set-R142Stage 'IMPORT_ATTEMPTED'
  # IMPORT autorizada exclusivamente neste banco novo, sem bindings.
  & $cli 'd1' 'execute' $target '--remote' "--file=$sqlPath" '--yes' 2>&1 | Out-Null
  if($LASTEXITCODE -ne 0){throw 'D1_IMPORT_FAILED_OR_PARTIAL_DO_NOT_RETRY'}
  Set-R142Stage 'IMPORT_COMMAND_OK'
  Write-Host 'F11_R142_IMPORT_COMMAND_OK: SQL aplicado somente ao D1 novo'
  Assert-NoConfigMutation
  $schemaSql="SELECT (SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND substr(name,1,7)<>'sqlite_' AND substr(name,1,4)<>'_cf_') AS appTables,"+
    "(SELECT COUNT(*) FROM sqlite_master WHERE type='trigger') AS triggers,"+
    "(SELECT COUNT(*) FROM sqlite_master WHERE type='index' AND substr(name,1,7)<>'sqlite_') AS indexes,"+
    "(SELECT COUNT(*) FROM sqlite_master WHERE type='view') AS views;"
  Require-R142Query 'schema' $schemaSql
  $countsSql="SELECT (SELECT COUNT(*) FROM empresas) AS empresas,"+
    "(SELECT COUNT(*) FROM usuarios_empresas) AS usuarios_empresas,"+
    "(SELECT COUNT(*) FROM usuarios) AS usuarios,"+
    "(SELECT COUNT(*) FROM operacoes) AS operacoes,"+
    "(SELECT COUNT(*) FROM fornecedores) AS fornecedores,"+
    "(SELECT COUNT(*) FROM eventos_auditoria) AS eventos_auditoria;"
  Require-R142Query 'rows' $countsSql
  Require-R142Query 'quick' 'PRAGMA quick_check;'
  Require-R142Query 'integrity' 'PRAGMA integrity_check;'
  Require-R142Query 'fk' 'PRAGMA foreign_key_check;'
  Set-R142Stage 'RESTORE_COUNTS_INTEGRITY_PASS'
  $state.structuralCountsIntegrityVerified=$true
  Set-R142Stage 'RESTORE_COUNTS_INTEGRITY_PASS'
  Write-Host 'F11_R142_D1_RESTORE_STRUCTURAL_PASS: D1 temporario, estrutura, 10 registros e integridade aprovados'
  Write-Host ('F11_R142_TEMP_D1_NAME '+$target)
  Write-Host ('F11_R142_LOCAL_JOURNAL '+$stateFile)
  Write-Host 'F11_R142_NO_PROD_HML_WRITE: PROD/HML originais e Worker intocados'
  Write-Host 'F11_R142_NO_CLEANUP: D1 temporario preservado, sem delete ou migrations'
} catch {
  # Nao imprimir excecoes externas, respostas Wrangler ou caminhos de arquivos SQL.
  Write-Host 'F11_R142_HALTED: confira estado/journal local e mande SOMENTE as linhas F11_R142'
  if($stateFile -and (Test-Path -LiteralPath $stateFile)){
    Write-Host ('F11_R142_LOCAL_JOURNAL '+$stateFile)
    try{
      $v=Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json
      Write-Host ('F11_R142_STATE '+$v.stage)
      Write-Host ('F11_R142_TEMP_D1_NAME '+$v.targetName)
    }catch{Write-Host 'F11_R142_STATE_UNREADABLE'}
  } else {
    Write-Host 'F11_R142_NO_REMOTE_CREATION_CONFIRMED_BY_SCRIPT'
  }
  exit 20
} finally {Pop-Location}
