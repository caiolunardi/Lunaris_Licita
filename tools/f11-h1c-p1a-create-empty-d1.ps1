# F11 R146 H1C-P1A — CRIA EXATAMENTE UM D1 NOVO VAZIO. NUNCA IMPORTA SQL.
# Escopo expressamente autorizado pelo gestor: um D1 remoto isolado, sem
# Worker, config update, migrations, flag, Drive/R2, PROD/HML/R142 writes.
# Windows PowerShell 5.1. Se interromper, NUNCA repetir: consultar journal.
param([switch]$ExecuteAuthorizedEmptyLabD1Creation)
$ErrorActionPreference='Stop'
$phase='LOCAL_TESTS'
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $repo
try {
 if(-not $ExecuteAuthorizedEmptyLabD1Creation){
  Write-Host 'F11_R146_NOT_EXECUTED: requer -ExecuteAuthorizedEmptyLabD1Creation'
  exit 2
 }
 $cli=Join-Path $repo 'node_modules\.bin\wrangler.cmd'
 $guard=Join-Path $repo 'tools\f11-h1c-p1a-target-guard.mjs'
 if(-not(Test-Path -LiteralPath $cli) -or -not(Test-Path -LiteralPath $guard)){
  throw 'R146_WRANGLER_OR_GUARD_MISSING'
 }
 if([string]::IsNullOrWhiteSpace($env:LOCALAPPDATA)) { throw 'R146_NO_LOCALAPPDATA' }
 $directory=Join-Path $env:LOCALAPPDATA 'LunarisLicita\H1C'
 $journal=Join-Path $directory 'd1-create-state.json'
 if(Test-Path -LiteralPath $journal){
  Write-Host 'F11_R146_PREVIOUS_ATTEMPT_EXISTS: NÃO REPETIR criação; preservar journal'
  exit 3
 }
 # Local safety checks BEFORE any Cloudflare calls.
 $log=(& node.exe --test '.\tools\f11-h1c-isolation-guard.test.mjs' '.\tools\f11-h1c-p1a-target-guard.test.mjs' 2>&1 | Out-String)
 if($LASTEXITCODE -ne 0){throw 'R146_LOCAL_TESTS_FAILED_NO_REMOTE_ACTION'}
 Write-Host 'F11_R146_LOCAL_TESTS_PASS: 25 testes sintéticos de isolamento/identidade'
 $prodPath=Join-Path $repo 'wrangler.jsonc'
 $hmlPath=Join-Path $repo 'wrangler.hml.jsonc'
 $labPath=Join-Path $repo 'wrangler.f11-h1c.lab.jsonc'
 $paths=@($prodPath,$hmlPath,$labPath)
 $hashes=@($paths | ForEach-Object { (Get-FileHash -LiteralPath $_ -Algorithm SHA256).Hash })
 $prod=Get-Content -LiteralPath $prodPath -Raw | ConvertFrom-Json
 $hml=Get-Content -LiteralPath $hmlPath -Raw | ConvertFrom-Json
 $lab=Get-Content -LiteralPath $labPath -Raw | ConvertFrom-Json
 if($prod.name -ne 'lunaris-licita' -or $prod.limits.cpu_ms -ne 60000 -or
    $prod.d1_databases.Count -ne 1 -or
    $prod.d1_databases[0].database_id -ne '8f844480-af15-4917-9d48-1a0b40e9f7ec' -or
    $hml.name -ne 'lunaris-licita-hml' -or
    $hml.d1_databases[0].database_id -ne '00000000-0000-4000-8000-000000000000' -or
    $lab.name -ne 'lunaris-licita-f11-h1c-lab' -or
    $lab.d1_databases[0].database_id -ne '00000000-0000-4000-8000-000000000000' -or
    $lab.workers_dev -ne $false -or $lab.preview_urls -ne $false){
  throw 'R146_LOCAL_PROD_HML_LAB_GUARD_FAILED'
 }
 function Check-ConfigHashes {
  for($i=0;$i -lt $paths.Count;$i++){
   if((Get-FileHash -LiteralPath $paths[$i] -Algorithm SHA256).Hash -ne $hashes[$i]){
    throw 'R146_ANY_WRANGLER_CONFIG_CHANGED'
   }
  }
 }
 $target='lunaris-licita-f11-h1c-'+(Get-Date).ToUniversalTime().ToString('yyyyMMdd')+
  '-'+[guid]::NewGuid().ToString('N').Substring(0,8)
 $phase='PRECREATE_REMOTE_LIST'
 $raw=(& $cli 'd1' 'list' '--json' 2>&1 | Out-String)
 if($LASTEXITCODE -ne 0){throw 'R146_PRELIST_FAILED'}
 $result=($raw | & node.exe $guard 'before' $target 2>&1 | Out-String).Trim()
 $guardExit=$LASTEXITCODE
 $prefix='F11_R146_TARGET_GUARD '
 if($guardExit -ne 0 -or -not $result.StartsWith($prefix)){
  throw 'R146_PRECREATE_ISOLATION_NOT_PROVED'
 }
 $check=$result.Substring($prefix.Length) | ConvertFrom-Json
 if($check.ok -ne $true -or $check.status -ne 'TARGET_NAME_AVAILABLE_AND_BASES_ISOLATED'){
  throw 'R146_PRECREATE_BASES_NOT_ISOLATED'
 }
 Check-ConfigHashes
 if(Test-Path -LiteralPath $journal){throw 'R146_CREATE_JOURNAL_RACE'}
 Write-Host 'F11_R146_PRECREATE_PASS: PROD/HML/R142 isolados; nenhum D1 H1C preexistente'
 # Persist durable journal before the first remote write. CreateNew prevents
 # replacing a previous journal even if another script raced the precheck.
 New-Item -ItemType Directory -Path $directory -Force | Out-Null
 $state=[ordered]@{
  operation='R146_H1C_P1A_SINGLE_EMPTY_D1'
  targetName=$target
  targetUuid=$null
  createdUtc=(Get-Date).ToUniversalTime().ToString('o')
  stage='CREATE_ATTEMPTED'
  databaseEmptyVerified=$false
  prodHmlR142Changed=$false
  workerDeployed=$false
  labConfigModified=$false
 }
 $payload=[Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $state -Depth 5))
 $fs=[IO.File]::Open($journal,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
 try{$fs.Write($payload,0,$payload.Length)}finally{$fs.Dispose()}
 function Set-R146Stage([string]$newStage){
  $state.stage=$newStage
  [IO.File]::WriteAllText($journal,(ConvertTo-Json -InputObject $state -Depth 5),
   [Text.UTF8Encoding]::new($false))
 }
 $phase='CREATE_ATTEMPTED'
 # ONE remote write, and exactly one D1 creation in this script.
 & $cli 'd1' 'create' $target '--update-config=false' 2>&1 | Out-Null
 if($LASTEXITCODE -ne 0){throw 'R146_CREATE_FAILED_OR_INDETERMINATE_DO_NOT_RETRY'}
 Set-R146Stage 'CREATE_COMMAND_OK'
 Check-ConfigHashes
 $phase='POSTCREATE_REMOTE_LIST'
 $afterRaw=(& $cli 'd1' 'list' '--json' 2>&1 | Out-String)
 if($LASTEXITCODE -ne 0){throw 'R146_POSTLIST_FAILED_DO_NOT_RETRY'}
 $after=($afterRaw | & node.exe $guard 'after' $target 2>&1 | Out-String).Trim()
 $afterExit=$LASTEXITCODE
 if($afterExit -ne 0 -or -not $after.StartsWith($prefix)){
  throw 'R146_POSTCREATE_IDENTITY_UNVERIFIED_DO_NOT_RETRY'
 }
 $verified=$after.Substring($prefix.Length) | ConvertFrom-Json
 if($verified.ok -ne $true -or $verified.status -ne 'H1C_D1_CREATED_ISOLATED' -or
    $verified.targetUuid -notmatch '^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$'){
  throw 'R146_NEW_D1_NOT_ISOLATED_DO_NOT_RETRY'
 }
 $state.targetUuid=$verified.targetUuid
 Set-R146Stage 'CREATED_ISOLATED'
 Write-Host ('F11_R146_D1_CREATED_ISOLATED '+$target)
 $phase='EMPTY_REMOTE_READ'
 $sql="SELECT COUNT(*) AS appTables FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%';"
 $query=(& $cli 'd1' 'execute' $target '--remote' '--json' "--command=$sql" 2>&1 | Out-String)
 if($LASTEXITCODE -ne 0){throw 'R146_READ_ONLY_EMPTY_CHECK_FAILED_DO_NOT_RETRY'}
 $empty=($query | & node.exe $guard 'empty' 2>&1 | Out-String).Trim()
 $emptyExit=$LASTEXITCODE
 if($emptyExit -ne 0 -or -not $empty.StartsWith($prefix)){
  throw 'R146_EMPTY_QUERY_INCONCLUSIVE_DO_NOT_RETRY'
 }
 $emptyObj=$empty.Substring($prefix.Length) | ConvertFrom-Json
 if($emptyObj.ok -ne $true -or $emptyObj.status -ne 'NEW_D1_EMPTY_PASS'){
  throw 'R146_NEW_D1_NOT_PROVEN_EMPTY_DO_NOT_RETRY'
 }
 $state.databaseEmptyVerified=$true
 Set-R146Stage 'VERIFIED_EMPTY'
 Check-ConfigHashes
 Write-Host 'F11_R146_NEW_D1_EMPTY_PASS: 0 tabelas da aplicação, consulta somente leitura'
 Write-Host 'F11_R146_SINGLE_D1_CREATION_COMPLETE: journal privado preservado, não repetir'
 Write-Host 'F11_R146_NO_WORKER_DEPLOY_NO_MIGRATION: PROD/HML/R142 e configs intocados'
}catch{
 # No raw exceptions: Wrangler errors may contain account IDs, tokens or names.
 Write-Host 'F11_R146_HALTED: conservar journal e D1; NAO REPETIR este comando'
 Write-Host ('F11_R146_PHASE '+$phase)
 exit 21
}finally{
 Pop-Location
}
