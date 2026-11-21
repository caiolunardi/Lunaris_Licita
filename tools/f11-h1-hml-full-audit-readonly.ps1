# F11 R140: auditoria completa de ocupacao + integridade D1 HML, SOMENTE LEITURA.
# Antes de qualquer SQL, comprova D1 PROD e HML com UUID diferentes.
# Nao imprime SQL de tabelas internas, credenciais, dados pessoais ou resposta crua.
$ErrorActionPreference='Stop'
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $repo
try {
  & node.exe --test (Join-Path $repo 'tools\f11-h1-hml-full-audit.test.mjs')
  if($LASTEXITCODE -ne 0){throw 'F11_HML_FULL_AUDIT_TESTS_FAILED'}
  $cli=Join-Path $repo 'node_modules\.bin\wrangler.cmd'
  if(-not(Test-Path $cli)){
    Write-Host 'F11_HML_WRANGLER_NOT_INSTALLED: nenhuma instalacao iniciada'
    exit 2
  }
  # Guard de isolamento da H0 reutilizado, sem acesso ao D1 PROD por SQL.
  $raw= & $cli 'd1' 'list' '--json' 2>&1 | Out-String
  if($LASTEXITCODE -ne 0){
    Write-Host 'F11_HML_D1_LIST_FAILED: nenhuma consulta enviada'
    exit 3
  }
  $validator=Join-Path $repo 'tools\f11-h0-d1-list-diagnostic.mjs'
  $status=($raw | & node.exe $validator 2>&1 | Out-String).Trim()
  $code=$LASTEXITCODE
  if($code -ne 0 -or $status -notmatch '"status":"HML_EXISTS_SEPARATE"'){
    Write-Host 'F11_HML_ISOLATION_NOT_CONFIRMED: abortado sem SQL'
    Write-Host $status
    exit 4
  }
  Write-Host 'F11_HML_D1_SEPARATE_VERIFIED: PROD/HML UUIDs distintos'

  $parser=Join-Path $repo 'tools\f11-h1-hml-full-audit.mjs'
  # 1/4: buscar exclusivamente nomes estruturais das tabelas nao internas.
  $schemaSql="SELECT name FROM sqlite_master WHERE type='table' "+
    "AND substr(name,1,7)<>'sqlite_' AND substr(name,1,4)<>'_cf_' ORDER BY name;"
  $out= & $cli 'd1' 'execute' 'lunaris-licita-hml' '--remote' '--json' "--command=$schemaSql" 2>&1 | Out-String
  if($LASTEXITCODE -ne 0){
    Write-Host 'F11_HML_TABLE_LIST_FAILED: sem acesso a dados de negocio'
    exit 5
  }
  $plan=($out | & node.exe $parser 'plan' 2>&1 | Out-String).Trim()
  $code=$LASTEXITCODE
  if($code -ne 0 -or -not $plan.StartsWith('F11_H1_HML_COUNT_PLAN ')){
    Write-Host 'F11_HML_TABLE_PLAN_REJECTED: schema inesperado; nenhuma contagem iniciada'
    exit 6
  }
  try{$info=ConvertFrom-Json -InputObject $plan.Substring('F11_H1_HML_COUNT_PLAN '.Length)}
  catch {
    Write-Host 'F11_HML_TABLE_PLAN_PARSE_ERROR: nenhuma contagem iniciada'
    exit 6
  }
  if($info.status -ne 'PLAN_OK' -or @($info.names).Count -ne 49){
    Write-Host 'F11_HML_TABLE_COUNT_DRIFT: preservar o banco e revisar schema'
    exit 6
  }
  Write-Host 'F11_HML_49_TABLE_NAMES_VALIDATED: schema esperado, sem SQL dinamico inseguro'
  # 2/4: contar todas as 49 tabelas em UMA chamada read-only, sem linhas de negocio.
  $out= & $cli 'd1' 'execute' 'lunaris-licita-hml' '--remote' '--json' "--command=$($info.countSql)" 2>&1 | Out-String
  if($LASTEXITCODE -ne 0){
    Write-Host 'F11_HML_ALL_TABLE_COUNTS_FAILED: nenhum write'
    exit 7
  }
  $nameList=(@($info.names) -join ',')
  $counts=($out | & node.exe $parser 'counts' $nameList 2>&1 | Out-String).Trim()
  $code=$LASTEXITCODE
  Write-Host $counts
  if($code -ne 0){
    Write-Host 'F11_HML_COUNT_DIAGNOSTIC_FAILED: nenhum dado alterado'
    exit 8
  }
  # 3/4: PRAGMA quick_check (nao modifica D1).
  $out= & $cli 'd1' 'execute' 'lunaris-licita-hml' '--remote' '--json' '--command=PRAGMA quick_check;' 2>&1 | Out-String
  if($LASTEXITCODE -ne 0){
    Write-Host 'F11_HML_QUICK_CHECK_EXECUTION_FAILED: integridade nao atestada'
    exit 9
  }
  $quick=($out | & node.exe $parser 'quick' 2>&1 | Out-String).Trim()
  $code=$LASTEXITCODE
  Write-Host $quick
  if($code -ne 0){
    Write-Host 'F11_HML_QUICK_CHECK_NOT_APPROVED'
    exit 10
  }
  # 4/4: PRAGMA foreign_key_check (zero rows = integridade de FKs).
  $out= & $cli 'd1' 'execute' 'lunaris-licita-hml' '--remote' '--json' '--command=PRAGMA foreign_key_check;' 2>&1 | Out-String
  if($LASTEXITCODE -ne 0){
    Write-Host 'F11_HML_FK_CHECK_EXECUTION_FAILED: integridade nao atestada'
    exit 11
  }
  $fk=($out | & node.exe $parser 'fk' 2>&1 | Out-String).Trim()
  $code=$LASTEXITCODE
  Write-Host $fk
  if($code -ne 0){
    Write-Host 'F11_HML_FOREIGN_KEYS_NOT_APPROVED'
    exit 12
  }
  Write-Host 'F11_HML_FULL_READONLY_AUDIT_PASS: 49 tabelas, COUNT e integridade verificados'
  Write-Host 'F11_HML_NO_REMOTE_WRITE: apenas SELECT e PRAGMAs de verificacao no D1 HML'
  Write-Host 'F11_HML_CPU_ACCESS_DRIVE_BACKUP_AND_PROD_NOT_APPROVED'
} finally {Pop-Location}
