# F11 R149 — preparacao de deploy escuro DIRETO no Worker PROD.
# Executes local tests, UI build, Wrangler deploy --dry-run and READ-ONLY
# deployment status. NO deploy, SQL, migrations, flags, backups or data imports.
$ErrorActionPreference='Stop'
$phase='LOCAL_CONFIG'
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $repo
try{
 $wrangler=Join-Path $repo 'node_modules\.bin\wrangler.cmd'
 $statusParser=Join-Path $repo 'tools\f11-h1b-readonly-parser.mjs'
 $configPath=Join-Path $repo 'wrangler.jsonc'
 $entry=Join-Path $repo 'web\ui\worker\index.mjs'
 $lock=Join-Path $repo 'web\ui\worker\f11-prod-release-gate.mjs'
 if(-not(Test-Path -LiteralPath $wrangler) -or
    -not(Test-Path -LiteralPath $statusParser) -or
    -not(Test-Path -LiteralPath $entry) -or
    -not(Test-Path -LiteralPath $lock)){
  throw 'REQUIRED_FILES_MISSING'
 }
 $branch=(& git branch --show-current | Out-String).Trim()
 if($LASTEXITCODE -ne 0 -or $branch -ne 'feat/f11d-reconciliacao-anexos-20261120'){
  throw 'UNEXPECTED_BRANCH'
 }
 $dirty=(& git status --porcelain --untracked-files=no | Out-String).Trim()
 if($LASTEXITCODE -ne 0 -or $dirty){throw 'DIRTY_TRACKED_WORKTREE'}
 $sha=(& git rev-parse HEAD | Out-String).Trim()
 if($LASTEXITCODE -ne 0 -or $sha -notmatch '^[a-f0-9]{40}$'){throw 'HEAD_INVALID'}
 $prod=Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
 if($prod.name -ne 'lunaris-licita' -or
    $prod.main -ne './web/ui/worker/index.mjs' -or
    $prod.limits.cpu_ms -ne 60000 -or $prod.keep_vars -ne $true -or
    $prod.workers_dev -ne $false -or $prod.preview_urls -ne $false -or
    $prod.d1_databases.Count -ne 1 -or
    $prod.d1_databases[0].database_name -ne 'lunaris-licita-prod' -or
    $prod.d1_databases[0].database_id -ne '8f844480-af15-4917-9d48-1a0b40e9f7ec'){
  throw 'PROD_CONFIG_UNEXPECTED'
 }
 if(@($prod.vars.PSObject.Properties.Name | Where-Object {$_ -match 'F11|SINGLE_OPERATOR'}).Count -gt 0){
  throw 'PROD_F11_FLAG_IN_VERSIONED_CONFIG'
 }
 $entryText=Get-Content -LiteralPath $entry -Raw
 $lockText=Get-Content -LiteralPath $lock -Raw
 if(-not $entryText.Contains('const f11Locked=f11ProdReleaseGate(request);') -or
    -not $entryText.Contains('if(f11Locked)return f11Locked;') -or
    -not $lockText.Contains('const F11_PRODUCTION_ROUTES_LOCKED=true;')){
  throw 'F11_PRODUCTION_LOCK_MISSING'
 }
 $root=Join-Path $env:LOCALAPPDATA 'LunarisLicita\R149'
 if([string]::IsNullOrWhiteSpace($env:LOCALAPPDATA) -or
    $root.StartsWith($repo,[StringComparison]::OrdinalIgnoreCase)){
  throw 'PRIVATE_LOG_DIRECTORY_INVALID'
 }
 New-Item -ItemType Directory -Path $root -Force | Out-Null
 $token=(Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')+'-'+
  [guid]::NewGuid().ToString('N').Substring(0,8)
 $log=Join-Path $root ('predeploy-'+$token+'.log')
 $outdir=Join-Path $root ('dryrun-'+$token)
 function Run-Logged([string]$tag,[scriptblock]$block){
  Add-Content -LiteralPath $log -Value ('### '+$tag)
  # Windows PowerShell 5.1 can turn stderr from successful tools into
  # NativeCommandError under ErrorActionPreference=Stop; exit code is authoritative.
  $prior=$ErrorActionPreference
  try {
   $ErrorActionPreference='Continue'
   & $block 2>&1 | Out-File -FilePath $log -Append -Encoding UTF8
   $nativeExit=$LASTEXITCODE
  } finally {$ErrorActionPreference=$prior}
  if($nativeExit -ne 0){throw ('LOCAL_GATE_FAILED_'+$tag)}
  Write-Host ('F11_R149_'+$tag+'_PASS')
 }
 Write-Host 'F11_R149_STATIC_PROD_LOCK_PASS: worker, D1, CPU 60000 e F11=503'
 $phase='F11_TESTS'
 Run-Logged 'F11_UNIT_TESTS' {
  & node.exe --test 'web/tests/f11-prod-release-gate.test.mjs' 'tools/f11-r148-prod-readonly-parser.test.mjs'
 }
 $phase='F11D_LOCAL_GATES'
 Run-Logged 'F11D_INTEGRATION' { & node.exe 'tools/f11d-http-local-check.mjs' }
 $phase='UI_GATES'
 Run-Logged 'UI_BUILD_AND_TESTS' { & npm.cmd --prefix web/ui run check }
 $phase='DRYRUN'
 Run-Logged 'WRANGLER_DRYRUN' {
  & $wrangler deploy '--dry-run' '--config=wrangler.jsonc' "--outdir=$outdir"
 }
 if(-not(Test-Path -LiteralPath $outdir)){throw 'DRYRUN_OUTPUT_MISSING'}
 $bundles=@(Get-ChildItem -LiteralPath $outdir -Recurse -File |
  Where-Object {$_.Extension -in @('.js','.mjs')})
 if($bundles.Count -lt 1){throw 'DRYRUN_WORKER_BUNDLE_MISSING'}
 $found=$false
 foreach($f in $bundles){
  # Bundled source only, never inspect private data, env, or secrets.
  if((Get-Content -LiteralPath $f.FullName -Raw).Contains('f11_production_release_locked')){
   $found=$true;break
  }
 }
 if(-not $found){throw 'F11_LOCK_NOT_IN_BUNDLED_WORKER'}
 $hash=(Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
 Write-Host 'F11_R149_BUNDLED_F11_LOCK_PASS: pacote de Worker contem trava F11'
 $phase='ACTIVE_DEPLOYMENT_READ'
 $raw=(& $wrangler deployments status --name lunaris-licita --json 2>&1 | Out-String)
 if($LASTEXITCODE -ne 0){throw 'ACTIVE_DEPLOYMENT_STATUS_UNAVAILABLE'}
 $parsed=($raw | & node.exe $statusParser status 2>&1 | Out-String).Trim()
 $parserExit=$LASTEXITCODE
 $prefix='F11_H1B_DEPLOYMENT_JSON '
 if($parserExit -ne 0 -or -not $parsed.StartsWith($prefix)){
  throw 'ACTIVE_DEPLOYMENT_NOT_VERIFIED'
 }
 $info=$parsed.Substring($prefix.Length) | ConvertFrom-Json
 if($info.status -ne 'DEPLOYMENTS_IDENTIFIED' -or
    @($info.versions).Count -lt 1 -or
    @($info.versions).Count -gt 2){
  throw 'ACTIVE_DEPLOYMENT_SHAPE_INVALID'
 }
 $journal=[ordered]@{
  operation='R149_PRODUCTION_DARK_PREDEPLOY_READONLY'
  timestampUTC=(Get-Date).ToUniversalTime().ToString('o')
  gitHead=$sha
  worker='lunaris-licita'
  database='lunaris-licita-prod'
  cpuMs=60000
  f11HardLock=$true
  dryRunBundleSha256=$hash
  activeDeploymentVersions=@($info.versions)
  deploymentPerformed=$false
  migrationPerformed=$false
  productionBackupVerified=$false
 }
 $private=Join-Path $root ('predeploy-'+$token+'.json')
 [IO.File]::WriteAllText($private,
  (ConvertTo-Json -InputObject $journal -Depth 10),
  [Text.UTF8Encoding]::new($false))
 Write-Host 'F11_R149_ACTIVE_PROD_VERSION_SAVED_PRIVATE: identificadores em journal local'
 Write-Host 'F11_R149_PROD_BACKUP_PENDING: nao publicar antes de backup e gate posterior'
 Write-Host 'F11_R149_NO_REMOTE_WRITE: dry-run local e status remoto somente leitura; nenhum deploy'
}catch{
 # Logs stay private, never emit raw Wrangler/API/test output.
 Write-Host 'F11_R149_HALTED: gate inconclusivo; nao fazer deploy'
 Write-Host ('F11_R149_PHASE '+$phase)
 exit 21
}finally{Pop-Location}
