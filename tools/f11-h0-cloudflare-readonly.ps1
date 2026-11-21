# F11 H0 - inventario remoto read-only (Cloudflare D1 somente listagem).
# NUNCA aplica migration, BEGIN, upload, deploy, flags ou le dados de negocio.
# Windows PowerShell 5.1 / Node >=22; executa somente em CLI ja instalada.
$ErrorActionPreference='Stop'
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $repo
try {
  & node.exe --test (Join-Path $repo 'tools\f11-h0-paid-inventory.test.mjs')
  if($LASTEXITCODE -ne 0){throw 'F11_H0_OFFLINE_TESTS_FAILED'}
  & node.exe (Join-Path $repo 'tools\f11-h0-paid-inventory.mjs')
  if($LASTEXITCODE -ne 0){throw 'F11_H0_OFFLINE_PRECHECK_FAILED'}
  $cli=Join-Path $repo 'node_modules\.bin\wrangler.cmd'
  if(-not(Test-Path $cli)){
    Write-Host 'F11_H0_WRANGLER_MISSING: nao ha Wrangler local instalado; sem download automatico'
    exit 2
  }
  # Permitida apenas UMA chamada de listagem; sem query SQL, D1 export,
  # backup, deployment, env alterado ou enumeracao de usuarios.
  $response= & $cli 'd1' 'list' '--json' 2>&1 | Out-String
  if($LASTEXITCODE -ne 0){
    Write-Host 'F11_H0_D1_REMOTE_READ_FAILED: acesso nao verificado; nenhuma escrita'
    exit 3
  }
  $open=$response.IndexOf('[')
  $close=$response.LastIndexOf(']')
  if($open -lt 0 -or $close -le $open){
    Write-Host 'F11_H0_D1_REMOTE_JSON_UNEXPECTED: nenhuma escrita'
    exit 4
  }
  try{$items=@(ConvertFrom-Json -InputObject $response.Substring($open,$close-$open+1))}
  catch {
    Write-Host 'F11_H0_D1_REMOTE_JSON_UNPARSEABLE: nenhuma escrita'
    exit 4
  }
  # O ID do banco PROD ja esta na configuracao versionada; nao imprimir IDs
  # de contas ou bases nem nomes de outros bancos no output.
  $prodConfig=Get-Content -LiteralPath (Join-Path $repo 'wrangler.jsonc') -Raw |
    ConvertFrom-Json
  $expectedProdUuid=$prodConfig.d1_databases[0].database_id
  $prod=@($items | Where-Object {$_.name -eq 'lunaris-licita-prod'})
  $hml=@($items | Where-Object {$_.name -eq 'lunaris-licita-hml'})
  if($prod.Count -ne 1 -or $prod[0].uuid -ne $expectedProdUuid){
    Write-Host 'F11_H0_ACCOUNT_MISMATCH: o D1 de producao esperado nao aparece na conta autenticada'
    exit 5
  }
  if($hml.Count -gt 1){
    Write-Host 'F11_H0_HML_AMBIGUOUS: nomes HML duplicados, bloqueio'
    exit 6
  }
  if($hml.Count -eq 1 -and $hml[0].uuid -eq $prod[0].uuid){
    Write-Host 'F11_H0_D1_SHARED_WITH_PROD: BLOQUEIO; nao executar HML'
    exit 7
  }
  Write-Host 'F11_H0_REMOTE_D1_INVENTORY_PASS: conta correta identificada; nenhum dado de negocio lido'
  if($hml.Count -eq 1) {
    Write-Host 'F11_H0_HML_D1_EXISTS_SEPARATE: banco HML existe, ainda nao vinculado ao config placeholder'
  } else {
    Write-Host 'F11_H0_HML_D1_NOT_FOUND: falta provisionamento HML isolado'
  }
  Write-Host 'F11_H0_CPU_EFFECTIVE_UNVERIFIED: confirmar Workers Paid e limite 60s no dashboard'
  Write-Host 'F11_H0_NO_REMOTE_WRITE: apenas wrangler d1 list --json'
} finally {Pop-Location}
