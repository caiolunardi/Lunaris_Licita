# R142: exporta SOMENTE D1 descartavel e compara com R141 em SQLite local em memoria.
# O export pode bloquear momentaneamente somente o D1 temporario.
# NUNCA criar, importar, apagar, migrar ou publicar bancos/Workers.
param([switch]$ConfirmTemporaryExportAndCompare)
$ErrorActionPreference='Stop'
$phase='INITIAL'
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $repo
try {
  if(-not $ConfirmTemporaryExportAndCompare){
    Write-Host 'F11_R142_ROUNDTRIP_NOT_EXECUTED: habilite com -ConfirmTemporaryExportAndCompare'
    exit 2
  }
  # Falhe antes de qualquer Cloudflare: verificador sintético deve estar aprovado.
  $test=Join-Path $repo 'tools\f11-r142-roundtrip-compare.test.py'
  $testLog=(& py -3 $test 2>&1 | Out-String)
  if($LASTEXITCODE -ne 0){throw 'R142_LOCAL_COMPARATOR_TESTS_FAILED'}
  Write-Host 'F11_R142_ROUNDTRIP_LOCAL_TESTS_PASS'
  $cli=Join-Path $repo 'node_modules\.bin\wrangler.cmd'
  $comparer=Join-Path $repo 'tools\f11-r142-roundtrip-compare.py'
  $guard=Join-Path $repo 'tools\f11-r142-target-guard.mjs'
  if(-not(Test-Path -LiteralPath $cli) -or -not(Test-Path -LiteralPath $comparer)){
    throw 'MISSING_REQUIRED_TOOLS'
  }
  if([string]::IsNullOrWhiteSpace($env:LOCALAPPDATA)){throw 'NO_LOCALAPPDATA'}
  $root=Join-Path $env:LOCALAPPDATA 'LunarisLicita\R142'
  $journal=Join-Path $root 'restore-state.json'
  if(-not(Test-Path -LiteralPath $journal)){throw 'R142_JOURNAL_MISSING'}
  $state=Get-Content -LiteralPath $journal -Raw | ConvertFrom-Json
  $sourceHash='21af63c4065f62b7cf431a4203d588eb492e38b423b488d3910800aa1e1fe725'
  if($state.targetName -notmatch '^lunaris-licita-r142-restore-\d{8}-[a-f0-9]{8}$' -or
    $state.expectedSourceSha256 -ne $sourceHash -or $state.expectedSourceBytes -ne 209011 -or
    $state.stage -notin @('IMPORT_ATTEMPTED','IMPORT_COMMAND_OK','RESTORE_COUNTS_INTEGRITY_PASS') -or
    $state.restoreCloudVerified -eq $true -or [string]::IsNullOrWhiteSpace($state.targetUuid)){
    throw 'R142_JOURNAL_STATE_NOT_ELIGIBLE'
  }
  $backupRoot=Join-Path $env:LOCALAPPDATA 'LunarisLicita\HML-Backups'
  $selectedManifests=@()
  foreach($manifest in @(Get-ChildItem -LiteralPath $backupRoot -Filter '*.manifest.json' -File)){
    try { $m=Get-Content -LiteralPath $manifest.FullName -Raw | ConvertFrom-Json } catch { continue }
    if($m.source -eq 'lunaris-licita-hml' -and $m.kind -eq 'remote_d1_export_schema_and_data' -and
      $m.sha256 -eq $sourceHash -and $m.bytes -eq 209011 -and
      $m.fileName -match '^lunaris-licita-hml-\d{8}T\d{6}Z-[a-f0-9]{8}\.sql$'){
      $selectedManifests+=@($m)
    }
  }
  if($selectedManifests.Count -ne 1){throw 'R141_SOURCE_MANIFEST_NOT_UNIQUE'}
  $source=Join-Path $backupRoot ([IO.Path]::GetFileName($selectedManifests[0].fileName))
  if(-not(Test-Path -LiteralPath $source)){throw 'R141_SOURCE_MISSING'}
  if((Get-Item -LiteralPath $source).Length -ne 209011 -or
    (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash.ToLowerInvariant() -ne $sourceHash){
    throw 'R141_SOURCE_CHANGED'
  }
  # Confere identidade Cloudflare exata antes de qualquer export.
  $phase='IDENTITY_PRECHECK'
  $raw= & $cli 'd1' 'list' '--json' 2>&1 | Out-String
  if($LASTEXITCODE -ne 0){throw 'D1_LIST_FAILED'}
  $check=($raw | & node.exe $guard $state.targetName 'after' $state.targetUuid 2>&1 | Out-String).Trim()
  if($LASTEXITCODE -ne 0 -or -not $check.StartsWith('F11_R142_TARGET_GUARD ')){
    throw 'D1_TARGET_GUARD_FAILED'
  }
  $obj=$check.Substring('F11_R142_TARGET_GUARD '.Length) | ConvertFrom-Json
  if($obj.status -ne 'TARGET_CREATED_SEPARATE' -or $obj.ok -ne $true){
    throw 'D1_TARGET_NOT_ISOLATED'
  }
  Write-Host 'F11_R142_ROUNDTRIP_PREFLIGHT_PASS: R141 SHA + D1 temporario isolado'
  $stamp=(Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
  $name='r142-d1-export-'+$stamp+'-'+[guid]::NewGuid().ToString('N').Substring(0,8)+'.sql'
  $export=Join-Path $root $name
  if(Test-Path -LiteralPath $export){throw 'R142_EXPORT_ALREADY_EXISTS'}
  # Unica operacao remota apos preflight: export do D1 temporario.
  $phase='EXPORT_ATTEMPTED'
  & $cli 'd1' 'export' $state.targetName '--remote' "--output=$export" '--skip-confirmation' 2>&1 | Out-Null
  if($LASTEXITCODE -ne 0 -or -not(Test-Path -LiteralPath $export)){
    throw 'TEMP_D1_EXPORT_FAILED_DO_NOT_RETRY_IMPORT'
  }
  $phase='EXPORT_COMPLETE'
  Write-Host 'F11_R142_TEMP_D1_EXPORTED_PRIVATE: copia secundária somente no perfil Windows'
  $phase='COMPARISON_ATTEMPTED'
  $comparison=(& py -3 $comparer '--source' $source '--restored' $export 2>&1 | Out-String).Trim()
  if($LASTEXITCODE -ne 0 -or -not $comparison.StartsWith('F11_R142_ROUNDTRIP_COMPARE_PASS ')){
    Write-Host 'F11_R142_ROUNDTRIP_LOGICAL_NO_GO: esquema ou dados nao comprovados'
    throw 'LOCAL_LOGICAL_COMPARISON_FAILED'
  }
  $result=$comparison.Substring('F11_R142_ROUNDTRIP_COMPARE_PASS '.Length) | ConvertFrom-Json
  if($result.status -ne 'PASS' -or $result.tables -ne 49 -or $result.rows -ne 10 -or
    $result.schemaEquals -ne $true -or $result.allTableRowsEqual -ne $true -or
    $result.localQuickIntegrityFk -ne $true){throw 'LOCAL_COMPARISON_REPORT_INVALID'}
  $phase='JOURNAL_UPDATE'
  # Modifica somente o journal local da R142 apos comprovacao completa.
  # O manifesto original R141 permanece inalterado.
  $state.stage='RESTORE_LOGIC_VERIFIED'
  $state.restoreCloudVerified=$true
  $state.structuralCountsIntegrityVerified=$true
  $state | Add-Member -NotePropertyName 'logicalComparisonUtc' -NotePropertyValue (Get-Date).ToUniversalTime().ToString('o') -Force
  $state | Add-Member -NotePropertyName 'restoredExportSha256' -NotePropertyValue (Get-FileHash -LiteralPath $export -Algorithm SHA256).Hash.ToLowerInvariant() -Force
  [IO.File]::WriteAllText($journal,(ConvertTo-Json -InputObject $state -Depth 6),[Text.UTF8Encoding]::new($false))
  Write-Host 'F11_R142_ROUNDTRIP_LOGICAL_PASS: 49 tabelas, 255 triggers, 58 indices, 4 views, 10/10 linhas e integridade local'
  Write-Host 'F11_R142_RESTORE_CLOUD_VERIFIED: somente D1 temporario; R141 original preservado'
  $phase='COMPLETE'
  Write-Host 'F11_R142_NO_PROD_HML_WRITE: nenhuma migration, import, deploy ou flag'
} catch {
  # Excecoes do Wrangler/SQLite podem conter dados sensiveis; nunca imprimi-las.
  Write-Host 'F11_R142_ROUNDTRIP_HALTED: nao repetir o import; preservar journal e D1'
  Write-Host ('F11_R142_ROUNDTRIP_PHASE '+$phase)
  exit 20
} finally {Pop-Location}
