# R144 H1B: READ ONLY Workers active versions and explicit CPU limits.
# No D1 commands, no Workers write, no deploy, no secrets or raw API payload echo.
# PowerShell 5.1, Wrangler local, Node >=22.
$ErrorActionPreference='Stop'
$phase='LOCAL_PREFLIGHT'
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $repo
try{
 $wrangler=Join-Path $repo 'node_modules\.bin\wrangler.cmd'
 $parser=Join-Path $repo 'tools\f11-h1b-readonly-parser.mjs'
 $tests=Join-Path $repo 'tools\f11-h1b-readonly-parser.test.mjs'
 if(-not(Test-Path -LiteralPath $wrangler) -or
    -not(Test-Path -LiteralPath $parser) -or
    -not(Test-Path -LiteralPath $tests)){
  throw 'H1B_REQUIRED_TOOLS_MISSING'
 }
 $p=Get-Content -LiteralPath (Join-Path $repo 'wrangler.jsonc') -Raw | ConvertFrom-Json
 $h=Get-Content -LiteralPath (Join-Path $repo 'wrangler.hml.jsonc') -Raw | ConvertFrom-Json
 if($p.name -ne 'lunaris-licita' -or
    $p.d1_databases[0].database_name -ne 'lunaris-licita-prod' -or
    $h.name -ne 'lunaris-licita-hml' -or
    $h.d1_databases[0].database_id -ne '00000000-0000-4000-8000-000000000000'){
  throw 'H1B_LOCAL_CONFIG_GUARD_FAILED'
 }
 if($p.limits.cpu_ms -ne 60000){throw 'H1B_REPOSITORY_CPU_60000_MISSING'}
 Write-Host 'F11_H1B_REPO_CPU_DECLARED_60000: nao comprova consumo CPU remoto'
 $testRaw=(& node.exe --test $tests 2>&1 | Out-String)
 if($LASTEXITCODE -ne 0){throw 'H1B_LOCAL_PARSER_TESTS_FAILED'}
 Write-Host 'F11_H1B_LOCAL_TESTS_PASS: 8 testes de sanitizacao'
 $phase='DEPLOYMENTS_STATUS_READ'
 $raw=(& $wrangler deployments status --name lunaris-licita --json 2>&1 | Out-String)
 if($LASTEXITCODE -ne 0){throw 'H1B_READ_ONLY_DEPLOYMENTS_STATUS_FAILED'}
 $parsed=($raw | & node.exe $parser status 2>&1 | Out-String).Trim()
 $parseExit=$LASTEXITCODE
 $prefix='F11_H1B_DEPLOYMENT_JSON '
 if($parseExit -ne 0 -or -not $parsed.StartsWith($prefix)){
  throw 'H1B_DEPLOYMENT_JSON_INCOMPATIBLE'
 }
 $deployment=$parsed.Substring($prefix.Length) | ConvertFrom-Json
 if($deployment.status -ne 'DEPLOYMENTS_IDENTIFIED'){
  throw 'H1B_DEPLOYMENT_NOT_VERIFIED'
 }
 $versions=@($deployment.versions)
 if($versions.Count -lt 1 -or $versions.Count -gt 2){
  throw 'H1B_UNEXPECTED_ACTIVE_VERSIONS'
 }
 Write-Host ('F11_H1B_ACTIVE_DEPLOYMENTS_PASS: versoes='+$versions.Count+' trafego=100pct')
 $cpu=@()
 for($i=0;$i -lt $versions.Count;$i++){
  $phase='VERSION_DETAILS_READ'
  $id=[string]$versions[$i].id
  if($id -notmatch '^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$'){
   throw 'H1B_VERSION_ID_NOT_VALID'
  }
  $detailRaw=(& $wrangler versions view $id --name lunaris-licita --json 2>&1 | Out-String)
  if($LASTEXITCODE -ne 0){throw 'H1B_READ_ONLY_VERSION_VIEW_FAILED'}
  $view=($detailRaw | & node.exe $parser version 2>&1 | Out-String).Trim()
  $viewExit=$LASTEXITCODE
  $vp='F11_H1B_VERSION_JSON '
  if($viewExit -ne 0 -or -not $view.StartsWith($vp)){
   throw 'H1B_VERSION_JSON_INCOMPATIBLE'
  }
  $v=$view.Substring($vp.Length) | ConvertFrom-Json
  if($v.status -eq 'CPU_DECLARED_IN_VERSION_METADATA' -and $v.cpuMs -ge 1){
   $cpu+=@([int]$v.cpuMs)
   Write-Host ('F11_H1B_VERSION_CPU_METADATA: indice='+($i+1)+
    ' trafegoPct='+$versions[$i].percentage+' cpuMs='+$v.cpuMs)
  }elseif($v.status -eq 'CPU_NOT_EXPOSED_IN_VERSION_VIEW'){
   $cpu+=@(0)
   Write-Host ('F11_H1B_VERSION_CPU_UNEXPOSED: indice='+($i+1)+
    ' trafegoPct='+$versions[$i].percentage)
  }else{
   throw 'H1B_VERSION_CPU_SHAPE_INVALID'
  }
 }
 $phase='COMPLETE'
 if(@($cpu | Where-Object {$_ -eq 60000}).Count -eq $versions.Count){
  Write-Host 'F11_H1B_CPU_METADATA_60000_ALL_ACTIVE_PASS: limite declarado nas versoes ativas, ainda sem medicao real'
 }elseif(@($cpu | Where-Object {$_ -eq 0}).Count -gt 0){
  Write-Host 'F11_H1B_CPU_LIMIT_NOT_CONFIRMED: versao nao expõe cpu_ms; conferir Cloudflare Dashboard Workers Settings'
 }else{
  Write-Host ('F11_H1B_CPU_METADATA_NOT_60000: limites declarados em versoes ativas='+($cpu -join ','))
 }
 Write-Host 'F11_H1B_NO_REMOTE_WRITE: consulta apenas deployments status e versions view; PROD/HML/Worker intocados'
}catch{
 # Suppress underlying Wrangler messages, JSON, bindings, env, tokens and secrets.
 Write-Host 'F11_H1B_HALTED: inspeção interrompida, sem alterações remotas'
 Write-Host ('F11_H1B_PHASE '+$phase)
 exit 21
}finally{
 Pop-Location
}
